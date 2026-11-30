import { NextRequest, NextResponse } from 'next/server';
import { queryVistaDCEngine, parseDiffgramTables, AHILYANAGAR_DC_ENGINE_CONFIG } from '@/lib/vistaDCEngine';
import { lookupVistaCinema, fetchVistaAsmxSessions } from '@/lib/vistaCentralAsmx';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const key = String(body.key || body.endpointServerId || '').trim();
    const dcEngineUrl = String(body.dcEngineUrl || AHILYANAGAR_DC_ENGINE_CONFIG.dcEngineUrl).trim();

    if (!key) {
      return NextResponse.json({ success: false, error: 'Franchise Key / License Number is required' }, { status: 400 });
    }

    const startedAt = Date.now();
    // 1. Check Vista Central ASMX directory first (by License_strCode or Cinema_strID)
    const cinemaMatch = await lookupVistaCinema(key);
    if (cinemaMatch) {
      const sessions = await fetchVistaAsmxSessions(cinemaMatch.Cinema_strID).catch(() => []);
      const latencyMs = Date.now() - startedAt;
      return NextResponse.json({
        success: true,
        connected: true,
        latencyMs,
        cinema: cinemaMatch,
        sessionsCount: sessions.length,
        message: `Verified in Vista Central ASMX (${latencyMs}ms): ${cinemaMatch.Cinema_strName} (ID: ${cinemaMatch.Cinema_strID}, License: ${cinemaMatch.License_strCode}) — ${sessions.length} live sessions.`,
      });
    }

    // 2. Fallback to DCEngine SOAP test
    const xml = await queryVistaDCEngine(
      'SELECT TOP 5 Film_strCode, Film_strTitle FROM tblFilm WITH (NOLOCK)',
      { dcEngineUrl, endpointServerId: key, timeoutMs: 10000 }
    );
    const rows = parseDiffgramTables(xml);
    const latencyMs = Date.now() - startedAt;

    return NextResponse.json({
      success: true,
      connected: rows.length > 0,
      latencyMs,
      sampleFilmsCount: rows.length,
      message:
        rows.length > 0
          ? `Connected to Vista POS (${key}) in ${latencyMs}ms — ${rows.length} film records verified.`
          : `Reached Vista DCEngine (${key}) in ${latencyMs}ms, but 0 rows returned.`,
    });
  } catch (error: any) {
    return NextResponse.json(
      {
        success: false,
        connected: false,
        error: error.message || 'Vista POS connection failed',
      },
      { status: 200 }
    );
  }
}
