import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db';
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
  const auth = requireConnCloudAuth(req, 'notifications', 'read');
  if (!auth.ok) return auth.response;

  try {
    await connectToDatabase();
    const { searchParams } = new URL(req.url);
    const requestedCinema = searchParams.get('cinemaId') || searchParams.get('franchiseCode');
    const scope = await resolveAuthorizedCinemaScope(auth.user, requestedCinema);
    if (!scope.ok) return scope.response;

    const severityType = searchParams.get('type');
    const unreadOnly = searchParams.get('unreadOnly') === 'true';

    const query: Record<string, any> = buildCinemaMongoFilter(scope);
    if (severityType && severityType !== 'All' && severityType !== 'all') query.type = severityType;
    if (unreadOnly) query.read = false;

    const [notifications, unreadCount] = await Promise.all([
      ConnCloudNotification.find(query).sort({ read: 1, severity: 1, createdAt: -1 }).limit(100).lean(),
      ConnCloudNotification.countDocuments({ ...buildCinemaMongoFilter(scope), read: false }),
    ]);

    return NextResponse.json(
      {
        success: true,
        cinema: { canonicalId: scope.canonicalCinemaId, name: scope.cinemaName },
        unreadCount,
        notifications,
      },
      { headers: CONNCLOUD_CORS_HEADERS }
    );
  } catch (error: any) {
    console.error('[GET /api/conncloud/notifications] Error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to load notifications' },
      { status: 500, headers: CONNCLOUD_CORS_HEADERS }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = requireConnCloudAuth(req, 'notifications', 'write');
  if (!auth.ok) return auth.response;

  try {
    await connectToDatabase();
    const body = await req.json();
    const scope = await resolveAuthorizedCinemaScope(auth.user, body.cinemaId);
    if (!scope.ok) return scope.response;

    const type = body.type || 'Info';
    const severityMap: Record<string, number> = { Critical: 1, Warning: 2, Info: 3, Success: 4 };

    const notification = await ConnCloudNotification.create({
      cinemaId: scope.isAll ? 'CORPORATE' : scope.canonicalCinemaId,
      notificationId: `notif_${Date.now().toString(36)}_${Math.floor(Math.random() * 900 + 100)}`,
      type,
      category: body.category || 'System Alert',
      message: String(body.message || '').trim(),
      severity: severityMap[type] || 3,
      actionRoute: body.actionRoute || '/conncloud/dashboard',
    });

    return NextResponse.json(
      { success: true, notification },
      { status: 201, headers: CONNCLOUD_CORS_HEADERS }
    );
  } catch (error: any) {
    console.error('[POST /api/conncloud/notifications] Error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to create notification' },
      { status: 500, headers: CONNCLOUD_CORS_HEADERS }
    );
  }
}

export async function PUT(req: NextRequest) {
  const auth = requireConnCloudAuth(req, 'notifications', 'write');
  if (!auth.ok) return auth.response;

  try {
    await connectToDatabase();
    const body = await req.json();
    const scope = await resolveAuthorizedCinemaScope(auth.user, body.cinemaId);
    if (!scope.ok) return scope.response;

    const cinemaFilter = buildCinemaMongoFilter(scope);

    if (body.markAllRead) {
      const result = await ConnCloudNotification.updateMany(
        { ...cinemaFilter, read: false },
        {
          $set: {
            read: true,
            acknowledgedBy: auth.user.name,
            acknowledgedAt: new Date(),
          },
        }
      );
      return NextResponse.json(
        { success: true, modifiedCount: result.modifiedCount },
        { headers: CONNCLOUD_CORS_HEADERS }
      );
    }

    if (!body.notificationId) {
      return NextResponse.json(
        { success: false, error: 'notificationId or markAllRead is required.' },
        { status: 400, headers: CONNCLOUD_CORS_HEADERS }
      );
    }

    const updated = await ConnCloudNotification.findOneAndUpdate(
      { notificationId: body.notificationId, ...cinemaFilter },
      {
        $set: {
          read: true,
          acknowledgedBy: auth.user.name,
          acknowledgedAt: new Date(),
        },
      },
      { new: true }
    );

    if (!updated) {
      return NextResponse.json(
        { success: false, error: 'Notification not found.' },
        { status: 404, headers: CONNCLOUD_CORS_HEADERS }
      );
    }

    return NextResponse.json(
      { success: true, notification: updated },
      { headers: CONNCLOUD_CORS_HEADERS }
    );
  } catch (error: any) {
    console.error('[PUT /api/conncloud/notifications] Error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to update notification' },
      { status: 500, headers: CONNCLOUD_CORS_HEADERS }
    );
  }
}
