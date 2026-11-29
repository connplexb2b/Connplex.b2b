import { NextRequest, NextResponse } from 'next/server';
import { queryVistaDCEngine, parseDiffgramTables, AHILYANAGAR_DC_ENGINE_CONFIG } from '@/lib/vistaDCEngine';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const endpointServerId = String(body.key || body.endpointServerId || '').trim();
    const dcEngineUrl = String(body.dcEngineUrl || AHILYANAGAR_DC_ENGINE_CONFIG.dcEngineUrl).trim();

    if (!endpointServerId) {
      return NextResponse.json({ success: false, error: 'Franchise Key / EndpointServerId is required' }, { status: 400 });
    }

    const startedAt = Date.now();
    const xml = await queryVistaDCEngine(
      'SELECT TOP 5 Film_strCode, Film_strTitle FROM tblFilm WITH (NOLOCK)',
      { dcEngineUrl, endpointServerId, timeoutMs: 10000 }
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
          ? `Connected to Vista POS (${endpointServerId}) in ${latencyMs}ms — ${rows.length} film records verified.`
          : `Reached Vista DCEngine (${endpointServerId}) in ${latencyMs}ms, but 0 rows returned.`,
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
