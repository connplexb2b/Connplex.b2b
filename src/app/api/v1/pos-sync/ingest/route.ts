import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db';
import { DailyFranchiseRevenue } from '@/models/DailyFranchiseRevenue';
import { resolveFranchiseContext } from '@/lib/franchiseResolver';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const cinemaId = String(body.cinemaId || body.CinemaID || body.franchiseCode || '').trim();
    const licenseCode = String(body.licenseCode || body.LicenseCode || '').trim();
    const syncKey = req.headers.get('x-pos-sync-key') || String(body.syncKey || '').trim();

    if (!cinemaId && !licenseCode) {
      return NextResponse.json(
        { success: false, error: 'cinemaId or licenseCode is required' },
        { status: 400 }
      );
    }

    const franchise = await resolveFranchiseContext(cinemaId || licenseCode);

    // Verify authorization: either POS_SYNC_SECRET matches, or licenseCode matches the cinema's registered license
    const envSecret = process.env.POS_SYNC_SECRET;
    const expectedLicense = franchise.vistaConfig?.licenseCode || franchise.provisionKey || '';
    const secretOk = Boolean(envSecret && syncKey === envSecret);
    const licenseOk = Boolean(licenseCode && expectedLicense && licenseCode === expectedLicense);

    if (envSecret && !secretOk && !licenseOk) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: invalid sync key or licenseCode' },
        { status: 401 }
      );
    }
    if (!envSecret && expectedLicense && licenseCode && !licenseOk) {
      return NextResponse.json(
        { success: false, error: 'licenseCode does not match registered cinema' },
        { status: 401 }
      );
    }

    const records = Array.isArray(body.records)
      ? body.records
      : body.businessDate
      ? [body]
      : [];

    if (records.length === 0) {
      return NextResponse.json(
        { success: false, error: 'records array is required' },
        { status: 400 }
      );
    }

    await connectToDatabase();
    let upserted = 0;

    for (const r of records) {
      const businessDate = String(r.businessDate || r.Date || '').slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(businessDate)) continue;

      const ticketsSold = Number(r.ticketsSold ?? r.TicketsSold ?? 0) || 0;
      const capacity = Number(r.capacity ?? r.Capacity ?? r.availableSeats ?? 0) || 0;
      const ticketRevenue = Math.round(Number(r.ticketRevenue ?? r.TicketRevenue ?? 0) || 0);
      const fnbRevenue = Math.round(Number(r.fnbRevenue ?? r.FnBRevenue ?? 0) || 0);
      const totalGrossRevenue = Math.round(
        Number(r.totalGrossRevenue ?? r.TotalDailyRevenue ?? ticketRevenue + fnbRevenue) || 0
      );

      const bmsRev = Math.round(Number(r.bookMyShowRevenue ?? 0) || 0);
      const webRev = Math.round(Number(r.websiteRevenue ?? 0) || 0);
      const otherRev = Math.round(Number(r.otherRevenue ?? 0) || 0);
      const counterRev =
        r.counterRevenue !== undefined
          ? Math.round(Number(r.counterRevenue) || 0)
          : Math.max(0, ticketRevenue - (bmsRev + webRev + otherRev));

      const occupancyPercentage =
        r.occupancyPercentage !== undefined
          ? Number(r.occupancyPercentage) || 0
          : capacity > 0
          ? parseFloat(((ticketsSold / capacity) * 100).toFixed(1))
          : 0;

      const averageTicketPrice =
        ticketsSold > 0 ? parseFloat((ticketRevenue / ticketsSold).toFixed(2)) : 0;
      const spendPerHead =
        ticketsSold > 0 ? parseFloat((fnbRevenue / ticketsSold).toFixed(2)) : 0;
      const fnbToBoxOfficeRatioPercent =
        ticketRevenue > 0 ? parseFloat(((fnbRevenue / ticketRevenue) * 100).toFixed(2)) : 0;

      await DailyFranchiseRevenue.findOneAndUpdate(
        { franchiseCode: franchise.franchiseCode, businessDate },
        {
          $set: {
            franchiseCode: franchise.franchiseCode,
            vistaCinemaId: franchise.vistaCinemaId,
            businessDate,
            totalGrossRevenue,
            ticketRevenue,
            fnbRevenue,
            counterRevenue: counterRev,
            bookMyShowRevenue: bmsRev,
            websiteRevenue: webRev,
            otherRevenue: otherRev,
            ticketsSold,
            showsCount: Number(r.showsCount ?? 0) || 0,
            availableSeats: capacity,
            occupancyPercentage,
            averageTicketPrice,
            spendPerHead,
            fnbToBoxOfficeRatioPercent,
            isReconciled: true,
            reconciliationStatus: 'RECONCILED',
            lastSyncedAt: new Date(),
          },
          $inc: { syncVersion: 1 },
        },
        { upsert: true, new: true }
      );
      upserted += 1;
    }

    return NextResponse.json({
      success: true,
      franchiseCode: franchise.franchiseCode,
      vistaCinemaId: franchise.vistaCinemaId,
      upserted,
      message: `Synced ${upserted} day(s) for ${franchise.name} (${franchise.vistaCinemaId}).`,
    });
  } catch (error: any) {
    console.error('[POST /api/v1/pos-sync/ingest] Error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'POS sync ingest failed' },
      { status: 500 }
    );
  }
}
