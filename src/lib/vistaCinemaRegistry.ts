// Authoritative 53-cinema Vista registry from the Connplex cinemas collection.
// Maps each Cinema ID (CN01..CN96) to its official Cinema Name and Vista License Number.

export interface VistaCinemaSeedEntry {
  vistaCinemaId: string;
  franchiseCode: string;
  name: string;
  licenseCode: string;
  city: string;
  state: string;
  locationKey: string;
  status: 'ACTIVE' | 'INACTIVE';
}

function deriveCity(name: string): string {
  const cleaned = name
    .replace(/\(inactive\)/gi, '')
    .replace(/connplex\s+(luxuriance\s+|signature\s+|smart\s+)?(cinemas\s*)?/gi, '')
    .replace(/\((luxuriance|signature|smart|natraj)\)/gi, '')
    .replace(/^[:\-\s]+/, '')
    .trim();
  const parts = cleaned.split(/[:\-,]/).map((s) => s.trim()).filter(Boolean);
  return parts[parts.length - 1] || cleaned || 'India';
}

function slugifyCinema(vistaCinemaId: string, name: string): string {
  const base = name
    .toLowerCase()
    .replace(/\(inactive\)/g, '')
    .replace(/connplex/g, '')
    .replace(/cinemas|luxuriance|signature|smart/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || vistaCinemaId.toLowerCase();
}

const RAW_CINEMAS: Array<[string, string, string, string?, string?]> = [
  ['CN01', 'CONNPLEX CINEMAS - AHILYANAGAR (AHMEDNAGAR)', '7329', 'Ahilyanagar', 'Maharashtra'],
  ['CN02', 'CONNPLEX CINEMAS - BALOTRA', '6428', 'Balotra', 'Rajasthan'],
  ['CN03', 'CONNPLEX CINEMAS - SOUTH BOPAL', '6443', 'Ahmedabad', 'Gujarat'],
  ['CN04', 'CONNPLEX CINEMAS (LUXURIANCE) - SBR', '8214', 'Ahmedabad', 'Gujarat'],
  ['CN05', 'CONNPLEX CINEMAS - MEHSANA', '6523', 'Mehsana', 'Gujarat'],
  ['CN06', 'CONNPLEX CINEMAS - PRAHLADNAGAR', '7367', 'Ahmedabad', 'Gujarat'],
  ['CN07', 'CONNPLEX CINEMAS - RAJKOT', '8357', 'Rajkot', 'Gujarat'],
  ['CN08', 'CONNPLEX CINEMAS - SHILAJ', '8319', 'Ahmedabad', 'Gujarat'],
  ['CN09', 'CONNPLEX CINEMAS - PHULWARI SHARIF', '7429', 'Patna', 'Bihar'],
  ['CN10', 'CONNPLEX CINEMAS (NATRAJ) - NAWADA', '8429', 'Nawada', 'Bihar'],
  ['CN11', 'CONNPLEX CINEMAS - PARIMAL AHMEDABAD', '6581', 'Ahmedabad', 'Gujarat'],
  ['CN12', 'CONNPLEX CINEMAS - UMERKOTE ODISHA', '7954', 'Umerkote', 'Odisha'],
  ['CN13', 'CONNPLEX CINEMAS (LUXURIANCE) - VAISHNODEVI', '8100', 'Ahmedabad', 'Gujarat'],
  ['CN14', 'CONNPLEX CINEMAS - JD MALL', '8283', 'India', 'India'],
  ['CN15', 'CONNPLEX SIGNATURE GANDHINAGAR', '7312', 'Gandhinagar', 'Gujarat'],
  ['CN16', 'CONNPLEX CINEMAS (SIGNATURE) - GOTA', '8177', 'Ahmedabad', 'Gujarat'],
  ['CN17', 'CONNPLEX CINEMAS (LUXURIANCE) - SIWAN', '8163', 'Siwan', 'Bihar'],
  ['CN18', 'CONNPLEX CINEMAS (LUXURIANCE) - BHAGALPUR', '8197', 'Bhagalpur', 'Bihar'],
  ['CN19', 'CONNPLEX CINEMAS - DHRANGADHRA', '7274', 'Dhrangadhra', 'Gujarat'],
  ['CN20', 'CONNPLEX CINEMAS - KATIHAR', '8035', 'Katihar', 'Bihar'],
  ['CN21', 'CONNPLEX CINEMAS - RAJABAZAR', '8278', 'Patna', 'Bihar'],
  ['CN22', 'CONNPLEX CINEMAS (SIGNATURE) - BETTIAH', '6563', 'Bettiah', 'Bihar'],
  ['CN23', 'CONNPLEX CINEMAS (SIGNATURE) - BILASPUR', '7344', 'Bilaspur', 'Chhattisgarh'],
  ['CN24', 'CONNPLEX LUXURIANCE CINEMAS: ALKAPURI, VADODARA', '8423', 'Vadodara', 'Gujarat'],
  ['CN25', 'CONNPLEX CINEMAS - SRI SRI (TADEPALLIGUDEM)', '7228', 'Tadepalligudem', 'Andhra Pradesh'],
  ['CN26', 'CONNPLEX CINEMAS - MADHUBANI', '8294', 'Madhubani', 'Bihar'],
  ['CN27', 'CONNPLEX CINEMAS - BHARUCH SHILPI SQUARE', '8077', 'Bharuch', 'Gujarat'],
  ['CN28', 'CONNPLEX CINEMAS - ANAND', '8432', 'Anand', 'Gujarat'],
  ['CN29', 'CONNPLEX CINEMAS LUXURIANCE : GURUGRAM (inactive)', '8255', 'Gurugram', 'Haryana'],
  ['CN30', 'CONNPLEX CINEMAS : MPM MALL, BANJARA HILLS', '6302', 'Hyderabad', 'Telangana'],
  ['CN31', 'CONNPLEX CINEMAS SIGNATURE : JAJPUR ROAD', '8220', 'Jajpur Road', 'Odisha'],
  ['CN32', 'CONNPLEX CINEMAS : SANGAMNER', '8196', 'Sangamner', 'Maharashtra'],
  ['CN33', 'CONNPLEX CINEMAS (LUXURIANCE) : KANKARBAGH', '8222', 'Patna', 'Bihar'],
  ['CN34', 'CONNPLEX CINEMAS : KORBA', '6431', 'Korba', 'Chhattisgarh'],
  ['CN35', 'CONNPLEX CINEMAS : MUNDRA', '6579', 'Mundra', 'Gujarat'],
  ['CN36', 'CONNPLEX CINEMAS (LUXURIANCE) : MUZAFFARPUR', '7462', 'Muzaffarpur', 'Bihar'],
  ['CN37', 'CONNPLEX CINEMAS : BIHTA', '8184', 'Bihta', 'Bihar'],
  ['CN38', 'CONNPLEX CINEMAS : PHULBANI', '8401', 'Phulbani', 'Odisha'],
  ['CN39', 'CONNPLEX CINEMAS (LUXURIANCE) : TRIBECA HIGHSTREET', '7323', 'India', 'India'],
  ['CN40', 'CONNPLEX CINEMAS (SIGNATURE) : NAROL', '8415', 'Ahmedabad', 'Gujarat'],
  ['CN41', 'CONNPLEX CINEMAS : BISWANATH CHARIALI', '8186', 'Biswanath Chariali', 'Assam'],
  ['CN42', 'CONNPLEX CINEMAS (LUXURIANCE) : ADANI SHANTIGRAM', '6445', 'Ahmedabad', 'Gujarat'],
  ['CN43', 'CONNPLEX SIGNATURE CINEMAS: JAMSHEDPUR', '8369', 'Jamshedpur', 'Jharkhand'],
  ['CN44', 'CONNPLEX CINEMAS (SIGNATURE): JUNAGADH', '7501', 'Junagadh', 'Gujarat'],
  ['CN45', 'CONNPLEX LUXURIANCE CINEMAS: THE ICONIC, HARNI', '6571', 'Vadodara', 'Gujarat'],
  ['CN46', 'CONNPLEX SMART CINEMAS: JAMMU', '6358', 'Jammu', 'Jammu & Kashmir'],
  ['CN47', 'CONNPLEX SMART CINEMAS: FARIDABAD', '8245', 'Faridabad', 'Haryana'],
  ['CN91', 'CONNPLEX LUXURIANCE CINEMAS : DARBHANGA', '8322', 'Darbhanga', 'Bihar'],
  ['CN92', 'CONNPLEX SMART CINEMAS: SHEIKHPURA', '8148', 'Sheikhpura', 'Bihar'],
  ['CN93', 'CONNPLEX CINEMAS - JAGDALPUR', '8289', 'Jagdalpur', 'Chhattisgarh'],
  ['CN94', 'CONNPLEX CINEMAS : KHAGAUL', '6655', 'Patna', 'Bihar'],
  ['CN95', 'CONNPLEX CINEMAS : BHIKHANA PAHARI, PATNA', '8236', 'Patna', 'Bihar'],
  ['CN96', 'CONNPLEX LUXURIANCE CINEMAS: SOLAPUR', '6477', 'Solapur', 'Maharashtra'],
];

export const VISTA_CINEMA_REGISTRY: VistaCinemaSeedEntry[] = RAW_CINEMAS.map(
  ([vistaCinemaId, name, licenseCode, city, state]) => ({
    vistaCinemaId,
    franchiseCode: vistaCinemaId === 'CN01' ? 'FR-CL16' : `FR-${vistaCinemaId}`,
    name,
    licenseCode,
    city: city || deriveCity(name),
    state: state || 'India',
    locationKey: vistaCinemaId === 'CN01' ? 'ahilyanagar' : slugifyCinema(vistaCinemaId, name),
    status: name.toLowerCase().includes('(inactive)') ? 'INACTIVE' : 'ACTIVE',
  })
);

export function findVistaRegistryEntry(identifier?: string | null): VistaCinemaSeedEntry | undefined {
  if (!identifier) return undefined;
  const raw = identifier.trim();
  const upper = raw.toUpperCase();
  const lower = raw.toLowerCase();
  return VISTA_CINEMA_REGISTRY.find(
    (c) =>
      c.vistaCinemaId.toUpperCase() === upper ||
      c.franchiseCode.toUpperCase() === upper ||
      c.licenseCode === raw ||
      c.locationKey.toLowerCase() === lower
  );
}
