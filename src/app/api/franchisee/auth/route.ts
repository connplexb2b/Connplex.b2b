import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db';
import FranchiseUser from '@/models/FranchiseUser';
import Franchise from '@/models/Franchise';
import { verifyPassword } from '@/lib/passwordAuth';
import { AHILYANAGAR_USER, DEFAULT_CORPORATE_USER, FranchiseeUser } from '@/lib/franchiseeAuth';

function verifyEnvHashFallback(
  loginInput: string,
  password: string
): { success: boolean; user?: FranchiseeUser } {
  const ahilyaLogins = new Set([
    'ahilyanagar',
    'ahilyanagar@connplex.com',
    'ahilyanagar@theconnplex.com',
    'ah01',
    '9511310115',
    '9822012345',
  ]);
  if (ahilyaLogins.has(loginInput)) {
    const hash = (process.env.AHILYA_PASSWORD_HASH || '').trim();
    if (hash && verifyPassword(password, hash)) {
      return { success: true, user: AHILYANAGAR_USER };
    }
    return { success: false };
  }

  const corpEmail = (process.env.CORPORATE_LOGIN_EMAIL || 'guptajahnvi47@gmail.com').trim().toLowerCase();
  const corpLogins = new Set([corpEmail, '9511310113', 'admin@connplex.com']);
  if (corpLogins.has(loginInput)) {
    const hash = (process.env.CORPORATE_PASSWORD_HASH || '').trim();
    if (hash && verifyPassword(password, hash)) {
      return { success: true, user: DEFAULT_CORPORATE_USER };
    }
    return { success: false };
  }

  return { success: false };
}
import {
  attachAuthCookie,
  buildAuthorizedCinemaIds,
  CONNCLOUD_CORS_HEADERS,
  isConnCloudJwtConfigured,
  normalizeRole,
  signConnCloudToken,
} from '@/lib/conncloudAuth';

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CONNCLOUD_CORS_HEADERS });
}

export async function POST(req: NextRequest) {
  try {
    if (!isConnCloudJwtConfigured()) {
      return NextResponse.json(
        { success: false, error: 'Authentication is not configured on the server.' },
        { status: 500, headers: CONNCLOUD_CORS_HEADERS }
      );
    }

    const body = await req.json();
    const loginInput = String(body.loginInput || body.username || body.email || '').trim().toLowerCase();
    const password = String(body.password || '').trim();

    if (!loginInput || !password) {
      return NextResponse.json(
        { success: false, error: 'Login ID and password are required.' },
        { status: 400, headers: CONNCLOUD_CORS_HEADERS }
      );
    }

    // 1. Check MongoDB FranchiseUser collection first
    try {
      await connectToDatabase();
      const dbUser = await FranchiseUser.findOne({
        $or: [{ username: loginInput }, { email: loginInput }],
        isActive: true,
      });

      if (dbUser && verifyPassword(password, dbUser.passwordHash)) {
        const franchise = await Franchise.findOne({ franchiseCode: dbUser.franchiseCode }).lean();
        dbUser.lastLoginAt = new Date();
        await dbUser.save();

        const displayRole =
          dbUser.role === 'CORPORATE_ADMIN' ? 'Franchise Partner & Super Admin' : 'Franchise Partner';
        const role = normalizeRole(dbUser.role);
        const { authorizedCinemaIds, isCorporate } = buildAuthorizedCinemaIds(
          role,
          dbUser.cinemaId,
          dbUser.franchiseCode
        );

        const token = signConnCloudToken({
          userId: dbUser.userId,
          name: dbUser.name,
          email: dbUser.email,
          role,
          displayRole,
          authorizedCinemaIds,
          isCorporate,
        });

        const res = NextResponse.json(
          {
            success: true,
            token,
            user: {
              id: dbUser.userId,
              name: dbUser.name,
              role: displayRole,
              rbacRole: role,
              initials: dbUser.name
                .split(' ')
                .map((w: string) => w[0])
                .join('')
                .slice(0, 2)
                .toUpperCase(),
              email: dbUser.email,
              contact: (franchise as any)?.contactPhone || '',
              cinemaId: dbUser.franchiseCode,
              franchiseCode: dbUser.franchiseCode,
              cinemaName: (franchise as any)?.name || dbUser.franchiseCode,
              locationKey: (franchise as any)?.locationKey || dbUser.franchiseCode.toLowerCase(),
              locationTitle: (franchise as any)?.name || dbUser.franchiseCode,
              permissions: dbUser.permissions,
              authorizedCinemaIds,
              isCorporate,
              token,
            },
          },
          { headers: CONNCLOUD_CORS_HEADERS }
        );
        return attachAuthCookie(res, token);
      }
    } catch (dbErr) {
      console.warn('[POST /api/franchisee/auth] DB lookup skipped:', dbErr);
    }

    // 2. Env-hash fallback only (no hardcoded passwords in source code)
    const fallback = verifyEnvHashFallback(loginInput, password);
    if (fallback.success && fallback.user) {
      const role = normalizeRole(fallback.user.role);
      const { authorizedCinemaIds, isCorporate } = buildAuthorizedCinemaIds(
        role,
        fallback.user.cinemaId,
        fallback.user.franchiseCode
      );

      const token = signConnCloudToken({
        userId: fallback.user.id,
        name: fallback.user.name,
        email: fallback.user.email,
        role,
        displayRole: fallback.user.role,
        authorizedCinemaIds,
        isCorporate,
      });

      const res = NextResponse.json(
        {
          success: true,
          token,
          user: {
            ...fallback.user,
            rbacRole: role,
            authorizedCinemaIds,
            isCorporate,
            token,
          },
        },
        { headers: CONNCLOUD_CORS_HEADERS }
      );
      return attachAuthCookie(res, token);
    }

    return NextResponse.json(
      { success: false, error: 'Invalid credentials.' },
      { status: 401, headers: CONNCLOUD_CORS_HEADERS }
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Authentication failed' },
      { status: 500, headers: CONNCLOUD_CORS_HEADERS }
    );
  }
}
