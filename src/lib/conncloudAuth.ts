import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { resolveFranchiseContext } from './franchiseResolver';

const CONNCLOUD_COOKIE_NAME_VALUE = 'conncloud_token';
export const CONNCLOUD_COOKIE_NAME = CONNCLOUD_COOKIE_NAME_VALUE;
const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

// TODO phase 2: require CONNCLOUD_JWT_SECRET
const DEFAULT_JWT_SECRET = 'connplex-conncloud-dev-jwt-secret-set-env-in-prod';

if (
  process.env.NODE_ENV === 'production' &&
  !process.env.CONNCLOUD_JWT_SECRET &&
  !process.env.JWT_SECRET
) {
  console.warn(
    '[conncloudAuth] CONNCLOUD_JWT_SECRET is not set. Set it in your environment variables for production security.'
  );
}

function getJwtSecret(): string {
  const secret = process.env.CONNCLOUD_JWT_SECRET || process.env.JWT_SECRET;
  return typeof secret === 'string' && secret.trim().length > 0 ? secret.trim() : DEFAULT_JWT_SECRET;
}

export function isConnCloudJwtConfigured(): boolean {
  return getJwtSecret().length > 0;
}

export function isApiAuthRequired(): boolean {
  return process.env.REQUIRE_API_AUTH === 'true';
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const CINEMA_ID_RE = /^[a-zA-Z0-9_-]{1,40}$/;

export function isValidIsoDate(value?: string | null): boolean {
  if (!value || typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!ISO_DATE_RE.test(trimmed)) return false;
  const [y, m, d] = trimmed.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function isValidCinemaId(value?: string | null): boolean {
  if (!value || typeof value !== 'string') return false;
  return CINEMA_ID_RE.test(value.trim());
}

export function safeEqualSecret(candidate: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(String(candidate)).digest();
  const b = crypto.createHash('sha256').update(String(expected)).digest();
  return crypto.timingSafeEqual(a, b);
}

export function requirePosSyncSecret(
  req: NextRequest,
  bodySyncKey?: string
): { ok: true } | { ok: false; response: NextResponse } {
  const envSecret = typeof process.env.POS_SYNC_SECRET === 'string' ? process.env.POS_SYNC_SECRET.trim() : '';
  if (!envSecret) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, error: 'POS synchronization secret is not configured on the server.' },
        { status: 503, headers: CONNCLOUD_CORS_HEADERS }
      ),
    };
  }

  const headerKey = (req.headers.get('x-pos-sync-key') || '').trim();
  const authHeader = (req.headers.get('authorization') || '').trim();
  const bearerKey = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const candidate = headerKey || bearerKey || (bodySyncKey || '').trim();

  if (!candidate || !safeEqualSecret(candidate, envSecret)) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, error: 'Unauthorized: invalid or missing sync secret.' },
        { status: 401, headers: CONNCLOUD_CORS_HEADERS }
      ),
    };
  }

  return { ok: true };
}

export type ConnCloudRole =
  | 'SUPER_ADMIN'
  | 'CORPORATE_ADMIN'
  | 'FRANCHISE_OWNER'
  | 'FRANCHISE_MANAGER'
  | 'CINEMA_MANAGER'
  | 'FINANCE_MANAGER'
  | 'OPERATIONS_MANAGER'
  | 'STAFF'
  | 'AUDITOR';

export type ConnCloudModule =
  | 'dashboard'
  | 'analytics'
  | 'finance'
  | 'movies'
  | 'tickets'
  | 'fnb'
  | 'staff'
  | 'operations'
  | 'marketing'
  | 'reports'
  | 'support'
  | 'notifications'
  | 'settings';

export type PermissionLevel = 'full' | 'write' | 'view' | 'own' | 'none';

export interface ConnCloudJwtPayload {
  userId: string;
  name: string;
  email: string;
  role: ConnCloudRole;
  displayRole: string;
  authorizedCinemaIds: string[]; // ['*'] for corporate/super admin
  isCorporate: boolean;
  iat: number;
  exp: number;
}

export const CONNCLOUD_CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Telemetry-Key',
  'Access-Control-Allow-Credentials': 'true',
};

const ROLE_MATRIX: Record<ConnCloudRole, Record<ConnCloudModule, PermissionLevel>> = {
  SUPER_ADMIN: {
    dashboard: 'full',
    analytics: 'full',
    finance: 'full',
    movies: 'full',
    tickets: 'full',
    fnb: 'full',
    staff: 'full',
    operations: 'full',
    marketing: 'full',
    reports: 'full',
    support: 'full',
    notifications: 'full',
    settings: 'full',
  },
  CORPORATE_ADMIN: {
    dashboard: 'full',
    analytics: 'full',
    finance: 'full',
    movies: 'full',
    tickets: 'full',
    fnb: 'full',
    staff: 'full',
    operations: 'full',
    marketing: 'full',
    reports: 'full',
    support: 'full',
    notifications: 'full',
    settings: 'write',
  },
  FRANCHISE_OWNER: {
    dashboard: 'full',
    analytics: 'full',
    finance: 'full',
    movies: 'full',
    tickets: 'full',
    fnb: 'full',
    staff: 'write',
    operations: 'write',
    marketing: 'full',
    reports: 'full',
    support: 'full',
    notifications: 'full',
    settings: 'own',
  },
  FRANCHISE_MANAGER: {
    dashboard: 'full',
    analytics: 'full',
    finance: 'view',
    movies: 'full',
    tickets: 'full',
    fnb: 'full',
    staff: 'full',
    operations: 'full',
    marketing: 'full',
    reports: 'full',
    support: 'full',
    notifications: 'full',
    settings: 'view',
  },
  CINEMA_MANAGER: {
    dashboard: 'full',
    analytics: 'view',
    finance: 'view',
    movies: 'full',
    tickets: 'full',
    fnb: 'full',
    staff: 'full',
    operations: 'full',
    marketing: 'view',
    reports: 'full',
    support: 'full',
    notifications: 'full',
    settings: 'view',
  },
  FINANCE_MANAGER: {
    dashboard: 'view',
    analytics: 'view',
    finance: 'full',
    movies: 'view',
    tickets: 'view',
    fnb: 'view',
    staff: 'view',
    operations: 'none',
    marketing: 'view',
    reports: 'full',
    support: 'write',
    notifications: 'full',
    settings: 'none',
  },
  OPERATIONS_MANAGER: {
    dashboard: 'view',
    analytics: 'view',
    finance: 'none',
    movies: 'full',
    tickets: 'view',
    fnb: 'full',
    staff: 'view',
    operations: 'full',
    marketing: 'none',
    reports: 'full',
    support: 'full',
    notifications: 'full',
    settings: 'none',
  },
  STAFF: {
    dashboard: 'view',
    analytics: 'none',
    finance: 'none',
    movies: 'none',
    tickets: 'none',
    fnb: 'view',
    staff: 'own',
    operations: 'view',
    marketing: 'none',
    reports: 'none',
    support: 'write',
    notifications: 'full',
    settings: 'none',
  },
  AUDITOR: {
    dashboard: 'view',
    analytics: 'view',
    finance: 'view',
    movies: 'view',
    tickets: 'view',
    fnb: 'view',
    staff: 'view',
    operations: 'view',
    marketing: 'view',
    reports: 'view',
    support: 'view',
    notifications: 'view',
    settings: 'none',
  },
};

export function normalizeRole(rawRole?: string): ConnCloudRole {
  const r = String(rawRole || '').trim().toUpperCase();
  if (r.includes('SUPER') || r === 'CORPORATE_ADMIN') {
    return r.includes('SUPER') ? 'SUPER_ADMIN' : 'CORPORATE_ADMIN';
  }
  if (r.includes('CORPORATE')) return 'CORPORATE_ADMIN';
  if (r.includes('FINANCE')) return 'FINANCE_MANAGER';
  if (r.includes('OPERATIONS') || r.includes('OPS')) return 'OPERATIONS_MANAGER';
  if (r.includes('CINEMA MANAGER')) return 'CINEMA_MANAGER';
  if (r.includes('FRANCHISE MANAGER') || r === 'MANAGER') return 'FRANCHISE_MANAGER';
  if (r.includes('AUDITOR')) return 'AUDITOR';
  if (r === 'STAFF') return 'STAFF';
  return 'FRANCHISE_OWNER';
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(input: string): string {
  const padLen = (4 - (input.length % 4)) % 4;
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat(padLen);
  return Buffer.from(padded, 'base64').toString('utf8');
}

export function signConnCloudToken(
  payload: Omit<ConnCloudJwtPayload, 'iat' | 'exp'>,
  ttlSeconds: number = TOKEN_TTL_SECONDS
): string {
  const secret = getJwtSecret();
  const now = Math.floor(Date.now() / 1000);
  const fullPayload: ConnCloudJwtPayload = {
    ...payload,
    iat: now,
    exp: now + ttlSeconds,
  };
  const headerB64 = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payloadB64 = base64UrlEncode(JSON.stringify(fullPayload));
  const data = `${headerB64}.${payloadB64}`;
  const sig = crypto.createHmac('sha256', secret).update(data).digest();
  return `${data}.${base64UrlEncode(sig)}`;
}

export function verifyConnCloudToken(token: string): ConnCloudJwtPayload | null {
  try {
    const secret = getJwtSecret();
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [headerB64, payloadB64, sigB64] = parts;
    const data = `${headerB64}.${payloadB64}`;
    const expectedSig = base64UrlEncode(crypto.createHmac('sha256', secret).update(data).digest());

    const sigBuf = Buffer.from(sigB64);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length) return null;
    if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

    const payload = JSON.parse(base64UrlDecode(payloadB64)) as ConnCloudJwtPayload;
    if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export function extractTokenFromRequest(req: NextRequest): string | null {
  const authHeader = req.headers.get('authorization') || req.headers.get('Authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  const cookieToken = req.cookies.get(CONNCLOUD_COOKIE_NAME)?.value;
  return cookieToken || null;
}

export function buildAuthorizedCinemaIds(
  role: ConnCloudRole,
  cinemaId?: string,
  franchiseCode?: string
): { authorizedCinemaIds: string[]; isCorporate: boolean } {
  const isCorporate =
    role === 'SUPER_ADMIN' ||
    role === 'CORPORATE_ADMIN' ||
    String(cinemaId || '').toLowerCase() === 'all' ||
    String(franchiseCode || '').toUpperCase() === 'ALL';

  if (isCorporate) {
    return { authorizedCinemaIds: ['*'], isCorporate: true };
  }

  const ids = new Set<string>();
  if (franchiseCode && franchiseCode.trim()) ids.add(franchiseCode.trim());
  if (cinemaId && cinemaId.trim()) ids.add(cinemaId.trim());

  // Normalize Ahilyanagar aliases so c5, CN01, and FR-CL16 are treated equivalently
  const lowerIds = Array.from(ids).map((i) => i.toLowerCase());
  if (
    lowerIds.includes('c5') ||
    lowerIds.includes('cn01') ||
    lowerIds.includes('fr-cl16') ||
    lowerIds.includes('cl16') ||
    lowerIds.includes('ahilyanagar')
  ) {
    ids.add('FR-CL16');
    ids.add('CN01');
    ids.add('c5');
    ids.add('ahilyanagar');
  }

  return { authorizedCinemaIds: Array.from(ids), isCorporate: false };
}

export function canAccessModule(
  role: ConnCloudRole,
  mod: ConnCloudModule,
  mode: 'read' | 'write' = 'read'
): boolean {
  const level = ROLE_MATRIX[role]?.[mod] ?? 'none';
  if (level === 'none') return false;
  if (mode === 'read') return true;
  return level === 'full' || level === 'write';
}

export interface AuthSuccess {
  ok: true;
  user: ConnCloudJwtPayload;
}

export interface AuthFailure {
  ok: false;
  response: NextResponse;
}

export function requireConnCloudAuth(
  req: NextRequest,
  mod?: ConnCloudModule,
  mode: 'read' | 'write' = 'read'
): AuthSuccess | AuthFailure {
  const token = extractTokenFromRequest(req);
  if (!token) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, error: 'Authentication required. Please sign in to ConnCloud.' },
        { status: 401, headers: CONNCLOUD_CORS_HEADERS }
      ),
    };
  }

  const payload = verifyConnCloudToken(token);
  if (!payload) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, error: 'Invalid or expired ConnCloud session token.' },
        { status: 401, headers: CONNCLOUD_CORS_HEADERS }
      ),
    };
  }

  if (mod && !canAccessModule(payload.role, mod, mode)) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          success: false,
          error: `Role '${payload.displayRole}' does not have ${mode} access to module '${mod}'.`,
        },
        { status: 403, headers: CONNCLOUD_CORS_HEADERS }
      ),
    };
  }

  return { ok: true, user: payload };
}

export interface ScopedCinemaResult {
  ok: true;
  isAll: boolean;
  canonicalCinemaId: string; // e.g. 'FR-CL16' or 'ALL'
  cinemaAliases: string[]; // all equivalent IDs for Mongo $in queries
  vistaCinemaId?: string;
  cinemaName: string;
}

/**
 * Strictly validates that the authenticated user is allowed to access requestedCinemaId
 * and returns normalized MongoDB filter aliases.
 */
export async function resolveAuthorizedCinemaScope(
  user: ConnCloudJwtPayload,
  requestedCinemaId?: string | null
): Promise<ScopedCinemaResult | { ok: false; response: NextResponse }> {
  const rawReq = String(requestedCinemaId || '').trim();
  const wantsAll = !rawReq || rawReq.toLowerCase() === 'all';

  if (user.isCorporate || user.authorizedCinemaIds.includes('*')) {
    if (wantsAll) {
      return {
        ok: true,
        isAll: true,
        canonicalCinemaId: 'ALL',
        cinemaAliases: [],
        cinemaName: 'All Connplex Cinemas',
      };
    }
    const ctx = await resolveFranchiseContext(rawReq);
    const aliases = Array.from(
      new Set([
        ctx.franchiseCode,
        ctx.vistaCinemaId,
        ctx.locationKey,
        rawReq,
        ...(ctx.isAhilyanagar ? ['c5', 'CN01', 'FR-CL16', 'ahilyanagar'] : []),
      ])
    );
    return {
      ok: true,
      isAll: false,
      canonicalCinemaId: ctx.franchiseCode,
      cinemaAliases: aliases,
      vistaCinemaId: ctx.vistaCinemaId,
      cinemaName: ctx.name,
    };
  }

  // Non-corporate tenant: restrict strictly to authorizedCinemaIds
  const primaryId = user.authorizedCinemaIds[0];
  if (!primaryId) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, error: 'No cinema assigned to this account.' },
        { status: 403, headers: CONNCLOUD_CORS_HEADERS }
      ),
    };
  }

  if (wantsAll) {
    const ctx = await resolveFranchiseContext(primaryId);
    const aliases = Array.from(
      new Set([
        ...user.authorizedCinemaIds,
        ctx.franchiseCode,
        ctx.vistaCinemaId,
        ctx.locationKey,
        ...(ctx.isAhilyanagar ? ['c5', 'CN01', 'FR-CL16', 'ahilyanagar'] : []),
      ])
    );
    return {
      ok: true,
      isAll: false,
      canonicalCinemaId: ctx.franchiseCode,
      cinemaAliases: aliases,
      vistaCinemaId: ctx.vistaCinemaId,
      cinemaName: ctx.name,
    };
  }

  const reqCtx = await resolveFranchiseContext(rawReq);
  const authorizedLower = new Set(user.authorizedCinemaIds.map((id) => id.toLowerCase()));
  const candidates = [
    rawReq.toLowerCase(),
    reqCtx.franchiseCode.toLowerCase(),
    reqCtx.vistaCinemaId.toLowerCase(),
    reqCtx.locationKey.toLowerCase(),
  ];

  const isAllowed = candidates.some((c) => authorizedLower.has(c));
  if (!isAllowed) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          success: false,
          error: `Forbidden: you do not have access to cinema '${rawReq}'.`,
        },
        { status: 403, headers: CONNCLOUD_CORS_HEADERS }
      ),
    };
  }

  const aliases = Array.from(
    new Set([
      reqCtx.franchiseCode,
      reqCtx.vistaCinemaId,
      reqCtx.locationKey,
      rawReq,
      ...(reqCtx.isAhilyanagar ? ['c5', 'CN01', 'FR-CL16', 'ahilyanagar'] : []),
    ])
  );
  return {
    ok: true,
    isAll: false,
    canonicalCinemaId: reqCtx.franchiseCode,
    cinemaAliases: aliases,
    vistaCinemaId: reqCtx.vistaCinemaId,
    cinemaName: reqCtx.name,
  };
}

export function buildCinemaMongoFilter(scope: ScopedCinemaResult, field = 'cinemaId'): Record<string, any> {
  if (scope.isAll) return {};
  return { [field]: { $in: scope.cinemaAliases } };
}

/**
 * Feature-flagged authentication + tenant scope guard for legacy routes.
 * Enforced strictly when process.env.REQUIRE_API_AUTH === 'true';
 * defaults to no-op so released mobile app testers continue working until updated.
 */
export async function maybeRequireConnCloudAuth(
  req: NextRequest,
  mod: ConnCloudModule,
  mode: 'read' | 'write',
  requestedCinemaId?: string | null
): Promise<
  | { ok: true; enforced: false }
  | { ok: true; enforced: true; user: ConnCloudJwtPayload; scope: ScopedCinemaResult }
  | { ok: false; response: NextResponse }
> {
  if (!isApiAuthRequired()) {
    return { ok: true, enforced: false };
  }

  const auth = requireConnCloudAuth(req, mod, mode);
  if (!auth.ok) return auth;

  const scope = await resolveAuthorizedCinemaScope(auth.user, requestedCinemaId);
  if (!scope.ok) return scope;

  return { ok: true, enforced: true, user: auth.user, scope };
}

export function resolveDateRangeParams(
  searchParams: URLSearchParams
): { fromDate: string; toDate: string } {
  const explicitFrom = searchParams.get('fromDate') || searchParams.get('from');
  const explicitTo = searchParams.get('toDate') || searchParams.get('to');
  const today = new Date();
  const fmt = (d: Date) => d.toISOString().split('T')[0];

  if (explicitFrom && explicitTo) {
    return { fromDate: explicitFrom, toDate: explicitTo };
  }

  const preset = (searchParams.get('datePreset') || searchParams.get('dateRange') || 'Last 30 Days')
    .trim()
    .toLowerCase();

  const toDate = fmt(today);
  const start = new Date(today);

  if (preset === 'today') {
    return { fromDate: toDate, toDate };
  }
  if (preset === 'yesterday') {
    start.setDate(today.getDate() - 1);
    const y = fmt(start);
    return { fromDate: y, toDate: y };
  }
  if (preset.includes('7')) {
    start.setDate(today.getDate() - 6);
    return { fromDate: fmt(start), toDate };
  }
  if (preset === 'this month' || preset === 'mtd' || preset === 'month-to-date') {
    start.setDate(1);
    return { fromDate: fmt(start), toDate };
  }
  if (preset === 'this year' || preset === 'ytd') {
    start.setMonth(0, 1);
    return { fromDate: fmt(start), toDate };
  }

  // Default: Last 30 Days
  start.setDate(today.getDate() - 29);
  return { fromDate: fmt(start), toDate };
}

export function attachAuthCookie(res: NextResponse, token: string): NextResponse {
  res.cookies.set({
    name: CONNCLOUD_COOKIE_NAME,
    value: token,
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: TOKEN_TTL_SECONDS,
  });
  return res;
}

export function clearAuthCookie(res: NextResponse): NextResponse {
  res.cookies.set({
    name: CONNCLOUD_COOKIE_NAME,
    value: '',
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
  return res;
}
