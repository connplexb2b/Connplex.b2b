import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db';
import DailyFranchiseRevenue from '@/models/DailyFranchiseRevenue';
import Franchise from '@/models/Franchise';
import SyncStatus from '@/models/SyncStatus';
import EquipmentTelemetry from '@/models/EquipmentTelemetry';
import ConnCloudNotification from '@/models/ConnCloudNotification';
import StaffAttendance from '@/models/StaffAttendance';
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
  const auth = requireConnCloudAuth(req, 'dashboard', 'read');
  if (!auth.ok) return auth.response;

  try {
    await connectToDatabase();
    const { searchParams } = new URL(req.url);
    const requestedCinema = searchParams.get('cinemaId') || searchParams.get('franchiseCode');
    const scope = await resolveAuthorizedCinemaScope(auth.user, requestedCinema);
    if (!scope.ok) return scope.response;

    const { fromDate, toDate } = resolveDateRangeParams(searchParams);
    const revFilter: Record<string, any> = {
      businessDate: { $gte: fromDate, $lte: toDate },
    };
    if (!scope.isAll) {
      revFilter.$or = [
        { franchiseCode: { $in: scope.cinemaAliases } },
        { vistaCinemaId: { $in: scope.cinemaAliases } },
      ];
    }

    const [revDocs, franchises, lastSync, screens, unreadNotifs, todayAttendance] =
      await Promise.all([
        DailyFranchiseRevenue.find(revFilter).sort({ businessDate: 1 }).lean(),
        scope.isAll
          ? Franchise.find({ status: 'ACTIVE' }).select('franchiseCode name city vistaCinemaId screenCount totalSeatCapacity').lean()
          : Franchise.find({
              $or: [
                { franchiseCode: { $in: scope.cinemaAliases } },
                { vistaCinemaId: { $in: scope.cinemaAliases } },
              ],
            })
              .select('franchiseCode name city vistaCinemaId screenCount totalSeatCapacity')
              .lean(),
        SyncStatus.findOne({ status: { $in: ['SUCCESS', 'PARTIAL'] } }).sort({ completedAt: -1 }).lean(),
        EquipmentTelemetry.find(buildCinemaMongoFilter(scope)).sort({ screenNumber: 1 }).lean(),
        ConnCloudNotification.find({ ...buildCinemaMongoFilter(scope), read: false })
          .sort({ severity: 1, createdAt: -1 })
          .limit(5)
          .lean(),
        StaffAttendance.countDocuments({
          ...buildCinemaMongoFilter(scope),
          date: new Date().toISOString().split('T')[0],
          status: { $in: ['Present', 'Late', 'Half Day'] },
        }),
      ]);

    const todayStr = new Date().toISOString().split('T')[0];
    let totalGrossRevenue = 0;
    let totalTicketRevenue = 0;
    let totalFnBRevenue = 0;
    let totalAdmissions = 0;
    let totalAvailableSeats = 0;
    let totalShows = 0;
    let counterRevenue = 0;
    let onlineRevenue = 0;
    let todayRevenue = 0;
    let last7Revenue = 0;

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    const sevenDaysStr = sevenDaysAgo.toISOString().split('T')[0];

    const movieMap = new Map<
      string,
      { title: string; shows: number; ticketsSold: number; totalRevenue: number; occupancySum: number; count: number }
    >();
    const dailySeriesMap = new Map<
      string,
      { date: string; totalGross: number; ticketRevenue: number; fnbRevenue: number; admissions: number }
    >();

    for (const doc of revDocs as any[]) {
      const gross = Number(doc.totalGrossRevenue) || 0;
      const ticket = Number(doc.ticketRevenue) || 0;
      const fnb = Number(doc.fnbRevenue) || 0;
      const admits = Number(doc.ticketsSold) || 0;
      const avail = Number(doc.availableSeats) || 0;
      const shows = Number(doc.showsCount) || 0;
      const counter = Number(doc.counterRevenue) || 0;
      const bms = Number(doc.bookMyShowRevenue) || 0;
      const web = Number(doc.websiteRevenue) || 0;
      const other = Number(doc.otherRevenue) || 0;

      totalGrossRevenue += gross;
      totalTicketRevenue += ticket;
      totalFnBRevenue += fnb;
      totalAdmissions += admits;
      totalAvailableSeats += avail;
      totalShows += shows;
      counterRevenue += counter;
      onlineRevenue += bms + web + other;

      if (doc.businessDate === todayStr) todayRevenue += gross;
      if (doc.businessDate >= sevenDaysStr) last7Revenue += gross;

      const curDay = dailySeriesMap.get(doc.businessDate) || {
        date: doc.businessDate,
        totalGross: 0,
        ticketRevenue: 0,
        fnbRevenue: 0,
        admissions: 0,
      };
      curDay.totalGross += gross;
      curDay.ticketRevenue += ticket;
      curDay.fnbRevenue += fnb;
      curDay.admissions += admits;
      dailySeriesMap.set(doc.businessDate, curDay);

      if (Array.isArray(doc.movies)) {
        for (const m of doc.movies) {
          if (!m?.title) continue;
          const prev = movieMap.get(m.title) || {
            title: m.title,
            shows: 0,
            ticketsSold: 0,
            totalRevenue: 0,
            occupancySum: 0,
            count: 0,
          };
          prev.shows += Number(m.shows) || 0;
          prev.ticketsSold += Number(m.ticketsSold) || 0;
          prev.totalRevenue += Number(m.totalRevenue) || 0;
          prev.occupancySum += Number(m.occupancy) || 0;
          prev.count += 1;
          movieMap.set(m.title, prev);
        }
      }
    }

    const capacity = totalAdmissions + totalAvailableSeats;
    const occupancyPercent = capacity > 0 ? parseFloat(((totalAdmissions / capacity) * 100).toFixed(1)) : 0;
    const atp = totalAdmissions > 0 ? Math.round(totalTicketRevenue / totalAdmissions) : 0;
    const sph = totalAdmissions > 0 ? Math.round(totalFnBRevenue / totalAdmissions) : 0;
    const totalChannels = onlineRevenue + counterRevenue;
    const onlineSharePercent = totalChannels > 0 ? parseFloat(((onlineRevenue / totalChannels) * 100).toFixed(1)) : 0;
    const counterSharePercent = totalChannels > 0 ? parseFloat(((counterRevenue / totalChannels) * 100).toFixed(1)) : 0;

    const topMovies = Array.from(movieMap.values())
      .map((m) => ({
        title: m.title,
        shows: m.shows,
        ticketsSold: m.ticketsSold,
        totalRevenue: Math.round(m.totalRevenue),
        avgOccupancy: m.count > 0 ? parseFloat((m.occupancySum / m.count).toFixed(1)) : 0,
      }))
      .sort((a, b) => b.totalRevenue - a.totalRevenue)
      .slice(0, 6);

    const activeScreens = (screens as any[]).filter((s) => s.status === 'Screening Live').length;
    const offlineScreens = (screens as any[]).filter((s) => s.status === 'Offline').length;

    return NextResponse.json(
      {
        success: true,
        cinema: {
          canonicalId: scope.canonicalCinemaId,
          name: scope.cinemaName,
          isAll: scope.isAll,
          cinemaCount: (franchises as any[]).length || (scope.isAll ? 0 : 1),
        },
        dateRange: { fromDate, toDate },
        syncStatus: {
          lastSyncedAt: (lastSync as any)?.completedAt || null,
          status: (lastSync as any)?.status || 'NO_SYNC_RECORD',
          recordsProcessed: (lastSync as any)?.recordsProcessed || 0,
        },
        kpis: {
          totalGrossRevenue: Math.round(totalGrossRevenue),
          todayRevenue: Math.round(todayRevenue),
          weeklyRevenue: Math.round(last7Revenue),
          ticketRevenue: Math.round(totalTicketRevenue),
          fnbRevenue: Math.round(totalFnBRevenue),
          totalAdmissions,
          totalShows,
          occupancyPercent,
          atp,
          sph,
          onlineRevenue: Math.round(onlineRevenue),
          counterRevenue: Math.round(counterRevenue),
          onlineSharePercent,
          counterSharePercent,
          staffOnDutyToday: todayAttendance,
          totalScreensTracked: (screens as any[]).length,
          activeScreens,
          offlineScreens,
        },
        dailySeries: Array.from(dailySeriesMap.values()),
        topMovies,
        screens,
        alerts: unreadNotifs,
      },
      { headers: CONNCLOUD_CORS_HEADERS }
    );
  } catch (error: any) {
    console.error('[GET /api/conncloud/dashboard] Error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to load dashboard summary' },
      { status: 500, headers: CONNCLOUD_CORS_HEADERS }
    );
  }
}
