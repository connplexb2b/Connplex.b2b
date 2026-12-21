import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db';
import FnBItem from '@/models/FnBItem';
import FnBWastage from '@/models/FnBWastage';
import DailyFranchiseRevenue from '@/models/DailyFranchiseRevenue';
import ConnCloudNotification from '@/models/ConnCloudNotification';
import {
  buildCinemaMongoFilter,
  CONNCLOUD_CORS_HEADERS,
  requireConnCloudAuth,
  resolveAuthorizedCinemaScope,
  resolveDateRangeParams,
} from '@/lib/conncloudAuth';

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CONNCLOUD_CORS_HEADERS });
}

export async function GET(req: NextRequest) {
  const auth = requireConnCloudAuth(req, 'fnb', 'read');
  if (!auth.ok) return auth.response;

  try {
    await connectToDatabase();
    const { searchParams } = new URL(req.url);
    const requestedCinema = searchParams.get('cinemaId') || searchParams.get('franchiseCode');
    const scope = await resolveAuthorizedCinemaScope(auth.user, requestedCinema);
    if (!scope.ok) return scope.response;

    const { fromDate, toDate } = resolveDateRangeParams(searchParams);
    const cinemaFilter = buildCinemaMongoFilter(scope);

    const [items, wastageLogs, revDocs] = await Promise.all([
      FnBItem.find({ ...cinemaFilter, isActive: true }).sort({ category: 1, name: 1 }).lean(),
      FnBWastage.find({ ...cinemaFilter, date: { $gte: fromDate, $lte: toDate } })
        .sort({ date: -1, createdAt: -1 })
        .limit(100)
        .lean(),
      DailyFranchiseRevenue.find(
        scope.isAll
          ? { businessDate: { $gte: fromDate, $lte: toDate } }
          : {
              businessDate: { $gte: fromDate, $lte: toDate },
              $or: [
                { franchiseCode: { $in: scope.cinemaAliases } },
                { vistaCinemaId: { $in: scope.cinemaAliases } },
              ],
            }
      ).lean(),
    ]);

    const fnbRevenue = (revDocs as any[]).reduce((s, d) => s + (Number(d.fnbRevenue) || 0), 0);
    const totalAdmits = (revDocs as any[]).reduce((s, d) => s + (Number(d.ticketsSold) || 0), 0);
    const lowStockItems = (items as any[]).filter((i) => i.stockQty <= i.reorderLevel);
    const totalWastageCost = (wastageLogs as any[]).reduce((s, w) => s + (Number(w.costImpact) || 0), 0);
    const totalUnitsSold = (items as any[]).reduce((s, i) => s + (Number(i.unitsSold) || 0), 0);

    const avgCostRatio = (() => {
      const valid = (items as any[]).filter((i) => i.retailPrice > 0 && i.costPrice >= 0);
      if (!valid.length) return 0;
      const sumRatio = valid.reduce((s, i) => s + i.costPrice / i.retailPrice, 0);
      return parseFloat(((sumRatio / valid.length) * 100).toFixed(1));
    })();

    return NextResponse.json(
      {
        success: true,
        cinema: { canonicalId: scope.canonicalCinemaId, name: scope.cinemaName },
        dateRange: { fromDate, toDate },
        kpis: {
          fnbRevenue: Math.round(fnbRevenue),
          sph: totalAdmits > 0 ? Math.round(fnbRevenue / totalAdmits) : 0,
          activeSkuCount: items.length,
          lowStockCount: lowStockItems.length,
          totalUnitsSold,
          totalWastageCost: Math.round(totalWastageCost),
          foodCostPercent: avgCostRatio,
          grossMarginPercent: avgCostRatio > 0 ? parseFloat((100 - avgCostRatio).toFixed(1)) : 0,
        },
        items,
        lowStockItems,
        wastageLogs,
      },
      { headers: CONNCLOUD_CORS_HEADERS }
    );
  } catch (error: any) {
    console.error('[GET /api/conncloud/fnb] Error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to load F&B data' },
      { status: 500, headers: CONNCLOUD_CORS_HEADERS }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = requireConnCloudAuth(req, 'fnb', 'write');
  if (!auth.ok) return auth.response;

  try {
    await connectToDatabase();
    const body = await req.json();
    const scope = await resolveAuthorizedCinemaScope(auth.user, body.cinemaId);
    if (!scope.ok) return scope.response;
    if (scope.isAll) {
      return NextResponse.json(
        { success: false, error: 'Please specify a cinemaId for F&B mutations.' },
        { status: 400, headers: CONNCLOUD_CORS_HEADERS }
      );
    }

    const action = body.action || 'create_item';

    if (action === 'log_wastage') {
      const { itemCode, itemName, quantity, unit = 'units', costImpact = 0, reason = 'Other', notes = '' } = body;
      if (!itemCode || !quantity) {
        return NextResponse.json(
          { success: false, error: 'itemCode and quantity are required.' },
          { status: 400, headers: CONNCLOUD_CORS_HEADERS }
        );
      }

      const qty = Math.max(0, Number(quantity));
      const existing = await FnBItem.findOne({ cinemaId: scope.canonicalCinemaId, itemCode });
      if (existing) {
        existing.stockQty = Math.max(0, existing.stockQty - qty);
        await existing.save();

        if (existing.stockQty <= existing.reorderLevel) {
          await ConnCloudNotification.create({
            cinemaId: scope.canonicalCinemaId,
            notificationId: `notif_lowstock_${Date.now()}`,
            type: 'Warning',
            category: 'Low Inventory',
            message: `${existing.name} is below reorder level (${existing.stockQty} ${existing.unit} remaining).`,
            severity: 2,
            actionRoute: '/conncloud/fnb/inventory',
          });
        }
      }

      const wastage = await FnBWastage.create({
        cinemaId: scope.canonicalCinemaId,
        wastageId: `WST-${Date.now().toString(36).toUpperCase()}`,
        itemCode,
        itemName: itemName || existing?.name || itemCode,
        quantity: qty,
        unit: existing?.unit || unit,
        costImpact: Number(costImpact) || (existing ? existing.costPrice * qty : 0),
        reason,
        date: body.date || new Date().toISOString().split('T')[0],
        reportedBy: auth.user.name,
        notes,
      });

      return NextResponse.json(
        { success: true, wastage },
        { status: 201, headers: CONNCLOUD_CORS_HEADERS }
      );
    }

    // Default: create F&B SKU item
    if (!body.name || body.retailPrice === undefined) {
      return NextResponse.json(
        { success: false, error: 'name and retailPrice are required.' },
        { status: 400, headers: CONNCLOUD_CORS_HEADERS }
      );
    }

    const itemCode =
      body.itemCode ||
      `FNB-${String(body.name)
        .replace(/[^A-Za-z0-9]/g, '')
        .slice(0, 5)
        .toUpperCase()}-${Math.floor(Math.random() * 900 + 100)}`;

    const item = await FnBItem.create({
      cinemaId: scope.canonicalCinemaId,
      itemCode,
      name: String(body.name).trim(),
      category: body.category || 'Popcorn',
      retailPrice: Number(body.retailPrice),
      costPrice: Number(body.costPrice) || 0,
      taxRate: Number(body.taxRate ?? 5),
      stockQty: Number(body.stockQty) || 0,
      reorderLevel: Number(body.reorderLevel ?? 25),
      unit: body.unit || 'units',
      supplier: body.supplier || '',
    });

    return NextResponse.json(
      { success: true, item },
      { status: 201, headers: CONNCLOUD_CORS_HEADERS }
    );
  } catch (error: any) {
    console.error('[POST /api/conncloud/fnb] Error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to save F&B record' },
      { status: 500, headers: CONNCLOUD_CORS_HEADERS }
    );
  }
}

export async function PUT(req: NextRequest) {
  const auth = requireConnCloudAuth(req, 'fnb', 'write');
  if (!auth.ok) return auth.response;

  try {
    await connectToDatabase();
    const body = await req.json();
    const scope = await resolveAuthorizedCinemaScope(auth.user, body.cinemaId);
    if (!scope.ok) return scope.response;

    const { itemCode, stockDelta, stockQty, retailPrice, costPrice, reorderLevel, isActive } = body;
    if (!itemCode) {
      return NextResponse.json(
        { success: false, error: 'itemCode is required.' },
        { status: 400, headers: CONNCLOUD_CORS_HEADERS }
      );
    }

    const filter: Record<string, any> = { itemCode, ...buildCinemaMongoFilter(scope) };
    const item = await FnBItem.findOne(filter);
    if (!item) {
      return NextResponse.json(
        { success: false, error: 'F&B item not found.' },
        { status: 404, headers: CONNCLOUD_CORS_HEADERS }
      );
    }

    if (stockDelta !== undefined) item.stockQty = Math.max(0, item.stockQty + Number(stockDelta));
    if (stockQty !== undefined) item.stockQty = Math.max(0, Number(stockQty));
    if (retailPrice !== undefined) item.retailPrice = Math.max(0, Number(retailPrice));
    if (costPrice !== undefined) item.costPrice = Math.max(0, Number(costPrice));
    if (reorderLevel !== undefined) item.reorderLevel = Math.max(0, Number(reorderLevel));
    if (isActive !== undefined) item.isActive = Boolean(isActive);
    await item.save();

    return NextResponse.json({ success: true, item }, { headers: CONNCLOUD_CORS_HEADERS });
  } catch (error: any) {
    console.error('[PUT /api/conncloud/fnb] Error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to update F&B item' },
      { status: 500, headers: CONNCLOUD_CORS_HEADERS }
    );
  }
}
