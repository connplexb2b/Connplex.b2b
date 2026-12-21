import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db';
import StaffAttendance from '@/models/StaffAttendance';
import StaffMember from '@/models/StaffMember';
import {
  CONNCLOUD_CORS_HEADERS,
  requireConnCloudAuth,
  resolveAuthorizedCinemaScope,
} from '@/lib/conncloudAuth';

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CONNCLOUD_CORS_HEADERS });
}

export async function POST(req: NextRequest) {
  try {
    const webhookKey = req.headers.get('x-telemetry-key');
    const configuredSecret = process.env.CONNCLOUD_WEBHOOK_SECRET;
    const authorizedViaKey = Boolean(configuredSecret && webhookKey === configuredSecret);
    const body = await req.json();

    let cinemaId = String(body.cinemaId || '').trim();
    if (!authorizedViaKey) {
      const auth = requireConnCloudAuth(req, 'staff', 'write');
      if (!auth.ok) return auth.response;
      const scope = await resolveAuthorizedCinemaScope(auth.user, cinemaId);
      if (!scope.ok) return scope.response;
      if (scope.isAll) {
        return NextResponse.json(
          { success: false, error: 'Please specify a cinemaId for attendance sync.' },
          { status: 400, headers: CONNCLOUD_CORS_HEADERS }
        );
      }
      cinemaId = scope.canonicalCinemaId;
    }

    if (!cinemaId) {
      return NextResponse.json(
        { success: false, error: 'cinemaId is required.' },
        { status: 400, headers: CONNCLOUD_CORS_HEADERS }
      );
    }

    await connectToDatabase();
    const punches = Array.isArray(body.punches) ? body.punches : [body];
    let processed = 0;

    for (const p of punches) {
      if (!p.employeeId) continue;
      const date = p.date || new Date().toISOString().split('T')[0];
      const emp = await StaffMember.findOne({ cinemaId, employeeId: p.employeeId }).lean();
      await StaffAttendance.findOneAndUpdate(
        { cinemaId, employeeId: p.employeeId, date },
        {
          $set: {
            employeeName: p.employeeName || (emp as any)?.name || p.employeeId,
            ...(p.inTime ? { inTime: p.inTime } : {}),
            ...(p.outTime ? { outTime: p.outTime } : {}),
            ...(p.overtimeHours !== undefined ? { overtimeHours: Number(p.overtimeHours) } : {}),
            status: p.status || 'Present',
            source: p.source === 'Vista POS' ? 'Vista POS' : 'Biometric',
          },
        },
        { upsert: true, new: true }
      );
      processed += 1;
    }

    return NextResponse.json(
      { success: true, processed },
      { headers: CONNCLOUD_CORS_HEADERS }
    );
  } catch (error: any) {
    console.error('[POST /api/conncloud/staff/attendance/webhook] Error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Attendance webhook failed' },
      { status: 500, headers: CONNCLOUD_CORS_HEADERS }
    );
  }
}
