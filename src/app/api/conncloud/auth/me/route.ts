import { NextRequest, NextResponse } from 'next/server';
import {
  clearAuthCookie,
  CONNCLOUD_CORS_HEADERS,
  requireConnCloudAuth,
} from '@/lib/conncloudAuth';

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CONNCLOUD_CORS_HEADERS });
}

export async function GET(req: NextRequest) {
  const auth = requireConnCloudAuth(req);
  if (!auth.ok) return auth.response;

  return NextResponse.json(
    {
      success: true,
      user: auth.user,
    },
    { headers: CONNCLOUD_CORS_HEADERS }
  );
}

export async function DELETE() {
  const res = NextResponse.json(
    { success: true, message: 'Signed out successfully.' },
    { headers: CONNCLOUD_CORS_HEADERS }
  );
  return clearAuthCookie(res);
}
