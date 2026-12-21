import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db';
import TicketTransaction from '@/models/TicketTransaction';
import DailyFranchiseRevenue from '@/models/DailyFranchiseRevenue';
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
  const auth = requireConnCloudAuth(req, 'tickets', 'read');
  if (!auth.ok) return auth.response;

  try {
    await connectToDatabase();
    const { searchParams } = new URL(req.url);
    const requestedCinema = searchParams.get('cinemaId') || searchParams.get('franchiseCode');
    const scope = await resolveAuthorizedCinemaScope(auth.user, requestedCinema);
    if (!scope.ok) return scope.response;

    const { fromDate, toDate } = resolveDateRangeParams(searchParams);
    const channel = searchParams.get('channel');
    const status = searchParams.get('status');
    const search = (searchParams.get('search') || '').trim();
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '25', 10)));

    const filter: Record<string, any> = {
      ...buildCinemaMongoFilter(scope),
      businessDate: { $gte: fromDate, $lte: toDate },
    };
    if (channel && channel !== 'all') filter.channel = channel;
    if (status && status !== 'all') filter.status = status;
    if (search) {
      filter.$or = [
        { bookingRef: { $regex: search, $options: 'i' } },
        { movieTitle: { $regex: search, $options: 'i' } },
      ];
    }

    const baseScopeFilter = {
      ...buildCinemaMongoFilter(scope),
      businessDate: { $gte: fromDate, $lte: toDate },
    };

    const [transactions, totalCount, aggBreakdown, dailyRevTotals] = await Promise.all([
      TicketTransaction.find(filter)
        .sort({ businessDate: -1, createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      TicketTransaction.countDocuments(filter),
      TicketTransaction.aggregate([
        { $match: baseScopeFilter },
        {
          $group: {
            _id: { channel: '$channel', status: '$status', paymentMethod: '$paymentMethod' },
            count: { $sum: 1 },
            seats: { $sum: '$seatCount' },
            amount: { $sum: '$amount' },
            discount: { $sum: '$discount' },
          },
        },
      ]),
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

    const channelMap = new Map<string, { channel: string; transactions: number; seats: number; revenue: number }>();
    const paymentMap = new Map<string, { method: string; transactions: number; revenue: number }>();
    let totalDiscount = 0;
    let refundCount = 0;
    let refundAmount = 0;
    let complimentarySeats = 0;

    for (const row of aggBreakdown as any[]) {
      const ch = row._id.channel;
      const st = row._id.status;
      const pm = row._id.paymentMethod;
      totalDiscount += row.discount || 0;

      if (st === 'Refunded' || st === 'Cancelled') {
        refundCount += row.count || 0;
        refundAmount += row.amount || 0;
      }
      if (st === 'Complimentary') {
        complimentarySeats += row.seats || 0;
      }

      const prevCh = channelMap.get(ch) || { channel: ch, transactions: 0, seats: 0, revenue: 0 };
      prevCh.transactions += row.count || 0;
      prevCh.seats += row.seats || 0;
      if (st === 'Confirmed') prevCh.revenue += row.amount || 0;
      channelMap.set(ch, prevCh);

      const prevPm = paymentMap.get(pm) || { method: pm, transactions: 0, revenue: 0 };
      prevPm.transactions += row.count || 0;
      if (st === 'Confirmed') prevPm.revenue += row.amount || 0;
      paymentMap.set(pm, prevPm);
    }

    // Also summarize DailyFranchiseRevenue for cinemas without itemized TicketTransaction docs yet
    const revTotals = (dailyRevTotals as any[]).reduce(
      (acc, d) => {
        acc.ticketRevenue += Number(d.ticketRevenue) || 0;
        acc.ticketsSold += Number(d.ticketsSold) || 0;
        acc.counterRevenue += Number(d.counterRevenue) || 0;
        acc.bookMyShowRevenue += Number(d.bookMyShowRevenue) || 0;
        acc.websiteRevenue += Number(d.websiteRevenue) || 0;
        acc.otherRevenue += Number(d.otherRevenue) || 0;
        return acc;
      },
      {
        ticketRevenue: 0,
        ticketsSold: 0,
        counterRevenue: 0,
        bookMyShowRevenue: 0,
        websiteRevenue: 0,
        otherRevenue: 0,
      }
    );

    return NextResponse.json(
      {
        success: true,
        cinema: { canonicalId: scope.canonicalCinemaId, name: scope.cinemaName },
        dateRange: { fromDate, toDate },
        pagination: {
          page,
          limit,
          total: totalCount,
          totalPages: Math.max(1, Math.ceil(totalCount / limit)),
        },
        summary: {
          ledgerCount: totalCount,
          grossTicketRevenue: Math.round(revTotals.ticketRevenue),
          ticketsSold: revTotals.ticketsSold,
          totalDiscounts: Math.round(totalDiscount),
          refundCount,
          refundAmount: Math.round(refundAmount),
          complimentarySeats,
        },
        channelBreakdown: Array.from(channelMap.values()),
        dailyChannelTotals: {
          counter: Math.round(revTotals.counterRevenue),
          bookMyShow: Math.round(revTotals.bookMyShowRevenue),
          website: Math.round(revTotals.websiteRevenue),
          other: Math.round(revTotals.otherRevenue),
        },
        paymentBreakdown: Array.from(paymentMap.values()),
        transactions,
      },
      { headers: CONNCLOUD_CORS_HEADERS }
    );
  } catch (error: any) {
    console.error('[GET /api/conncloud/tickets] Error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to load ticket transactions' },
      { status: 500, headers: CONNCLOUD_CORS_HEADERS }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = requireConnCloudAuth(req, 'tickets', 'write');
  if (!auth.ok) return auth.response;

  try {
    await connectToDatabase();
    const body = await req.json();
    const scope = await resolveAuthorizedCinemaScope(auth.user, body.cinemaId);
    if (!scope.ok) return scope.response;
    if (scope.isAll) {
      return NextResponse.json(
        { success: false, error: 'Please specify a cinemaId when recording a ticket transaction.' },
        { status: 400, headers: CONNCLOUD_CORS_HEADERS }
      );
    }

    const bookingRef =
      body.bookingRef || `BK-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 900 + 100)}`;

    const tx = await TicketTransaction.create({
      cinemaId: scope.canonicalCinemaId,
      bookingRef,
      businessDate: body.businessDate || new Date().toISOString().split('T')[0],
      showTime: body.showTime || '18:00',
      movieTitle: String(body.movieTitle || '').trim(),
      screenName: body.screenName || 'Screen 1',
      seats: Array.isArray(body.seats) ? body.seats : [],
      seatCount: Number(body.seatCount) || (Array.isArray(body.seats) ? body.seats.length : 1),
      channel: body.channel || 'Counter / POS',
      paymentMethod: body.paymentMethod || 'UPI',
      amount: Number(body.amount) || 0,
      discount: Number(body.discount) || 0,
      status: body.status || 'Confirmed',
      issuedBy: auth.user.name,
      customerMaskedName: body.customerMaskedName || '',
      customerMaskedPhone: body.customerMaskedPhone || '',
    });

    return NextResponse.json(
      { success: true, transaction: tx },
      { status: 201, headers: CONNCLOUD_CORS_HEADERS }
    );
  } catch (error: any) {
    console.error('[POST /api/conncloud/tickets] Error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to record ticket transaction' },
      { status: 500, headers: CONNCLOUD_CORS_HEADERS }
    );
  }
}
