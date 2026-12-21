import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db';
import DailyFranchiseRevenue from '@/models/DailyFranchiseRevenue';
import StaffAttendance from '@/models/StaffAttendance';
import {
  buildCinemaMongoFilter,
  CONNCLOUD_CORS_HEADERS,
  requireConnCloudAuth,
  resolveAuthorizedCinemaScope,
  resolveDateRangeParams,
} from '@/lib/conncloudAuth';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const HEATMAP_HOURS = [9, 12, 15, 18, 21, 23];

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CONNCLOUD_CORS_HEADERS });
}

export async function GET(req: NextRequest) {
  const auth = requireConnCloudAuth(req, 'analytics', 'read');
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

    const [revDocs, circuitDocs, attendanceCount] = await Promise.all([
      DailyFranchiseRevenue.find(revFilter).sort({ businessDate: 1 }).lean(),
      // Anonymized circuit-wide benchmark (never exposes competitor IDs)
      DailyFranchiseRevenue.aggregate([
        { $match: { businessDate: { $gte: fromDate, $lte: toDate } } },
        {
          $group: {
            _id: null,
            avgOccupancy: { $avg: '$occupancyPercentage' },
            avgAtp: { $avg: '$averageTicketPrice' },
            avgSph: { $avg: '$spendPerHead' },
          },
        },
      ]),
      StaffAttendance.countDocuments({
        ...buildCinemaMongoFilter(scope),
        date: { $gte: fromDate, $lte: toDate },
        status: { $in: ['Present', 'Late', 'Half Day'] },
      }),
    ]);

    const dailyMap = new Map<
      string,
      { date: string; gross: number; ticket: number; fnb: number; admissions: number; occupancySum: number; count: number }
    >();
    const movieMap = new Map<
      string,
      { title: string; shows: number; ticketsSold: number; ticketRevenue: number; fnbRevenue: number; totalRevenue: number; occupancySum: number; count: number }
    >();
    const heatmapAcc: Record<string, { admissions: number; days: number }> = {};
    for (const d of DAY_NAMES) {
      for (const h of HEATMAP_HOURS) {
        heatmapAcc[`${d}_${h}`] = { admissions: 0, days: 0 };
      }
    }

    let totalGross = 0;
    let totalTicket = 0;
    let totalFnB = 0;
    let totalAdmits = 0;
    let totalAvail = 0;
    let bmsRev = 0;
    let webRev = 0;
    let counterRev = 0;
    let otherRev = 0;

    for (const doc of revDocs as any[]) {
      const dateStr = doc.businessDate;
      const dtObj = new Date(dateStr + 'T00:00:00Z');
      const dayName = DAY_NAMES[dtObj.getUTCDay()] || 'Mon';

      const gross = Number(doc.totalGrossRevenue) || 0;
      const ticket = Number(doc.ticketRevenue) || 0;
      const fnb = Number(doc.fnbRevenue) || 0;
      const admits = Number(doc.ticketsSold) || 0;
      const avail = Number(doc.availableSeats) || 0;

      totalGross += gross;
      totalTicket += ticket;
      totalFnB += fnb;
      totalAdmits += admits;
      totalAvail += avail;
      bmsRev += Number(doc.bookMyShowRevenue) || 0;
      webRev += Number(doc.websiteRevenue) || 0;
      counterRev += Number(doc.counterRevenue) || 0;
      otherRev += Number(doc.otherRevenue) || 0;

      const curDay = dailyMap.get(dateStr) || {
        date: dateStr,
        gross: 0,
        ticket: 0,
        fnb: 0,
        admissions: 0,
        occupancySum: 0,
        count: 0,
      };
      curDay.gross += gross;
      curDay.ticket += ticket;
      curDay.fnb += fnb;
      curDay.admissions += admits;
      curDay.occupancySum += Number(doc.occupancyPercentage) || 0;
      curDay.count += 1;
      dailyMap.set(dateStr, curDay);

      if (Array.isArray(doc.hourlyDistribution)) {
        for (const hObj of doc.hourlyDistribution) {
          const hr = Number(hObj.hour);
          const bucket = HEATMAP_HOURS.reduce((prev, curr) =>
            Math.abs(curr - hr) < Math.abs(prev - hr) ? curr : prev
          );
          const key = `${dayName}_${bucket}`;
          heatmapAcc[key].admissions += Number(hObj.admissions) || 0;
          heatmapAcc[key].days += 1;
        }
      }

      if (Array.isArray(doc.movies)) {
        for (const m of doc.movies) {
          if (!m?.title) continue;
          const prev = movieMap.get(m.title) || {
            title: m.title,
            shows: 0,
            ticketsSold: 0,
            ticketRevenue: 0,
            fnbRevenue: 0,
            totalRevenue: 0,
            occupancySum: 0,
            count: 0,
          };
          prev.shows += Number(m.shows) || 0;
          prev.ticketsSold += Number(m.ticketsSold) || 0;
          prev.ticketRevenue += Number(m.ticketRevenue) || 0;
          prev.fnbRevenue += Number(m.fnbRevenue) || 0;
          prev.totalRevenue += Number(m.totalRevenue) || 0;
          prev.occupancySum += Number(m.occupancy) || 0;
          prev.count += 1;
          movieMap.set(m.title, prev);
        }
      }
    }

    const dailyTrend = Array.from(dailyMap.values()).map((d) => ({
      date: d.date,
      grossRevenue: Math.round(d.gross),
      ticketRevenue: Math.round(d.ticket),
      fnbRevenue: Math.round(d.fnb),
      admissions: d.admissions,
      occupancyPercent: d.count > 0 ? parseFloat((d.occupancySum / d.count).toFixed(1)) : 0,
    }));

    // 7-day moving average forecast
    const recentDays = dailyTrend.slice(-7);
    const avgDailyGross =
      recentDays.length > 0
        ? recentDays.reduce((s, d) => s + d.grossRevenue, 0) / recentDays.length
        : 0;
    const avgDailyAdmits =
      recentDays.length > 0
        ? recentDays.reduce((s, d) => s + d.admissions, 0) / recentDays.length
        : 0;
    const forecast7Day = Array.from({ length: 7 }, (_, i) => {
      const fDate = new Date();
      fDate.setDate(fDate.getDate() + i + 1);
      const dayOfWeek = fDate.getDay();
      // Slight weekend uplift heuristic derived from standard cinema seasonality
      const factor = dayOfWeek === 0 || dayOfWeek === 6 ? 1.2 : dayOfWeek === 5 ? 1.1 : 0.92;
      return {
        date: fDate.toISOString().split('T')[0],
        day: DAY_NAMES[dayOfWeek],
        projectedRevenue: Math.round(avgDailyGross * factor),
        projectedAdmissions: Math.round(avgDailyAdmits * factor),
      };
    });

    const maxHeatmapVal = Math.max(1, ...Object.values(heatmapAcc).map((v) => v.admissions));
    const occupancyHeatmap = DAY_NAMES.map((day) => ({
      day,
      slots: HEATMAP_HOURS.map((hour) => {
        const cell = heatmapAcc[`${day}_${hour}`];
        return {
          hour: `${String(hour).padStart(2, '0')}:00`,
          admissions: cell.admissions,
          intensity: Math.round((cell.admissions / maxHeatmapVal) * 100),
        };
      }),
    }));

    const capacity = totalAdmits + totalAvail;
    const ownOccupancy = capacity > 0 ? parseFloat(((totalAdmits / capacity) * 100).toFixed(1)) : 0;
    const ownAtp = totalAdmits > 0 ? Math.round(totalTicket / totalAdmits) : 0;
    const ownSph = totalAdmits > 0 ? Math.round(totalFnB / totalAdmits) : 0;
    const benchmarkRaw = circuitDocs[0] || {};

    return NextResponse.json(
      {
        success: true,
        cinema: { canonicalId: scope.canonicalCinemaId, name: scope.cinemaName, isAll: scope.isAll },
        dateRange: { fromDate, toDate },
        summary: {
          totalGrossRevenue: Math.round(totalGross),
          totalTicketRevenue: Math.round(totalTicket),
          totalFnBRevenue: Math.round(totalFnB),
          totalAdmissions: totalAdmits,
          occupancyPercent: ownOccupancy,
          atp: ownAtp,
          sph: ownSph,
          fnbToBoxRatioPercent:
            totalTicket > 0 ? parseFloat(((totalFnB / totalTicket) * 100).toFixed(1)) : 0,
          staffShiftsLogged: attendanceCount,
          admissionsPerStaffShift:
            attendanceCount > 0 ? parseFloat((totalAdmits / attendanceCount).toFixed(1)) : 0,
        },
        benchmark: {
          cinemaOccupancy: ownOccupancy,
          circuitAvgOccupancy: parseFloat((Number(benchmarkRaw.avgOccupancy) || 0).toFixed(1)),
          cinemaAtp: ownAtp,
          circuitAvgAtp: Math.round(Number(benchmarkRaw.avgAtp) || 0),
          cinemaSph: ownSph,
          circuitAvgSph: Math.round(Number(benchmarkRaw.avgSph) || 0),
        },
        channelBreakdown: [
          { channel: 'Counter / POS', revenue: Math.round(counterRev) },
          { channel: 'BookMyShow', revenue: Math.round(bmsRev) },
          { channel: 'Website / App', revenue: Math.round(webRev) },
          { channel: 'Other Aggregators', revenue: Math.round(otherRev) },
        ],
        dailyTrend,
        occupancyHeatmap,
        movies: Array.from(movieMap.values())
          .map((m) => ({
            title: m.title,
            shows: m.shows,
            ticketsSold: m.ticketsSold,
            ticketRevenue: Math.round(m.ticketRevenue),
            fnbRevenue: Math.round(m.fnbRevenue),
            totalRevenue: Math.round(m.totalRevenue),
            avgOccupancy: m.count > 0 ? parseFloat((m.occupancySum / m.count).toFixed(1)) : 0,
            atp: m.ticketsSold > 0 ? Math.round(m.ticketRevenue / m.ticketsSold) : 0,
          }))
          .sort((a, b) => b.totalRevenue - a.totalRevenue),
        forecast7Day,
      },
      { headers: CONNCLOUD_CORS_HEADERS }
    );
  } catch (error: any) {
    console.error('[GET /api/conncloud/analytics] Error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to load analytics' },
      { status: 500, headers: CONNCLOUD_CORS_HEADERS }
    );
  }
}
