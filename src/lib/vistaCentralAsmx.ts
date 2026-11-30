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
