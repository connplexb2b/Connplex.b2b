// Connplex Network Master Cinema Mapping Table
// Maps B2B Franchise Accounts to Vista Cinema IDs and Configuration

export interface FranchiseMasterRecord {
  franchiseCode: string;
  name: string;
  city: string;
  state: string;
  vistaCinemaId: string;
  vistaCinemaName: string;
  screenCount: number;
  totalSeatCapacity: number;
  partnerName: string;
  partnerEmail: string;
  partnerContact: string;
  locationKey: string;
  status: 'ACTIVE' | 'INACTIVE' | 'PENDING';
}

export const MASTER_FRANCHISES: FranchiseMasterRecord[] = [
  {
    franchiseCode: 'FR-CL16',
    name: 'Connplex Luxuriance Ahilyanagar',
    city: 'Ahilyanagar',
    state: 'Maharashtra',
    vistaCinemaId: 'CL16',
    vistaCinemaName: 'Ahilyanagar',
    screenCount: 2,
    totalSeatCapacity: 80,
    partnerName: 'Vikram Shinde',
    partnerEmail: 'ahilyanagar@theconnplex.com',
    partnerContact: '+91 9511310115',
    locationKey: 'ahilyanagar',
    status: 'ACTIVE',
  },
  {
    franchiseCode: 'FR-CN02',
    name: 'CONNPLEX CINEMAS - BALOTRA',
    city: 'Balotra',
    state: 'Rajasthan',
    vistaCinemaId: 'CN02',
    vistaCinemaName: 'CONNPLEX CINEMAS - BALOTRA',
    screenCount: 3,
    totalSeatCapacity: 250,
    partnerName: 'Balotra Partner',
    partnerEmail: 'balotra@theconnplex.com',
    partnerContact: '',
    locationKey: 'balotra',
    status: 'ACTIVE',
  },
  {
    franchiseCode: 'FR-CN03',
    name: 'CONNPLEX CINEMAS - SOUTH BOPAL',
    city: 'Ahmedabad',
    state: 'Gujarat',
    vistaCinemaId: 'CN03',
    vistaCinemaName: 'CONNPLEX CINEMAS - SOUTH BOPAL',
    screenCount: 3,
    totalSeatCapacity: 350,
    partnerName: 'Ahmedabad Partner',
    partnerEmail: 'south-bopal@theconnplex.com',
    partnerContact: '+91 9511310116',
    locationKey: 'south-bopal',
    status: 'ACTIVE',
  },
  {
    franchiseCode: 'FR-CN04',
    name: 'CONNPLEX CINEMAS (LUXURIANCE) - SBR',
    city: 'Ahmedabad',
    state: 'Gujarat',
    vistaCinemaId: 'CN04',
    vistaCinemaName: 'CONNPLEX CINEMAS (LUXURIANCE) - SBR',
    screenCount: 4,
    totalSeatCapacity: 400,
    partnerName: 'Ahmedabad Partner',
    partnerEmail: 'sbr@theconnplex.com',
    partnerContact: '',
    locationKey: 'sbr',
    status: 'ACTIVE',
  },
  {
    franchiseCode: 'FR-CN05',
    name: 'CONNPLEX CINEMAS - MEHSANA',
    city: 'Mehsana',
    state: 'Gujarat',
    vistaCinemaId: 'CN05',
    vistaCinemaName: 'CONNPLEX CINEMAS - MEHSANA',
    screenCount: 3,
    totalSeatCapacity: 300,
    partnerName: 'Mehsana Partner',
    partnerEmail: 'mehsana@theconnplex.com',
    partnerContact: '',
    locationKey: 'mehsana',
    status: 'ACTIVE',
  },
  {
    franchiseCode: 'FR-CN06',
    name: 'CONNPLEX CINEMAS - PRAHLADNAGAR',
    city: 'Ahmedabad',
    state: 'Gujarat',
    vistaCinemaId: 'CN06',
    vistaCinemaName: 'CONNPLEX CINEMAS - PRAHLADNAGAR',
    screenCount: 4,
    totalSeatCapacity: 400,
    partnerName: 'Ahmedabad Partner',
    partnerEmail: 'prahladnagar@theconnplex.com',
    partnerContact: '',
    locationKey: 'prahladnagar',
    status: 'ACTIVE',
  },
  {
    franchiseCode: 'FR-CN07',
    name: 'CONNPLEX CINEMAS - RAJKOT',
    city: 'Rajkot',
    state: 'Gujarat',
    vistaCinemaId: 'CN07',
    vistaCinemaName: 'CONNPLEX CINEMAS - RAJKOT',
    screenCount: 3,
    totalSeatCapacity: 360,
    partnerName: 'Rajkot Partner',
    partnerEmail: 'rajkot@theconnplex.com',
    partnerContact: '',
    locationKey: 'rajkot',
    status: 'ACTIVE',
  },
  {
    franchiseCode: 'FR-CN08',
    name: 'CONNPLEX CINEMAS - SHILAJ',
    city: 'Ahmedabad',
    state: 'Gujarat',
    vistaCinemaId: 'CN08',
    vistaCinemaName: 'CONNPLEX CINEMAS - SHILAJ',
    screenCount: 4,
    totalSeatCapacity: 420,
    partnerName: 'Ahmedabad Partner',
    partnerEmail: 'shilaj@theconnplex.com',
    partnerContact: '',
    locationKey: 'shilaj',
    status: 'ACTIVE',
  },
  {
    franchiseCode: 'FR-CN09',
    name: 'CONNPLEX CINEMAS - PHULWARI SHARIF',
    city: 'Patna',
    state: 'Bihar',
    vistaCinemaId: 'CN09',
    vistaCinemaName: 'CONNPLEX CINEMAS - PHULWARI SHARIF',
    screenCount: 4,
    totalSeatCapacity: 420,
    partnerName: 'Patna Partner',
    partnerEmail: 'phulwari-sharif@theconnplex.com',
    partnerContact: '',
    locationKey: 'phulwari-sharif',
    status: 'ACTIVE',
  },
  {
    franchiseCode: 'FR-CN10',
    name: 'CONNPLEX CINEMAS (NATRAJ) - NAWADA',
    city: 'Nawada',
    state: 'Bihar',
    vistaCinemaId: 'CN10',
    vistaCinemaName: 'CONNPLEX CINEMAS (NATRAJ) - NAWADA',
    screenCount: 3,
    totalSeatCapacity: 310,
    partnerName: 'Nawada Partner',
    partnerEmail: 'natraj-nawada@theconnplex.com',
    partnerContact: '',
    locationKey: 'natraj-nawada',
    status: 'ACTIVE',
  }
];

export function findFranchiseByCodeOrId(identifier?: string | null): FranchiseMasterRecord | null {
  if (!identifier) return null;
  const cleaned = identifier.trim().toUpperCase();

  // Special aliases
  if (cleaned === 'AHILYANAGAR' || cleaned === 'AHMEDNAGAR' || cleaned === 'C5' || cleaned === 'CL16' || cleaned === 'CN01' || cleaned === 'FR-CN01') {
    return MASTER_FRANCHISES.find((f) => f.vistaCinemaId === 'CL16') || null;
  }
  if (cleaned === 'GANDHINAGAR' || cleaned === 'C0' || cleaned === 'ALL') {
    return MASTER_FRANCHISES.find((f) => f.franchiseCode === 'FR-CN02') || null;
  }
  if (cleaned === 'SOUTHBOPAL' || cleaned === 'SOUTH-BOPAL' || cleaned === 'SOUTH BOPAL' || cleaned === 'SOUTH BOPA' || cleaned === 'FR-SB01' || cleaned === 'JODHPUR' || cleaned === 'C1') {
    return MASTER_FRANCHISES.find((f) => f.vistaCinemaId === 'CN03') || null;
  }
  if (cleaned === 'JAIPUR' || cleaned === 'C2' || cleaned === 'SBR') {
    return MASTER_FRANCHISES.find((f) => f.vistaCinemaId === 'CN04') || null;
  }
  if (cleaned === 'AHMEDABAD' || cleaned === 'C3' || cleaned === 'PRAHLADNAGAR') {
    return MASTER_FRANCHISES.find((f) => f.vistaCinemaId === 'CN06') || null;
  }
  if (cleaned === 'UDAIPUR' || cleaned === 'C4' || cleaned === 'MEHSANA') {
    return MASTER_FRANCHISES.find((f) => f.vistaCinemaId === 'CN05') || null;
  }

  // Exact match on franchiseCode
  const byCode = MASTER_FRANCHISES.find((f) => f.franchiseCode.toUpperCase() === cleaned);
  if (byCode) return byCode;

  // Exact match on vistaCinemaId
  const byVistaId = MASTER_FRANCHISES.find((f) => f.vistaCinemaId.toUpperCase() === cleaned);
  if (byVistaId) return byVistaId;

  // Match by locationKey
  const byLocKey = MASTER_FRANCHISES.find((f) => f.locationKey.toUpperCase() === cleaned);
  if (byLocKey) return byLocKey;

  // Match by name substring
  const byName = MASTER_FRANCHISES.find((f) => f.name.toUpperCase().includes(cleaned));
  if (byName) return byName;

  return null;
}
