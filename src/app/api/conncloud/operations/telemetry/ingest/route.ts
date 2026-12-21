import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db';
import EquipmentTelemetry from '@/models/EquipmentTelemetry';
import ConnCloudNotification from '@/models/ConnCloudNotification';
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
    const telemetryKey = req.headers.get('x-telemetry-key');
    const configuredSecret = process.env.CONNCLOUD_WEBHOOK_SECRET;
    let authorizedViaKey = Boolean(configuredSecret && telemetryKey === configuredSecret);
    let canonicalCinemaFromAuth: string | null = null;

    const body = await req.json();

    if (!authorizedViaKey) {
      const auth = requireConnCloudAuth(req, 'operations', 'write');
      if (!auth.ok) return auth.response;
      const scope = await resolveAuthorizedCinemaScope(auth.user, body.cinemaId);
      if (!scope.ok) return scope.response;
      if (scope.isAll) {
        return NextResponse.json(
          { success: false, error: 'Please specify a cinemaId for telemetry ingest.' },
          { status: 400, headers: CONNCLOUD_CORS_HEADERS }
        );
      }
      canonicalCinemaFromAuth = scope.canonicalCinemaId;
    }

    await connectToDatabase();
    const cinemaId = canonicalCinemaFromAuth || String(body.cinemaId || '').trim();
    const screenNumber = Number(body.screenNumber);

    if (!cinemaId || !screenNumber) {
      return NextResponse.json(
        { success: false, error: 'cinemaId and screenNumber are required.' },
        { status: 400, headers: CONNCLOUD_CORS_HEADERS }
      );
    }

    const screen = await EquipmentTelemetry.findOneAndUpdate(
      { cinemaId, screenNumber },
      {
        $set: {
          screenName: body.screenName || `Screen ${screenNumber}`,
          ...(body.seatCapacity !== undefined ? { seatCapacity: Number(body.seatCapacity) } : {}),
          ...(body.projectorModel ? { projectorModel: body.projectorModel } : {}),
          ...(body.audioSystem ? { audioSystem: body.audioSystem } : {}),
          ...(body.status ? { status: body.status } : {}),
          ...(body.lampHours !== undefined ? { lampHours: Number(body.lampHours) } : {}),
          ...(body.lampTempC !== undefined ? { lampTempC: Number(body.lampTempC) } : {}),
          ...(body.hvacTempC !== undefined ? { hvacTempC: Number(body.hvacTempC) } : {}),
          ...(body.hvacSetpointC !== undefined ? { hvacSetpointC: Number(body.hvacSetpointC) } : {}),
          ...(body.upsLoadPercent !== undefined ? { upsLoadPercent: Number(body.upsLoadPercent) } : {}),
          ...(body.upsBatteryMinutes !== undefined ? { upsBatteryMinutes: Number(body.upsBatteryMinutes) } : {}),
          ...(body.firePanelStatus ? { firePanelStatus: body.firePanelStatus } : {}),
          lastHeartbeatAt: new Date(),
        },
      },
      { upsert: true, new: true }
    );

    // Automated threshold alerting
    const alertsTriggered: string[] = [];
    if (screen.status === 'Offline') {
      await ConnCloudNotification.create({
        cinemaId,
        notificationId: `notif_offline_${screenNumber}_${Date.now()}`,
        type: 'Critical',
        category: 'Screen Offline',
        message: `${screen.screenName} reported OFFLINE by TMS telemetry.`,
        severity: 1,
        actionRoute: '/conncloud/operations/screens',
      });
      alertsTriggered.push('Screen Offline');
    }
    if (screen.lampTempC > 40) {
      await ConnCloudNotification.create({
        cinemaId,
        notificationId: `notif_temp_${screenNumber}_${Date.now()}`,
        type: 'Critical',
        category: 'Projector Failure',
        message: `${screen.screenName} projector temperature reached ${screen.lampTempC}°C (threshold 40°C).`,
        severity: 1,
        actionRoute: '/conncloud/operations/projector',
      });
      alertsTriggered.push('High Lamp Temp');
    }
    if (screen.firePanelStatus === 'Alert') {
      await ConnCloudNotification.create({
        cinemaId,
        notificationId: `notif_fire_${screenNumber}_${Date.now()}`,
        type: 'Critical',
        category: 'Fire System Alert',
        message: `CRITICAL: Fire panel ALERT reported at ${screen.screenName}. Immediate check required.`,
        severity: 1,
        actionRoute: '/conncloud/operations/fire',
      });
      alertsTriggered.push('Fire Panel Alert');
    }

    return NextResponse.json(
      { success: true, screen, alertsTriggered },
      { headers: CONNCLOUD_CORS_HEADERS }
    );
  } catch (error: any) {
    console.error('[POST /api/conncloud/operations/telemetry/ingest] Error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Telemetry ingest failed' },
      { status: 500, headers: CONNCLOUD_CORS_HEADERS }
    );
  }
}
