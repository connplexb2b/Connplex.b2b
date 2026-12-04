import { connectToDatabase } from './db';
import Franchise from '@/models/Franchise';
import FranchiseUser from '@/models/FranchiseUser';
import { hashPassword } from './passwordAuth';
import { AHILYANAGAR_DC_ENGINE_CONFIG } from './vistaDCEngine';
import { VISTA_CINEMA_REGISTRY } from './vistaCinemaRegistry';

export interface BulkSeedResult {
  total: number;
  created: number;
  updated: number;
  usersCreated: number;
}

/**
 * Upserts all 53 Connplex cinemas from VISTA_CINEMA_REGISTRY into MongoDB
 * and provisions a default FRANCHISE_OWNER login for any cinema without one.
 */
export async function seedAllRegistryFranchises(): Promise<BulkSeedResult> {
  await connectToDatabase();

  let created = 0;
  let updated = 0;
  let usersCreated = 0;

  for (const entry of VISTA_CINEMA_REGISTRY) {
    const isAhilya = entry.vistaCinemaId === 'CN01';
    const existing = (await Franchise.findOne({
      $or: [
        { franchiseCode: entry.franchiseCode },
        { vistaCinemaId: entry.vistaCinemaId },
      ],
    }).lean()) as { _id: unknown } | null;

    const vistaConfig = isAhilya
      ? {
          integrationType: 'DC_ENGINE_SOAP' as const,
          dcEngineUrl: AHILYANAGAR_DC_ENGINE_CONFIG.dcEngineUrl,
          endpointServerId: AHILYANAGAR_DC_ENGINE_CONFIG.endpointServerId,
          asmxBaseUrl: 'http://14.194.50.141',
          licenseCode: entry.licenseCode,
          workstationPrefixes: ['CPKHC', 'CPKHFC'],
          glassItemIds: ['1'],
        }
      : {
          integrationType: entry.integrationType,
          dcEngineUrl: entry.dcEngineUrl,
          endpointServerId: AHILYANAGAR_DC_ENGINE_CONFIG.endpointServerId,
          asmxBaseUrl: 'http://14.194.50.141',
          licenseCode: entry.licenseCode,
          workstationPrefixes: [],
          glassItemIds: ['1'],
        };

    if (!existing) {
      await Franchise.create({
        franchiseCode: entry.franchiseCode,
        name: entry.name,
        city: entry.city,
        state: entry.state,
        vistaCinemaId: entry.vistaCinemaId,
        vistaCinemaName: entry.name,
        locationKey: entry.locationKey,
        provisionKey: isAhilya ? '192.168.110.2' : entry.licenseCode,
        screenCount: 2,
        totalSeatCapacity: isAhilya ? 80 : 120,
        status: entry.status,
        ownerName: isAhilya ? 'Vikram Shinde' : `${entry.city} Partner`,
        contactEmail: `${entry.locationKey}@theconnplex.com`,
        contactPhone: isAhilya ? '+91 9511310115' : '',
        vistaConfig,
        dashboardConfig: {
          enabledModules: ['overview', 'movies', 'finance', 'offers'],
          royaltyPercent: 5.0,
          currency: 'INR',
        },
      });
      created += 1;
    } else {
      await Franchise.updateOne(
        { _id: existing._id },
        {
          $set: {
            name: entry.name,
            vistaCinemaName: entry.name,
            city: entry.city,
            state: entry.state,
            locationKey: entry.locationKey,
            vistaCinemaId: entry.vistaCinemaId,
            provisionKey: isAhilya ? '192.168.110.2' : entry.licenseCode,
            status: entry.status,
            vistaConfig,
          },
        }
      );
      updated += 1;
    }

    const existingUser = await FranchiseUser.findOne({ franchiseCode: entry.franchiseCode }).lean();
    if (!existingUser) {
      const baseUsername = entry.vistaCinemaId.toLowerCase();
      const collision = await FranchiseUser.findOne({ username: baseUsername }).lean();
      const username = collision ? `${baseUsername}_${entry.licenseCode}` : baseUsername;
      const defaultPass = `${entry.vistaCinemaId.toLowerCase()}@${entry.licenseCode}`;

      await FranchiseUser.create({
        userId: `usr_${entry.franchiseCode.toLowerCase()}_${entry.licenseCode}`,
        username,
        email: `${entry.locationKey}@theconnplex.com`,
        name: isAhilya ? 'Vikram Shinde' : `${entry.city} Partner`,
        role: 'FRANCHISE_OWNER',
        franchiseCode: entry.franchiseCode,
        cinemaId: entry.franchiseCode,
        passwordHash: hashPassword(defaultPass),
        permissions: ['overview', 'movies', 'finance', 'offers'],
        isActive: entry.status === 'ACTIVE',
      });
      usersCreated += 1;
    }
  }

  return {
    total: VISTA_CINEMA_REGISTRY.length,
    created,
    updated,
    usersCreated,
  };
}
