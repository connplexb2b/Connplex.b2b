import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db';
import StaffMember from '@/models/StaffMember';
import StaffAttendance from '@/models/StaffAttendance';
import StaffRoster from '@/models/StaffRoster';
import {
  buildCinemaMongoFilter,
  CONNCLOUD_CORS_HEADERS,
  requireConnCloudAuth,
  resolveAuthorizedCinemaScope,
  resolveDateRangeParams,
} from '@/lib/conncloudAuth';

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CONNCLOUD_CORS_HEADERS });
}

export async function GET(req: NextRequest) {
  const auth = requireConnCloudAuth(req, 'staff', 'read');
  if (!auth.ok) return auth.response;

  try {
    await connectToDatabase();
    const { searchParams } = new URL(req.url);
    const requestedCinema = searchParams.get('cinemaId') || searchParams.get('franchiseCode');
    const scope = await resolveAuthorizedCinemaScope(auth.user, requestedCinema);
    if (!scope.ok) return scope.response;

    const { fromDate, toDate } = resolveDateRangeParams(searchParams);
    const cinemaFilter = buildCinemaMongoFilter(scope);
    const dateFilter = searchParams.get('date') || new Date().toISOString().split('T')[0];

    const [employees, attendance, roster] = await Promise.all([
      StaffMember.find(cinemaFilter).sort({ designation: 1, name: 1 }).lean(),
      StaffAttendance.find({ ...cinemaFilter, date: { $gte: fromDate, $lte: toDate } })
        .sort({ date: -1, employeeName: 1 })
        .limit(200)
        .lean(),
      StaffRoster.find({ ...cinemaFilter, date: { $gte: fromDate, $lte: toDate } })
        .sort({ date: 1, shiftStart: 1 })
        .limit(200)
        .lean(),
    ]);

    const todayAttendance = (attendance as any[]).filter((a) => a.date === dateFilter);
    const presentCount = todayAttendance.filter((a) => a.status === 'Present' || a.status === 'Late').length;
    const onLeaveCount = (employees as any[]).filter((e) => e.status === 'On Leave').length;
    const activeCount = (employees as any[]).filter((e) => e.status === 'Active').length;

    return NextResponse.json(
      {
        success: true,
        cinema: { canonicalId: scope.canonicalCinemaId, name: scope.cinemaName },
        dateRange: { fromDate, toDate },
        summary: {
          totalStaff: employees.length,
          activeStaff: activeCount,
          presentToday: presentCount,
          onLeave: onLeaveCount,
          attendanceRatePercent:
            activeCount > 0 ? parseFloat(((presentCount / activeCount) * 100).toFixed(1)) : 0,
        },
        employees,
        attendance,
        roster,
      },
      { headers: CONNCLOUD_CORS_HEADERS }
    );
  } catch (error: any) {
    console.error('[GET /api/conncloud/staff] Error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to load staff data' },
      { status: 500, headers: CONNCLOUD_CORS_HEADERS }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = requireConnCloudAuth(req, 'staff', 'write');
  if (!auth.ok) return auth.response;

  try {
    await connectToDatabase();
    const body = await req.json();
    const scope = await resolveAuthorizedCinemaScope(auth.user, body.cinemaId);
    if (!scope.ok) return scope.response;
    if (scope.isAll) {
      return NextResponse.json(
        { success: false, error: 'Please specify a cinemaId for staff updates.' },
        { status: 400, headers: CONNCLOUD_CORS_HEADERS }
      );
    }

    const action = body.action || 'create_employee';

    if (action === 'mark_attendance') {
      const { employeeId, employeeName, date, inTime, outTime, overtimeHours = 0, status = 'Present' } = body;
      if (!employeeId) {
        return NextResponse.json(
          { success: false, error: 'employeeId is required.' },
          { status: 400, headers: CONNCLOUD_CORS_HEADERS }
        );
      }
      const emp = await StaffMember.findOne({ employeeId, cinemaId: scope.canonicalCinemaId }).lean();
      const attDate = date || new Date().toISOString().split('T')[0];

      const record = await StaffAttendance.findOneAndUpdate(
        { cinemaId: scope.canonicalCinemaId, employeeId, date: attDate },
        {
          $set: {
            employeeName: employeeName || (emp as any)?.name || employeeId,
            inTime: inTime || '',
            outTime: outTime || '',
            overtimeHours: Number(overtimeHours) || 0,
            status,
            source: 'Manual',
          },
        },
        { upsert: true, new: true }
      );

      return NextResponse.json(
        { success: true, attendance: record },
        { status: 201, headers: CONNCLOUD_CORS_HEADERS }
      );
    }

    if (action === 'assign_roster') {
      const { employeeId, employeeName, date, shiftLabel = 'Morning', shiftStart = '09:00', shiftEnd = '18:00', station = 'Box Office' } = body;
      if (!employeeId || !date) {
        return NextResponse.json(
          { success: false, error: 'employeeId and date are required.' },
          { status: 400, headers: CONNCLOUD_CORS_HEADERS }
        );
      }
      const emp = await StaffMember.findOne({ employeeId, cinemaId: scope.canonicalCinemaId }).lean();
      const roster = await StaffRoster.create({
        cinemaId: scope.canonicalCinemaId,
        rosterId: `RST-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 90 + 10)}`,
        employeeId,
        employeeName: employeeName || (emp as any)?.name || employeeId,
        date,
        shiftLabel,
        shiftStart,
        shiftEnd,
        station,
      });

      return NextResponse.json(
        { success: true, roster },
        { status: 201, headers: CONNCLOUD_CORS_HEADERS }
      );
    }

    // Default: create employee
    if (!body.name) {
      return NextResponse.json(
        { success: false, error: 'Employee name is required.' },
        { status: 400, headers: CONNCLOUD_CORS_HEADERS }
      );
    }
    const employeeId =
      body.employeeId || `EMP-${scope.canonicalCinemaId.replace(/[^A-Z0-9]/g, '').slice(0, 4)}-${Math.floor(Math.random() * 9000 + 1000)}`;

    const employee = await StaffMember.create({
      cinemaId: scope.canonicalCinemaId,
      employeeId,
      name: String(body.name).trim(),
      designation: body.designation || 'Other',
      phone: body.phone || '',
      email: body.email || '',
      shiftTiming: body.shiftTiming || '09:00 - 18:00',
      status: body.status || 'Active',
      joinedDate: body.joinedDate || new Date().toISOString().split('T')[0],
      certifications: Array.isArray(body.certifications) ? body.certifications : [],
    });

    return NextResponse.json(
      { success: true, employee },
      { status: 201, headers: CONNCLOUD_CORS_HEADERS }
    );
  } catch (error: any) {
    console.error('[POST /api/conncloud/staff] Error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to save staff record' },
      { status: 500, headers: CONNCLOUD_CORS_HEADERS }
    );
  }
}

export async function PUT(req: NextRequest) {
  const auth = requireConnCloudAuth(req, 'staff', 'write');
  if (!auth.ok) return auth.response;

  try {
    await connectToDatabase();
    const body = await req.json();
    const scope = await resolveAuthorizedCinemaScope(auth.user, body.cinemaId);
    if (!scope.ok) return scope.response;

    const { employeeId, status, designation, shiftTiming, phone, email } = body;
    if (!employeeId) {
      return NextResponse.json(
        { success: false, error: 'employeeId is required.' },
        { status: 400, headers: CONNCLOUD_CORS_HEADERS }
      );
    }

    const update: Record<string, any> = {};
    if (status) update.status = status;
    if (designation) update.designation = designation;
    if (shiftTiming) update.shiftTiming = shiftTiming;
    if (phone !== undefined) update.phone = phone;
    if (email !== undefined) update.email = email;

    const employee = await StaffMember.findOneAndUpdate(
      { employeeId, ...buildCinemaMongoFilter(scope) },
      { $set: update },
      { new: true }
    );
    if (!employee) {
      return NextResponse.json(
        { success: false, error: 'Employee not found.' },
        { status: 404, headers: CONNCLOUD_CORS_HEADERS }
      );
    }

    return NextResponse.json({ success: true, employee }, { headers: CONNCLOUD_CORS_HEADERS });
  } catch (error: any) {
    console.error('[PUT /api/conncloud/staff] Error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to update employee' },
      { status: 500, headers: CONNCLOUD_CORS_HEADERS }
    );
  }
}
