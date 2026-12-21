import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db';
import FranchiseOffer from '@/models/FranchiseOffer';
import { resolveFranchiseContext } from '@/lib/franchiseResolver';
import { maybeRequireConnCloudAuth } from '@/lib/conncloudAuth';

export async function GET(req: NextRequest) {
  try {
    await connectToDatabase();
    const { searchParams } = new URL(req.url);
    const cinemaId = searchParams.get('cinemaId') || searchParams.get('franchiseCode') || 'all';

    const authCheck = await maybeRequireConnCloudAuth(req, 'marketing', 'read', cinemaId);
    if (!authCheck.ok) return authCheck.response;

    let query: Record<string, any> = {};
    if (authCheck.enforced && !authCheck.scope.isAll) {
      query = { cinemaId: { $in: [...authCheck.scope.cinemaAliases, 'all'] } };
    } else if (cinemaId !== 'all') {
      const franchise = await resolveFranchiseContext(cinemaId);
      const ids = franchise.isAhilyanagar
        ? ['c5', 'FR-CL16', 'CN01', 'ahilyanagar', 'all']
        : [franchise.franchiseCode, franchise.vistaCinemaId, franchise.locationKey, cinemaId, 'all'];
      query = { cinemaId: { $in: Array.from(new Set(ids)) } };
    }

    const offers = await FranchiseOffer.find(query).sort({ createdAt: -1 }).lean();
    return NextResponse.json({ success: true, offers });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to fetch offers' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    await connectToDatabase();
    const body = await req.json();
    const cinemaId = body.cinemaId || 'FR-CL16';
    const authCheck = await maybeRequireConnCloudAuth(req, 'marketing', 'write', cinemaId);
    if (!authCheck.ok) return authCheck.response;
    const franchise = cinemaId === 'all' ? null : await resolveFranchiseContext(cinemaId);
    const resolvedCinemaId =
      authCheck.enforced && !authCheck.scope.isAll
        ? authCheck.scope.canonicalCinemaId
        : cinemaId === 'all'
        ? 'all'
        : franchise?.franchiseCode || cinemaId;

    const offer = await FranchiseOffer.create({
      offerId: `OFF-${Date.now().toString(36).toUpperCase()}`,
      cinemaId: resolvedCinemaId,
      code: String(body.code || '').toUpperCase().trim(),
      title: String(body.title || '').trim(),
      description: String(body.description || 'Special cinema promotion.').trim(),
      discountType: body.discountType || 'Percentage',
      discountValue: Number(body.discountValue) || 0,
      minTicketsRequired: Number(body.minTicketsRequired) || 1,
      maxDiscountAmount: Number(body.maxDiscountAmount) || 0,
      applicableDays: body.applicableDays || 'All Days',
      validFrom: body.validFrom || new Date().toISOString().split('T')[0],
      validUntil: body.validUntil || '',
      usageLimit: Number(body.usageLimit) || 1000,
      status: 'Active',
    });

    return NextResponse.json({ success: true, offer });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to create offer' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await connectToDatabase();
    const body = await req.json();
    const { offerId, status } = body;
    if (!offerId) {
      return NextResponse.json({ success: false, error: 'offerId is required' }, { status: 400 });
    }

    const existing = await FranchiseOffer.findOne({ offerId });
    if (!existing) {
      return NextResponse.json({ success: false, error: 'Offer not found' }, { status: 404 });
    }
    const authCheck = await maybeRequireConnCloudAuth(req, 'marketing', 'write', existing.cinemaId);
    if (!authCheck.ok) return authCheck.response;

    existing.status = status || (existing.status === 'Active' ? 'Paused' : 'Active');
    await existing.save();

    return NextResponse.json({ success: true, offer: existing });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to update offer' },
      { status: 500 }
    );
  }
}
