import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db';
import SupportTicket from '@/models/SupportTicket';
import ConnCloudNotification from '@/models/ConnCloudNotification';
import {
  buildCinemaMongoFilter,
  CONNCLOUD_CORS_HEADERS,
  requireConnCloudAuth,
  resolveAuthorizedCinemaScope,
} from '@/lib/conncloudAuth';

const EMERGENCY_CONTACTS = [
  { role: '24×7 POS & Server Down Hotline', name: 'Connplex NOC Desk', phone: '+91 79-4800-9911', sla: '15 min' },
  { role: 'Projection & Audio Emergency', name: 'Technical Field Ops', phone: '+91 95113-10199', sla: '30 min' },
  { role: 'Fire & Life Safety Escalation', name: 'Safety Compliance Lead', phone: '101 / +91 95113-10100', sla: 'Immediate' },
  { role: 'Franchise Partner Desk', name: 'Corporate Relations', phone: '+91 95113-10113', sla: '2 hrs' },
];

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CONNCLOUD_CORS_HEADERS });
}

export async function GET(req: NextRequest) {
  const auth = requireConnCloudAuth(req, 'support', 'read');
  if (!auth.ok) return auth.response;

  try {
    await connectToDatabase();
    const { searchParams } = new URL(req.url);
    const requestedCinema = searchParams.get('cinemaId') || searchParams.get('franchiseCode');
    const scope = await resolveAuthorizedCinemaScope(auth.user, requestedCinema);
    if (!scope.ok) return scope.response;

    const status = searchParams.get('status');
    const query: Record<string, any> = buildCinemaMongoFilter(scope);
    if (status && status !== 'all') query.status = status;

    const tickets = await SupportTicket.find(query).sort({ createdAt: -1 }).limit(100).lean();

    const now = Date.now();
    const enriched = (tickets as any[]).map((t) => ({
      ...t,
      elapsedHours: parseFloat(((now - new Date(t.createdAt).getTime()) / (1000 * 60 * 60)).toFixed(1)),
      date: new Date(t.createdAt).toISOString().split('T')[0],
    }));

    return NextResponse.json(
      {
        success: true,
        cinema: { canonicalId: scope.canonicalCinemaId, name: scope.cinemaName },
        summary: {
          total: enriched.length,
          open: enriched.filter((t) => !['Resolved', 'Closed'].includes(t.status)).length,
          resolved: enriched.filter((t) => t.status === 'Resolved' || t.status === 'Closed').length,
          critical: enriched.filter((t) => t.priority === 'Critical' && !['Resolved', 'Closed'].includes(t.status)).length,
        },
        tickets: enriched,
        emergencyContacts: EMERGENCY_CONTACTS,
      },
      { headers: CONNCLOUD_CORS_HEADERS }
    );
  } catch (error: any) {
    console.error('[GET /api/conncloud/support] Error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to load support tickets' },
      { status: 500, headers: CONNCLOUD_CORS_HEADERS }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = requireConnCloudAuth(req, 'support', 'write');
  if (!auth.ok) return auth.response;

  try {
    await connectToDatabase();
    const body = await req.json();

    if (body.action === 'add_comment') {
      const { ticketId, text } = body;
      if (!ticketId || !String(text || '').trim()) {
        return NextResponse.json(
          { success: false, error: 'ticketId and comment text are required.' },
          { status: 400, headers: CONNCLOUD_CORS_HEADERS }
        );
      }
      const scope = await resolveAuthorizedCinemaScope(auth.user, body.cinemaId);
      if (!scope.ok) return scope.response;

      const ticket = await SupportTicket.findOne({ ticketId, ...buildCinemaMongoFilter(scope) });
      if (!ticket) {
        return NextResponse.json(
          { success: false, error: 'Support ticket not found.' },
          { status: 404, headers: CONNCLOUD_CORS_HEADERS }
        );
      }

      ticket.comments.push({
        author: auth.user.name,
        role: auth.user.displayRole,
        time: new Date().toLocaleString('en-IN', { hour12: true }),
        text: String(text).trim(),
      });
      await ticket.save();

      return NextResponse.json({ success: true, ticket }, { headers: CONNCLOUD_CORS_HEADERS });
    }

    const scope = await resolveAuthorizedCinemaScope(auth.user, body.cinemaId);
    if (!scope.ok) return scope.response;
    const targetCinemaId = scope.isAll ? 'CORPORATE' : scope.canonicalCinemaId;

    if (!String(body.subject || '').trim()) {
      return NextResponse.json(
        { success: false, error: 'Ticket subject is required.' },
        { status: 400, headers: CONNCLOUD_CORS_HEADERS }
      );
    }

    const priority = body.priority || 'Medium';
    const slaMap: Record<string, number> = { Critical: 2, High: 8, Medium: 24, Low: 48 };
    const ticketId = `SUP-${Date.now().toString(36).toUpperCase()}`;

    const ticket = await SupportTicket.create({
      cinemaId: targetCinemaId,
      ticketId,
      subject: String(body.subject).trim(),
      category: body.category || 'General',
      priority,
      status: 'New',
      assignee: body.assignee || 'Connplex Support Desk',
      slaHours: slaMap[priority] || 24,
      description: body.description || '',
      createdBy: auth.user.name,
      comments: [],
    });

    if (priority === 'Critical' || priority === 'High') {
      await ConnCloudNotification.create({
        cinemaId: targetCinemaId,
        notificationId: `notif_sup_${Date.now()}`,
        type: priority === 'Critical' ? 'Critical' : 'Warning',
        category: 'Support Ticket',
        message: `New ${priority} ticket ${ticketId}: ${ticket.subject}`,
        severity: priority === 'Critical' ? 1 : 2,
        actionRoute: '/conncloud/support',
      });
    }

    return NextResponse.json(
      { success: true, ticket },
      { status: 201, headers: CONNCLOUD_CORS_HEADERS }
    );
  } catch (error: any) {
    console.error('[POST /api/conncloud/support] Error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to create support ticket' },
      { status: 500, headers: CONNCLOUD_CORS_HEADERS }
    );
  }
}

export async function PUT(req: NextRequest) {
  const auth = requireConnCloudAuth(req, 'support', 'write');
  if (!auth.ok) return auth.response;

  try {
    await connectToDatabase();
    const body = await req.json();
    const scope = await resolveAuthorizedCinemaScope(auth.user, body.cinemaId);
    if (!scope.ok) return scope.response;

    const { ticketId, status, priority, assignee } = body;
    if (!ticketId) {
      return NextResponse.json(
        { success: false, error: 'ticketId is required.' },
        { status: 400, headers: CONNCLOUD_CORS_HEADERS }
      );
    }

    const update: Record<string, any> = {};
    if (status) update.status = status;
    if (priority) update.priority = priority;
    if (assignee) update.assignee = assignee;

    const ticket = await SupportTicket.findOneAndUpdate(
      { ticketId, ...buildCinemaMongoFilter(scope) },
      { $set: update },
      { new: true }
    );
    if (!ticket) {
      return NextResponse.json(
        { success: false, error: 'Support ticket not found.' },
        { status: 404, headers: CONNCLOUD_CORS_HEADERS }
      );
    }

    return NextResponse.json({ success: true, ticket }, { headers: CONNCLOUD_CORS_HEADERS });
  } catch (error: any) {
    console.error('[PUT /api/conncloud/support] Error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to update support ticket' },
      { status: 500, headers: CONNCLOUD_CORS_HEADERS }
    );
  }
}
