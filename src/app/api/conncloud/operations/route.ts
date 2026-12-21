import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db';
import EquipmentTelemetry from '@/models/EquipmentTelemetry';
import MaintenanceTicket from '@/models/MaintenanceTicket';
import ConnCloudNotification from '@/models/ConnCloudNotification';
import {
  buildCinemaMongoFilter,
  CONNCLOUD_CORS_HEADERS,
  requireConnCloudAuth,
  resolveAuthorizedCinemaScope,
} from '@/lib/conncloudAuth';

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CONNCLOUD_CORS_HEADERS });
}

export async function GET(req: NextRequest) {
  const auth = requireConnCloudAuth(req, 'operations', 'read');
  if (!auth.ok) return auth.response;

  try {
    await connectToDatabase();
    const { searchParams } = new URL(req.url);
    const requestedCinema = searchParams.get('cinemaId') || searchParams.get('franchiseCode');
    const scope = await resolveAuthorizedCinemaScope(auth.user, requestedCinema);
    if (!scope.ok) return scope.response;

    const cinemaFilter = buildCinemaMongoFilter(scope);
    const statusFilter = searchParams.get('status');
    const ticketQuery: Record<string, any> = { ...cinemaFilter };
    if (statusFilter && statusFilter !== 'all') ticketQuery.status = statusFilter;

    const [screens, maintenanceTickets] = await Promise.all([
      EquipmentTelemetry.find(cinemaFilter).sort({ screenNumber: 1 }).lean(),
      MaintenanceTicket.find(ticketQuery).sort({ createdAt: -1 }).limit(100).lean(),
    ]);

    const liveScreens = (screens as any[]).filter((s) => s.status === 'Screening Live').length;
    const offlineScreens = (screens as any[]).filter((s) => s.status === 'Offline').length;
    const maintenanceScreens = (screens as any[]).filter((s) => s.status === 'Maintenance Required').length;
    const openTickets = (maintenanceTickets as any[]).filter((t) => t.status !== 'Closed' && t.status !== 'Repaired').length;
    const criticalTickets = (maintenanceTickets as any[]).filter(
      (t) => t.priority === 'Critical' && t.status !== 'Closed'
    ).length;
    const avgTemp =
      screens.length > 0
        ? parseFloat(
            ((screens as any[]).reduce((s, scr) => s + (Number(scr.hvacTempC) || 22), 0) / screens.length).toFixed(1)
          )
        : null;

    return NextResponse.json(
      {
        success: true,
        cinema: { canonicalId: scope.canonicalCinemaId, name: scope.cinemaName },
        summary: {
          totalScreens: screens.length,
          liveScreens,
          offlineScreens,
          maintenanceScreens,
          openTickets,
          criticalTickets,
          avgHvacTempC: avgTemp,
        },
        screens,
        maintenanceTickets,
      },
      { headers: CONNCLOUD_CORS_HEADERS }
    );
  } catch (error: any) {
    console.error('[GET /api/conncloud/operations] Error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to load operations data' },
      { status: 500, headers: CONNCLOUD_CORS_HEADERS }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = requireConnCloudAuth(req, 'operations', 'write');
  if (!auth.ok) return auth.response;

  try {
    await connectToDatabase();
    const body = await req.json();
    const scope = await resolveAuthorizedCinemaScope(auth.user, body.cinemaId);
    if (!scope.ok) return scope.response;
    if (scope.isAll) {
      return NextResponse.json(
        { success: false, error: 'Please specify a cinemaId.' },
        { status: 400, headers: CONNCLOUD_CORS_HEADERS }
      );
    }

    if (body.action === 'upsert_screen') {
      const screenNumber = Number(body.screenNumber);
      if (!screenNumber) {
        return NextResponse.json(
          { success: false, error: 'screenNumber is required.' },
          { status: 400, headers: CONNCLOUD_CORS_HEADERS }
        );
      }

      const screen = await EquipmentTelemetry.findOneAndUpdate(
        { cinemaId: scope.canonicalCinemaId, screenNumber },
        {
          $set: {
            screenName: body.screenName || `Screen ${screenNumber}`,
            seatCapacity: Number(body.seatCapacity) || 40,
            projectorModel: body.projectorModel || 'Christie 4K Laser',
            audioSystem: body.audioSystem || 'Dolby Atmos',
            status: body.status || 'Idle',
            lampHours: Number(body.lampHours) || 0,
            lampTempC: Number(body.lampTempC) || 32,
            hvacTempC: Number(body.hvacTempC) || 22,
            hvacSetpointC: Number(body.hvacSetpointC) || 22,
            upsLoadPercent: Number(body.upsLoadPercent) || 45,
            upsBatteryMinutes: Number(body.upsBatteryMinutes) || 60,
            firePanelStatus: body.firePanelStatus || 'Normal',
            lastHeartbeatAt: new Date(),
          },
        },
        { upsert: true, new: true }
      );

      return NextResponse.json(
        { success: true, screen },
        { status: 201, headers: CONNCLOUD_CORS_HEADERS }
      );
    }

    // Default: create maintenance work order
    if (!body.title) {
      return NextResponse.json(
        { success: false, error: 'Maintenance ticket title is required.' },
        { status: 400, headers: CONNCLOUD_CORS_HEADERS }
      );
    }

    const ticketId = `MNT-${Date.now().toString(36).toUpperCase()}`;
    const ticket = await MaintenanceTicket.create({
      cinemaId: scope.canonicalCinemaId,
      ticketId,
      equipmentId: body.equipmentId || 'GEN-01',
      equipmentType: body.equipmentType || 'Other',
      title: String(body.title).trim(),
      description: body.description || '',
      priority: body.priority || 'Medium',
      vendorAssigned: body.vendorAssigned || '',
      slaDueDate: body.slaDueDate || '',
      status: 'Open',
      reportedBy: auth.user.name,
    });

    if (ticket.priority === 'Critical' || ticket.priority === 'High') {
      await ConnCloudNotification.create({
        cinemaId: scope.canonicalCinemaId,
        notificationId: `notif_mnt_${Date.now()}`,
        type: ticket.priority === 'Critical' ? 'Critical' : 'Warning',
        category: 'Maintenance SLA',
        message: `${ticket.equipmentType} (${ticket.equipmentId}): ${ticket.title}`,
        severity: ticket.priority === 'Critical' ? 1 : 2,
        actionRoute: '/conncloud/operations/maintenance',
      });
    }

    return NextResponse.json(
      { success: true, ticket },
      { status: 201, headers: CONNCLOUD_CORS_HEADERS }
    );
  } catch (error: any) {
    console.error('[POST /api/conncloud/operations] Error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to save operations record' },
      { status: 500, headers: CONNCLOUD_CORS_HEADERS }
    );
  }
}

export async function PUT(req: NextRequest) {
  const auth = requireConnCloudAuth(req, 'operations', 'write');
  if (!auth.ok) return auth.response;

  try {
    await connectToDatabase();
    const body = await req.json();
    const scope = await resolveAuthorizedCinemaScope(auth.user, body.cinemaId);
    if (!scope.ok) return scope.response;

    const { ticketId, status, priority, vendorAssigned } = body;
    if (!ticketId) {
      return NextResponse.json(
        { success: false, error: 'ticketId is required.' },
        { status: 400, headers: CONNCLOUD_CORS_HEADERS }
      );
    }

    const update: Record<string, any> = {};
    if (status) update.status = status;
    if (priority) update.priority = priority;
    if (vendorAssigned !== undefined) update.vendorAssigned = vendorAssigned;

    const ticket = await MaintenanceTicket.findOneAndUpdate(
      { ticketId, ...buildCinemaMongoFilter(scope) },
      { $set: update },
      { new: true }
    );
    if (!ticket) {
      return NextResponse.json(
        { success: false, error: 'Maintenance ticket not found.' },
        { status: 404, headers: CONNCLOUD_CORS_HEADERS }
      );
    }

    return NextResponse.json({ success: true, ticket }, { headers: CONNCLOUD_CORS_HEADERS });
  } catch (error: any) {
    console.error('[PUT /api/conncloud/operations] Error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to update maintenance ticket' },
      { status: 500, headers: CONNCLOUD_CORS_HEADERS }
    );
  }
}
