// Vista Central ASMX JSON Client (http://14.194.50.141/api.asmx)
// Used for all Connplex franchises (e.g. CN42 Adani Shantigram, CN06 Prahladnagar, etc.)
// while Ahilyanagar (CN01 / FR-CL16) continues using its direct POS DCEngine + ASMX setup untouched.

export const DEFAULT_ASMX_BASE = 'http://14.194.50.141';

export function parseAsmxJson(rawText: string): any {
  if (!rawText) return null;
  const idx = rawText.indexOf('{"d":null}');
  const cleaned = idx > 0 ? rawText.slice(0, idx).trim() : rawText.trim();
  const parsed = JSON.parse(cleaned);
  if (parsed && typeof parsed === 'object' && 'd' in parsed && typeof parsed.d === 'string') {
    return JSON.parse(parsed.d);
  }
  return parsed;
}

export function parseVistaNetDate(rawDateStr: string | undefined | null): Date | null {
  if (!rawDateStr) return null;
  const match = String(rawDateStr).match(/\/Date\((\d+)\)\//);
  if (match) {
    return new Date(parseInt(match[1], 10));
  }
  const d = new Date(rawDateStr);
  return isNaN(d.getTime()) ? null : d;
}

export interface VistaCinemaDirectoryItem {
  Cinema_strName: string;
  Cinema_strID: string;
  License_strCode: string;
}

/**
 * Looks up a cinema in Vista's GetAllcinemaDetails by License_strCode (e.g. "6445"),
 * Cinema_strID (e.g. "CN42"), or partial name.
 */
export async function lookupVistaCinema(
  keyOrId: string,
  asmxBaseUrl = DEFAULT_ASMX_BASE
): Promise<VistaCinemaDirectoryItem | null> {
  const cleanKey = String(keyOrId || '').trim();
  if (!cleanKey) return null;
  const base = asmxBaseUrl.replace(/\/+$/, '');

  try {
    const res = await fetch(`${base}/api.asmx/GetAllcinemaDetails`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: '{}',
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return null;
    const json = parseAsmxJson(await res.text());
    const list: VistaCinemaDirectoryItem[] = json?.data?.ItemCinemaDetails || [];

    const exact = list.find(
      (c) =>
        String(c.License_strCode || '').trim() === cleanKey ||
        String(c.Cinema_strID || '').trim().toUpperCase() === cleanKey.toUpperCase()
    );
    if (exact) return exact;

    const byName = list.find((c) =>
      String(c.Cinema_strName || '').toLowerCase().includes(cleanKey.toLowerCase())
    );
    return byName || null;
  } catch (err) {
    console.warn('[vistaCentralAsmx] lookupVistaCinema failed:', err);
    return null;
  }
}

export async function fetchVistaAsmxRevenue(
  vistaCinemaId: string,
  fromDate: string,
  toDate: string,
  asmxBaseUrl = DEFAULT_ASMX_BASE
) {
  const base = asmxBaseUrl.replace(/\/+$/, '');
  const res = await fetch(`${base}/api.asmx/GetFranchiseRevenueDashboard`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({
      CinemaID: vistaCinemaId,
      FromDate: fromDate,
      ToDate: toDate,
    }),
    signal: AbortSignal.timeout(12000),
  });

  if (!res.ok) {
    throw new Error(`Vista ASMX GetFranchiseRevenueDashboard HTTP ${res.status}`);
  }
  const json = parseAsmxJson(await res.text());
  return json?.data || null;
}

export async function fetchVistaAsmxSessions(
  vistaCinemaId: string,
  asmxBaseUrl = DEFAULT_ASMX_BASE
): Promise<any[]> {
  const base = asmxBaseUrl.replace(/\/+$/, '');
  const res = await fetch(
    `${base}/api.asmx/GetCinemawiseSession?CinemaID=${encodeURIComponent(vistaCinemaId)}`,
    {
      method: 'GET',
      signal: AbortSignal.timeout(12000),
    }
  );
  if (!res.ok) {
    throw new Error(`Vista ASMX GetCinemawiseSession HTTP ${res.status}`);
  }
  const json = parseAsmxJson(await res.text());
  return Array.isArray(json?.data?.SessionList) ? json.data.SessionList : [];
}

async function fetchAsmxPostJson(url: string, bodyObj: Record<string, any> = {}, timeoutMs = 12000): Promise<any> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(bodyObj),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) return null;
  return parseAsmxJson(await res.text());
}

function formatIstDate(dt: Date): string {
  return dt.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

/**
 * Computes exact seats sold, capacity, occupancy, and box office revenue for any ASMX cinema
 * by joining GetCinemawiseSession + Session_AreaCount + GetCinemawisePrice + GetDailyTicketAndFnbData (Films).
 */
export async function fetchVistaAsmxLiveSessionMetrics(
  vistaCinemaId: string,
  fromDate: string,
  toDate: string,
  asmxBaseUrl = DEFAULT_ASMX_BASE
) {
  const base = asmxBaseUrl.replace(/\/+$/, '');
  const targetId = vistaCinemaId.trim().toUpperCase();

  const [sessions, areaJson, priceJson, dailyMetaJson] = await Promise.all([
    fetchVistaAsmxSessions(vistaCinemaId, base).catch(() => []),
    fetchAsmxPostJson(`${base}/api.asmx/Session_AreaCount`, {}, 15000).catch(() => null),
    fetchAsmxPostJson(`${base}/api.asmx/GetCinemawisePrice`, { CinemaID: vistaCinemaId }, 12000).catch(() => null),
    fetchAsmxPostJson(`${base}/api.asmx/GetDailyTicketAndFnbData`, { CinemaID: vistaCinemaId, Date: toDate }, 12000).catch(() => null),
  ]);

  // 1. Index film metadata by Film_strCode
  const filmMap = new Map<string, { title: string; censor: string; duration: number }>();
  const rawFilms: any[] = dailyMetaJson?.data?.Tickets?.Films || [];
  for (const f of rawFilms) {
    if (f?.Film_strCode) {
      filmMap.set(String(f.Film_strCode), {
        title: String(f.Film_strTitle || f.Film_strCode).trim(),
        censor: String(f.Film_strCensor || 'UA').trim(),
        duration: Number(f.Film_intDuration) || 135,
      });
    }
  }

  // 2. Index prices by `${PGroup_strCode}|${AreaCat_strCode}` (preferring adult non-comp, lowest Price_intSequence)
  const priceMap = new Map<string, number>();
  const priceRows: any[] = priceJson?.data?.CinemawisePriceList || [];
  const sortedPrices = [...priceRows].sort((a, b) => {
    const aScore = (a.Price_strComp === 'Y' ? 10 : 0) + (a.Price_strChildTicket === 'Y' ? 5 : 0) + (Number(a.Price_intSequence) || 99) / 1000;
    const bScore = (b.Price_strComp === 'Y' ? 10 : 0) + (b.Price_strChildTicket === 'Y' ? 5 : 0) + (Number(b.Price_intSequence) || 99) / 1000;
    return aScore - bScore;
  });
  for (const p of sortedPrices) {
    const key = `${String(p.PGroup_strCode || '').trim()}|${String(p.AreaCat_strCode || '').trim()}`;
    const amt = Number(p.Price_curPrice) || 0;
    if (!priceMap.has(key) && amt > 0) {
      priceMap.set(key, amt);
    }
  }

  // 3. Index Session_AreaCount by Session_lngSessionId for this cinema
  const areaBySession = new Map<string, Array<{ areaCat: string; avail: number; total: number }>>();
  const allAreaRows: any[] = areaJson?.data?.ItemPrice || [];
  for (const a of allAreaRows) {
    if (String(a?.Cinema_strID || '').trim().toUpperCase() !== targetId) continue;
    const sid = String(a.Session_lngSessionId || '');
    if (!sid) continue;
    const list = areaBySession.get(sid) || [];
    list.push({
      areaCat: String(a.AreaCat_strCode || '').trim(),
      avail: Number(a.SessAC_intSeatsAvail) || 0,
      total: Number(a.SessAC_intSeatsTotal) || 0,
    });
    areaBySession.set(sid, list);
  }

  // 4. Compute exact per-session sold, capacity, and ticket revenue
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const dailyMap = new Map<
    string,
    { Date: string; Day: string; TicketsSold: number; Capacity: number; TicketRevenue: number; ShowsCount: number }
  >();

  const computedSessions = sessions.map((s: any) => {
    const sid = String(s.Session_lngSessionId || '');
    const pGroup = String(s.PGroup_strCode || '').trim();
    const areaRows = areaBySession.get(sid) || [];

    let capacity = 0;
    let seatsAvail = 0;
    let seatsSold = 0;
    let sessionRevenue = 0;

    if (areaRows.length > 0) {
      for (const ar of areaRows) {
        const sold = Math.max(0, ar.total - ar.avail);
        capacity += ar.total;
        seatsAvail += ar.avail;
        seatsSold += sold;
        const unitPrice = priceMap.get(`${pGroup}|${ar.areaCat}`) || 0;
        sessionRevenue += sold * unitPrice;
      }
    } else {
      const total = Number(s.Session_intSeatsTotal) || 0;
      const avail = Number(s.Session_intSeatsAvail) || 0;
      capacity = total > 0 ? total : avail;
      seatsAvail = avail;
      seatsSold = total > 0 ? Math.max(0, total - avail) : 0;
    }

    const showDt = parseVistaNetDate(s.Session_dtmRealShow);
    const businessDate = showDt ? formatIstDate(showDt) : toDate;
    const showTime = showDt
      ? showDt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' })
      : '--:--';

    const occPercent = capacity > 0 ? parseFloat(((seatsSold / capacity) * 100).toFixed(1)) : 0;
    const filmCode = String(s.Film_strCode || 'UNKNOWN');
    const filmInfo = filmMap.get(filmCode);

    // Aggregate into dailyMap if within [fromDate, toDate]
    if (businessDate >= fromDate && businessDate <= toDate) {
      const cur = dailyMap.get(businessDate) || {
        Date: businessDate,
        Day: dayNames[new Date(businessDate).getDay()] || 'Mon',
        TicketsSold: 0,
        Capacity: 0,
        TicketRevenue: 0,
        ShowsCount: 0,
      };
      cur.TicketsSold += seatsSold;
      cur.Capacity += capacity;
      cur.TicketRevenue += Math.round(sessionRevenue);
      cur.ShowsCount += 1;
      dailyMap.set(businessDate, cur);
    }

    return {
      sessionId: sid,
      filmCode,
      filmTitle: filmInfo?.title || filmCode,
      censor: filmInfo?.censor || 'UA',
      durationMinutes: filmInfo?.duration || 135,
      screenNumber: Number(s.Screen_bytNum) || 1,
      screenName: s.Screen_strName || `Screen ${Number(s.Screen_bytNum) || 1}`,
      format: (s.Session_strAdditionalData || '').replace(/\|/g, ' ').trim() || '2K Digital',
      showTime,
      businessDate,
      seatsSold,
      seatsAvailable: seatsAvail,
      capacity,
      occupancyPercent: occPercent,
      grossCollection: Math.round(sessionRevenue),
      status: seatsSold >= capacity && capacity > 0 ? 'Sold Out' : occPercent > 70 ? 'Fast Filling' : 'Available',
      source: `Vista Central ASMX + AreaCount (${vistaCinemaId})`,
    };
  });

  const dailyBreakdown = Array.from(dailyMap.values())
    .sort((a, b) => a.Date.localeCompare(b.Date))
    .map((d) => ({
      Date: d.Date,
      Day: d.Day,
      TicketsSold: d.TicketsSold,
      OccupancyPercent: d.Capacity > 0 ? parseFloat(((d.TicketsSold / d.Capacity) * 100).toFixed(1)) : 0,
      DailyATP: d.TicketsSold > 0 ? parseFloat((d.TicketRevenue / d.TicketsSold).toFixed(2)) : 0,
      DailySPH: 0,
      DailySPHIncludingOSV: 0,
      FnBItemsSold: 0,
      CafeTransactions: 0,
      BoxTransactions: 0,
      ItemsPerTransaction: 0,
      IPH: 0,
      AVT: 0,
      ASR: '0%',
      TSR: '0%',
      TicketRevenue: d.TicketRevenue,
      NetTicketRevenue: d.TicketRevenue,
      FnBRevenue: 0,
      Glass3DRevenue: 0,
      TotalDailyRevenue: d.TicketRevenue,
      isLiveVista: true,
    }));

  const totalTicketsSold = dailyBreakdown.reduce((sum, d) => sum + d.TicketsSold, 0);
  const totalTicketRevenue = dailyBreakdown.reduce((sum, d) => sum + d.TicketRevenue, 0);
  const totalCapacity = Array.from(dailyMap.values()).reduce((sum, d) => sum + d.Capacity, 0);
  const overallOccupancyPercent = totalCapacity > 0 ? parseFloat(((totalTicketsSold / totalCapacity) * 100).toFixed(1)) : 0;
  const overallATP = totalTicketsSold > 0 ? parseFloat((totalTicketRevenue / totalTicketsSold).toFixed(2)) : 0;

  return {
    Summary: {
      TotalGrossRevenue: totalTicketRevenue,
      TotalTicketRevenue: totalTicketRevenue,
      TotalFnBRevenue: 0,
      Total3DGlassRevenue: 0,
      TotalTicketsSold: totalTicketsSold,
      TotalFnBItemsSold: 0,
      OverallATP: overallATP,
      OverallSPH: 0,
      OverallOccupancyPercent: overallOccupancyPercent,
      FnBToBoxOfficeRatioPercent: 0,
    },
    DailyBreakdown: dailyBreakdown,
    liveSessions: computedSessions,
  };
}
