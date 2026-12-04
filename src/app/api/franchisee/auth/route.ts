import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db';
import FranchiseUser from '@/models/FranchiseUser';
import Franchise from '@/models/Franchise';
import { verifyPassword } from '@/lib/passwordAuth';
import { verifyFranchiseeCredentials } from '@/lib/franchiseeAuth';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: corsHeaders });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const loginInput = String(body.loginInput || body.username || body.email || '').trim().toLowerCase();
    const password = String(body.password || '').trim();

    if (!loginInput || !password) {
      return NextResponse.json({ success: false, error: 'Login ID and password are required.' }, { status: 400, headers: corsHeaders });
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

        return NextResponse.json(
          {
            success: true,
            user: {
              id: dbUser.userId,
              name: dbUser.name,
              role: dbUser.role === 'CORPORATE_ADMIN' ? 'Franchise Partner & Super Admin' : 'Franchise Partner',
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
            },
          },
          { headers: corsHeaders }
        );
      }
    } catch (dbErr) {
      console.warn('[POST /api/franchisee/auth] DB lookup skipped:', dbErr);
    }

    // 2. Fallback to existing Ahilyanagar & corporate auth (preserves 100% backward compatibility)
    const fallback = verifyFranchiseeCredentials(loginInput, password);
    if (fallback.success && fallback.user) {
      return NextResponse.json({ success: true, user: fallback.user }, { headers: corsHeaders });
    }

    return NextResponse.json(
      { success: false, error: fallback.error || 'Invalid credentials.' },
      { status: 401, headers: corsHeaders }
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Authentication failed' },
      { status: 500, headers: corsHeaders }
    );
  }
}
