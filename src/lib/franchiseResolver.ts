import { connectToDatabase } from './db';
import Franchise, { IFranchise, IVistaConfig, IDashboardConfig } from '@/models/Franchise';
import { findFranchiseByCodeOrId } from './franchiseMasterData';
import { findVistaRegistryEntry } from './vistaCinemaRegistry';
import { AHILYANAGAR_DC_ENGINE_CONFIG } from './vistaDCEngine';

export interface ResolvedFranchiseContext {
  franchiseCode: string;
  name: string;
  city: string;
  state: string;
  vistaCinemaId: string;
  vistaCinemaName: string;
  locationKey: string;
  provisionKey: string;
  screenCount: number;
  totalSeatCapacity: number;
  ownerName: string;
  contactEmail: string;
  contactPhone: string;
  status: string;
  vistaConfig: IVistaConfig;
  dashboardConfig: IDashboardConfig;
  isAhilyanagar: boolean;
}

const AHILYANAGAR_DEFAULT: ResolvedFranchiseContext = {
  franchiseCode: 'FR-CL16',
  name: 'Connplex Smart Theatre - Ahilyanagar (Kohinoor)',
  city: 'Ahilyanagar',
  state: 'Maharashtra',
  vistaCinemaId: 'CN01',
  vistaCinemaName: 'Ahilyanagar',
  locationKey: 'ahilyanagar',
  provisionKey: '192.168.110.2',
  screenCount: 2,
  totalSeatCapacity: 80,
  ownerName: 'Vikram Shinde',
  contactEmail: 'ahilyanagar@theconnplex.com',
  contactPhone: '+91 9511310115',
  status: 'ACTIVE',
  vistaConfig: {
    integrationType: 'DC_ENGINE_SOAP',
    dcEngineUrl: AHILYANAGAR_DC_ENGINE_CONFIG.dcEngineUrl,
    endpointServerId: AHILYANAGAR_DC_ENGINE_CONFIG.endpointServerId,
    asmxBaseUrl: 'http://14.194.50.141',
    licenseCode: '',
    workstationPrefixes: ['CPKHC', 'CPKHFC'],
    glassItemIds: ['1'],
  },
  dashboardConfig: {
    enabledModules: ['overview', 'movies', 'finance', 'offers'],
    royaltyPercent: 5.0,
    currency: 'INR',
  },
  isAhilyanagar: true,
};

function isAhilyanagarIdentifier(id?: string | null): boolean {
  if (!id) return true;
  const norm = id.trim().toLowerCase();
  return (
    norm === '' ||
    norm === 'all' ||
    norm === 'c5' ||
    norm === 'cn01' ||
    norm === 'cl16' ||
    norm === 'fr-cl16' ||
    norm === 'ahilyanagar' ||
    norm === 'ahmednagar'
  );
}

/**
 * Resolves any franchise identifier (franchiseCode, cinemaId, locationKey, or provisionKey)
 * from MongoDB Franchise collection first, then static master registry, preserving Ahilyanagar as default.
 */
export async function resolveFranchiseContext(
  identifier?: string | null
): Promise<ResolvedFranchiseContext> {
  if (!identifier || isAhilyanagarIdentifier(identifier)) {
    return AHILYANAGAR_DEFAULT;
  }

  try {
    await connectToDatabase();
    const raw = identifier.trim();
    const doc = (await Franchise.findOne({
      $or: [
        { franchiseCode: raw },
        { franchiseCode: raw.toUpperCase() },
        { vistaCinemaId: raw },
        { vistaCinemaId: raw.toUpperCase() },
        { locationKey: raw.toLowerCase() },
        { provisionKey: raw },
        { 'vistaConfig.licenseCode': raw },
      ],
    }).lean()) as IFranchise | null;

    if (doc) {
      return {
        franchiseCode: doc.franchiseCode,
        name: doc.name,
        city: doc.city,
        state: doc.state,
        vistaCinemaId: doc.vistaCinemaId,
        vistaCinemaName: doc.vistaCinemaName,
        locationKey: doc.locationKey || doc.city.toLowerCase().replace(/\s+/g, '-'),
        provisionKey: doc.provisionKey || doc.vistaConfig?.endpointServerId || doc.vistaCinemaId,
        screenCount: doc.screenCount || 2,
        totalSeatCapacity: doc.totalSeatCapacity || 300,
        ownerName: doc.ownerName || `${doc.name} Partner`,
        contactEmail: doc.contactEmail || '',
        contactPhone: doc.contactPhone || '',
        status: doc.status || 'ACTIVE',
        vistaConfig: {
          integrationType: doc.vistaConfig?.integrationType || 'DC_ENGINE_SOAP',
          dcEngineUrl: doc.vistaConfig?.dcEngineUrl || AHILYANAGAR_DC_ENGINE_CONFIG.dcEngineUrl,
          endpointServerId: doc.vistaConfig?.endpointServerId || doc.provisionKey || AHILYANAGAR_DC_ENGINE_CONFIG.endpointServerId,
          asmxBaseUrl: doc.vistaConfig?.asmxBaseUrl || 'http://14.194.50.141',
          licenseCode: doc.vistaConfig?.licenseCode || '',
          workstationPrefixes:
            doc.franchiseCode === 'FR-CL16'
              ? doc.vistaConfig?.workstationPrefixes && doc.vistaConfig.workstationPrefixes.length > 0
                ? doc.vistaConfig.workstationPrefixes
                : ['CPKHC', 'CPKHFC']
              : [],
          glassItemIds:
            doc.vistaConfig?.glassItemIds && doc.vistaConfig.glassItemIds.length > 0
              ? doc.vistaConfig.glassItemIds
              : ['1'],
        },
        dashboardConfig: {
          enabledModules: doc.dashboardConfig?.enabledModules || ['overview', 'movies', 'finance', 'offers'],
          royaltyPercent: doc.dashboardConfig?.royaltyPercent ?? 5.0,
          currency: doc.dashboardConfig?.currency || 'INR',
        },
        isAhilyanagar: doc.franchiseCode === 'FR-CL16',
      };
    }
  } catch (err) {
    console.warn('[franchiseResolver] MongoDB lookup failed, checking static fallback:', err);
  }

  const regMatch = findVistaRegistryEntry(identifier);
  if (regMatch) {
    const isAhilya = regMatch.vistaCinemaId === 'CN01';
    return {
      franchiseCode: regMatch.franchiseCode,
      name: regMatch.name,
      city: regMatch.city,
      state: regMatch.state,
      vistaCinemaId: regMatch.vistaCinemaId,
      vistaCinemaName: regMatch.name,
      locationKey: regMatch.locationKey,
      provisionKey: regMatch.licenseCode,
      screenCount: 2,
      totalSeatCapacity: 120,
      ownerName: `${regMatch.name} Partner`,
      contactEmail: `${regMatch.locationKey}@theconnplex.com`,
      contactPhone: '',
      status: regMatch.status,
      vistaConfig: isAhilya
        ? AHILYANAGAR_DEFAULT.vistaConfig
        : {
            integrationType: regMatch.integrationType,
            dcEngineUrl: regMatch.dcEngineUrl,
            endpointServerId: AHILYANAGAR_DC_ENGINE_CONFIG.endpointServerId,
            asmxBaseUrl: 'http://14.194.50.141',
            licenseCode: regMatch.licenseCode,
            workstationPrefixes: ['CPKHC', 'CPKHFC'],
            glassItemIds: ['1'],
          },
      dashboardConfig: AHILYANAGAR_DEFAULT.dashboardConfig,
      isAhilyanagar: isAhilya,
    };
  }

  const staticMatch = findFranchiseByCodeOrId(identifier);
  if (staticMatch) {
    return {
      franchiseCode: staticMatch.franchiseCode,
      name: staticMatch.name,
      city: staticMatch.city,
      state: staticMatch.state,
      vistaCinemaId: staticMatch.vistaCinemaId,
      vistaCinemaName: staticMatch.vistaCinemaName,
      locationKey: staticMatch.locationKey,
      provisionKey: staticMatch.vistaCinemaId,
      screenCount: staticMatch.screenCount,
      totalSeatCapacity: staticMatch.totalSeatCapacity,
      ownerName: staticMatch.partnerName,
      contactEmail: staticMatch.partnerEmail,
      contactPhone: staticMatch.partnerContact,
      status: staticMatch.status,
      vistaConfig: {
        ...AHILYANAGAR_DEFAULT.vistaConfig,
      },
      dashboardConfig: AHILYANAGAR_DEFAULT.dashboardConfig,
      isAhilyanagar: staticMatch.franchiseCode === 'FR-CL16',
    };
  }

  return AHILYANAGAR_DEFAULT;
}
