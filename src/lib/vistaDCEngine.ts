// Shared Vista DCEngineService SOAP Client & XML Diffgram Parser
// Reuses the exact proven Ahilyanagar Vista integration, parameterized per franchise.

export interface VistaDCEngineConfig {
  dcEngineUrl: string;
  endpointServerId: string;
  workstationPrefixes: string[];
  glassItemIds: string[];
  timeoutMs?: number;
}

export const AHILYANAGAR_DC_ENGINE_CONFIG: VistaDCEngineConfig = {
  dcEngineUrl: process.env.VISTA_DC_ENGINE_URL || 'http://103.129.101.135/WSVistaDCEngine/DCEngineService.asmx',
  endpointServerId: process.env.VISTA_ENDPOINT_SERVER_ID || '192.168.110.2',
  workstationPrefixes: ['CPKHC', 'CPKHFC'],
  glassItemIds: ['1'],
  timeoutMs: 12000,
};

/**
 * Executes a SQL command directly on the Cinema POS database via Vista DCEngineService SOAP.
 */
export async function queryVistaDCEngine(
  sqlCmd: string,
  config: Partial<VistaDCEngineConfig> = {}
): Promise<string> {
  const dcEngineUrl = config.dcEngineUrl || AHILYANAGAR_DC_ENGINE_CONFIG.dcEngineUrl;
  const endpointServerId = config.endpointServerId || AHILYANAGAR_DC_ENGINE_CONFIG.endpointServerId;
  const timeoutMs = config.timeoutMs || AHILYANAGAR_DC_ENGINE_CONFIG.timeoutMs || 12000;

  const soapPayload = `<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xsd="http://www.w3.org/2001/XMLSchema" xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <GetList xmlns="http://vista.co.nz/WSVistaDCEngine">
      <cinfo>
        <AppId>CircuitStats</AppId>
        <Stateful>false</Stateful>
        <EndpointServerId>${endpointServerId}</EndpointServerId>
      </cinfo>
      <cmd>${sqlCmd.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</cmd>
    </GetList>
  </soap:Body>
</soap:Envelope>`;

  const response = await fetch(dcEngineUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/xml; charset=utf-8',
      SOAPAction: 'http://vista.co.nz/WSVistaDCEngine/GetList',
    },
    body: soapPayload,
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!response.ok) {
    throw new Error(`Vista DC Engine HTTP ${response.status} (${response.statusText})`);
  }

  return response.text();
}

/**
 * Parses XML diffgram tables from DCEngine response.
 */
export function parseDiffgramTables(xmlStr: string): Record<string, string>[] {
  const rows: Record<string, string>[] = [];
  if (!xmlStr) return rows;
  const diffgramMatch = xmlStr.match(/<diffgr:diffgram[\s\S]*?<\/diffgr:diffgram>/i);
  if (!diffgramMatch) return rows;

  const tableRegex = /<Table\b[^>]*>([\s\S]*?)<\/Table>/gi;
  let match;

  while ((match = tableRegex.exec(diffgramMatch[0])) !== null) {
    const tableContent = match[1];
    const rowObj: Record<string, string> = {};
    const fieldRegex = /<([a-zA-Z0-9_]+)>([^<]*)<\/\1>/g;
    let fieldMatch;

    while ((fieldMatch = fieldRegex.exec(tableContent)) !== null) {
      rowObj[fieldMatch[1]] = fieldMatch[2];
    }

    if (Object.keys(rowObj).length > 0) {
      rows.push(rowObj);
    }
  }

  return rows;
}

/**
 * Builds SQL LIKE condition for F&B workstation prefixes (e.g. ['CPKHC', 'CPKHFC']).
 * If empty, matches all workstations ('1=1').
 */
export function buildWorkstationLikeClause(prefixes?: string[], column = 'i.Workstation_strCode'): string {
  const list = (prefixes || []).map((p) => p.replace(/[^a-zA-Z0-9_-]/g, '')).filter(Boolean);
  if (list.length === 0) return '1=1';
  return `(${list.map((p) => `${column} LIKE '${p}%'`).join(' OR ')})`;
}
