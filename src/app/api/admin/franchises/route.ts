import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db';
import Franchise from '@/models/Franchise';
import FranchiseUser from '@/models/FranchiseUser';
import { hashPassword } from '@/lib/passwordAuth';
import { AHILYANAGAR_DC_ENGINE_CONFIG } from '@/lib/vistaDCEngine';
import { lookupVistaCinema } from '@/lib/vistaCentralAsmx';

function slugifyKey(input: string): string {
  return input
    .toLowerCase()
    .replace(/connplex/gi, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'franchise';
}

function generateFranchiseCode(name: string, key: string): string {
  const cleanName = name.replace(/connplex/gi, '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const prefix = (cleanName.slice(0, 4) || 'FRAN').padEnd(4, 'X');
  const keyTail = key.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(-4) || String(Date.now()).slice(-4);
  return `FR-${prefix}${keyTail}`;
}

export async function GET() {
  try {
    await connectToDatabase();

    // Ensure Ahilyanagar master template exists in DB
    const existingAhilya = await Franchise.findOne({ franchiseCode: 'FR-CL16' }).lean();
    if (!existingAhilya) {
      await Franchise.create({
        franchiseCode: 'FR-CL16',
        name: 'Connplex Luxuriance Ahilyanagar',
        city: 'Ahilyanagar',
        state: 'Maharashtra',
        vistaCinemaId: 'CN01',
        vistaCinemaName: 'Ahilyanagar',
        locationKey: 'ahilyanagar',
        provisionKey: '192.168.110.2',
        screenCount: 2,
        totalSeatCapacity: 80,
        status: 'ACTIVE',
        ownerName: 'Vikram Shinde',
        contactEmail: 'ahilyanagar@theconnplex.com',
        contactPhone: '+91 9511310115',
        vistaConfig: {
          integrationType: 'DC_ENGINE_SOAP',
          dcEngineUrl: AHILYANAGAR_DC_ENGINE_CONFIG.dcEngineUrl,
          endpointServerId: AHILYANAGAR_DC_ENGINE_CONFIG.endpointServerId,
          asmxBaseUrl: 'http://14.194.50.141',
          workstationPrefixes: ['CPKHC', 'CPKHFC'],
          glassItemIds: ['1'],
        },
        dashboardConfig: {
          enabledModules: ['overview', 'movies', 'finance', 'offers'],
          royaltyPercent: 5.0,
          currency: 'INR',
        },
      });
    }

    const franchises = await Franchise.find({}).sort({ createdAt: -1 }).lean();
    const users = await FranchiseUser.find({}, { passwordHash: 0 }).lean();

    const userByFranchise = new Map<string, any>();
    for (const u of users) {
      if (!userByFranchise.has(u.franchiseCode)) {
        userByFranchise.set(u.franchiseCode, u);
      }
    }

    const enriched = franchises.map((f: any) => ({
      ...f,
      ownerAccount: userByFranchise.get(f.franchiseCode) || null,
      dashboardUrl: `/conncloud/dashboard?cinema=${encodeURIComponent(f.franchiseCode)}`,
      ahilyanagarStyleUrl: `/conncloud/ahilyanagar?cinema=${encodeURIComponent(f.franchiseCode)}`,
    }));

    return NextResponse.json({
      success: true,
      count: enriched.length,
      franchises: enriched,
    });
  } catch (error: any) {
    console.error('[GET /api/admin/franchises] Error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to list franchises' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    await connectToDatabase();
    const body = await req.json();

    const name = String(body.name || body.franchiseName || '').trim();
    const key = String(body.key || body.franchiseKey || body.endpointServerId || body.vistaKey || '').trim();

    if (!name || !key) {
      return NextResponse.json(
        { success: false, error: 'Both Franchise Name and Franchise Key are required.' },
        { status: 400 }
      );
    }

    const locationKey = slugifyKey(name);
    let franchiseCode = String(body.franchiseCode || generateFranchiseCode(name, key)).toUpperCase().trim();

    // Ensure unique franchiseCode if collision
    const duplicate = await Franchise.findOne({ franchiseCode }).lean();
    if (duplicate) {
      franchiseCode = `${franchiseCode}-${String(Date.now()).slice(-3)}`;
    }

    // Parse city/state from name if not explicitly provided (e.g., "Connplex Ahmedabad - Prahladnagar")
    const parts = name.replace(/connplex/gi, '').split(/[-–,]/).map((s) => s.trim()).filter(Boolean);
    const city = String(body.city || parts[0] || 'India').trim();
    const state = String(body.state || 'India').trim();

    const dcEngineUrl = String(body.dcEngineUrl || AHILYANAGAR_DC_ENGINE_CONFIG.dcEngineUrl).trim();
    const asmxBaseUrl = String(body.asmxBaseUrl || 'http://14.194.50.141').trim();
    const vistaMatch = await lookupVistaCinema(key, asmxBaseUrl);
    const isAhilyanagarKey = key === '192.168.110.2' || key.toUpperCase() === 'CN01' || key === '7329';
    const integrationType = isAhilyanagarKey ? 'DC_ENGINE_SOAP' : 'ASMX_JSON';
    const endpointServerId = String(body.endpointServerId || key).trim();
    const vistaCinemaId = String(body.vistaCinemaId || vistaMatch?.Cinema_strID || key).trim();
    const licenseCode = String(body.licenseCode || vistaMatch?.License_strCode || key).trim();
    const workstationPrefixes = Array.isArray(body.workstationPrefixes)
      ? body.workstationPrefixes
      : typeof body.workstationPrefixes === 'string' && body.workstationPrefixes.trim()
      ? body.workstationPrefixes.split(',').map((s: string) => s.trim()).filter(Boolean)
      : ['CPKHC', 'CPKHFC'];

    const ownerName = String(body.ownerName || `${name} Partner`).trim();
    const ownerEmail = String(body.ownerEmail || body.contactEmail || `${locationKey}@theconnplex.com`).trim().toLowerCase();
    const ownerPhone = String(body.ownerPhone || body.contactPhone || '').trim();
    const ownerUsername = String(body.username || locationKey).trim().toLowerCase();
    const rawPassword = String(body.password || `${locationKey}@2026`).trim();

    const franchise = await Franchise.create({
      franchiseCode,
      name,
      city,
      state,
      vistaCinemaId,
      vistaCinemaName: name,
      locationKey,
      provisionKey: key,
      screenCount: Number(body.screenCount) || 2,
      totalSeatCapacity: Number(body.totalSeatCapacity) || 120,
      status: 'ACTIVE',
      ownerName,
      contactEmail: ownerEmail,
      contactPhone: ownerPhone,
      vistaConfig: {
        integrationType,
        dcEngineUrl,
        endpointServerId,
        asmxBaseUrl,
        licenseCode,
        workstationPrefixes,
        glassItemIds: ['1'],
      },
      dashboardConfig: {
        enabledModules: ['overview', 'movies', 'finance', 'offers'],
        royaltyPercent: Number(body.royaltyPercent) || 5.0,
        currency: 'INR',
      },
    });

    // Provision franchise owner login automatically
    let uniqueUsername = ownerUsername;
    const existingUser = await FranchiseUser.findOne({ username: uniqueUsername }).lean();
    if (existingUser) {
      uniqueUsername = `${ownerUsername}-${String(Date.now()).slice(-3)}`;
    }

    const user = await FranchiseUser.create({
      userId: `usr_${franchiseCode.toLowerCase()}_${Date.now()}`,
      username: uniqueUsername,
      email: ownerEmail,
      name: ownerName,
      role: 'FRANCHISE_OWNER',
      franchiseCode,
      cinemaId: franchiseCode,
      passwordHash: hashPassword(rawPassword),
      permissions: ['overview', 'movies', 'finance', 'offers'],
      isActive: true,
    });

    return NextResponse.json({
      success: true,
      message: `Franchise "${name}" provisioned and dashboard is ready.`,
      franchise: {
        ...franchise.toObject(),
        dashboardUrl: `/conncloud/dashboard?cinema=${encodeURIComponent(franchiseCode)}`,
        ahilyanagarStyleUrl: `/conncloud/ahilyanagar?cinema=${encodeURIComponent(franchiseCode)}`,
      },
      credentials: {
        username: user.username,
        email: user.email,
        password: rawPassword,
        franchiseCode,
      },
    });
  } catch (error: any) {
    console.error('[POST /api/admin/franchises] Error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to provision franchise' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await connectToDatabase();
    const body = await req.json();
    const { franchiseCode, status, vistaConfig, dashboardConfig, name } = body;

    if (!franchiseCode) {
      return NextResponse.json({ success: false, error: 'franchiseCode is required' }, { status: 400 });
    }

    const update: Record<string, any> = {};
    if (status) update.status = status;
    if (name) update.name = name;
    if (vistaConfig) update.vistaConfig = vistaConfig;
    if (dashboardConfig) update.dashboardConfig = dashboardConfig;

    const updated = await Franchise.findOneAndUpdate(
      { franchiseCode },
      { $set: update },
      { new: true }
    ).lean();

    if (!updated) {
      return NextResponse.json({ success: false, error: 'Franchise not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, franchise: updated });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to update franchise' },
      { status: 500 }
    );
  }
}
