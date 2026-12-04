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
  dcEngineUrl: string;
  integrationType: 'DC_ENGINE_SOAP' | 'ASMX_JSON';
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

const CINEMA_POS_HOSTS: Record<string, string> = {
  CN01: '103.129.101.135',
  CN02: '115.244.37.131',
  CN03: '103.250.147.196',
  CN04: '103.249.232.120',
  CN05: '180.211.125.178',
  CN06: '103.1.100.80',
  CN07: '103.190.6.175',
  CN08: '110.225.252.23',
  CN09: '103.30.117.139:8080',
  CN10: '103.30.118.2',
  CN11: '122.174.67.162',
  CN12: '122.176.210.173',
  CN13: '47.247.146.130',
  CN14: '223.235.16.166',
  CN15: '115.247.197.206',
  CN16: '113.20.19.204',
  CN17: '223.235.70.128',
  CN18: '137.97.244.10',
  CN19: '61.2.224.215',
  CN20: '103.176.208.7',
  CN21: '103.30.118.163',
  CN22: '202.142.85.202',
  CN23: '137.97.251.170',
  CN24: '103.250.155.132',
  CN25: '49.207.44.186',
  CN26: '116.193.134.135',
  CN27: '123.253.14.156',
  CN28: '27.116.52.154',
  CN29: '182.77.60.235',
  CN30: '103.169.178.107',
  CN31: '103.30.118.31',
  CN32: '103.112.10.156',
  CN33: '223.235.16.193',
  CN34: '103.155.74.30',
  CN35: '43.228.97.61',
  CN36: '103.199.201.199',
  CN37: '103.82.81.217',
  CN38: '103.199.203.168',
  CN39: '103.252.53.136',
  CN40: '122.172.240.20',
  CN41: '103.76.208.194',
  CN42: '122.185.211.6',
  CN43: '43.251.74.110',
  CN44: '117.223.149.133',
  CN45: '223.235.247.60',
  CN46: '182.65.36.40',
  CN47: '122.160.144.228:8080',
  CN91: '175.111.135.248',
  CN92: '182.64.234.158',
  CN93: '103.136.91.73',
  CN94: '110.227.223.253',
  CN95: '103.225.177.234',
  CN96: '103.71.65.58',
};

const DC_ENGINE_VERIFIED_IDS = new Set([
  'CN01', 'CN02', 'CN03', 'CN04', 'CN05', 'CN06', 'CN08', 'CN09', 'CN10', 'CN11',
  'CN12', 'CN14', 'CN15', 'CN17', 'CN18', 'CN19', 'CN20', 'CN21', 'CN24', 'CN26',
  'CN27', 'CN28', 'CN32', 'CN33', 'CN35', 'CN37', 'CN38', 'CN41', 'CN43', 'CN44',
  'CN45', 'CN46', 'CN47', 'CN91', 'CN92', 'CN93', 'CN94', 'CN95', 'CN96',
]);

export const VISTA_CINEMA_REGISTRY: VistaCinemaSeedEntry[] = RAW_CINEMAS.map(
  ([vistaCinemaId, name, licenseCode, city, state]) => {
    const host = CINEMA_POS_HOSTS[vistaCinemaId] || '103.129.101.135';
    return {
      vistaCinemaId,
      franchiseCode: vistaCinemaId === 'CN01' ? 'FR-CL16' : `FR-${vistaCinemaId}`,
      name,
      licenseCode,
      city: city || deriveCity(name),
      state: state || 'India',
      locationKey: vistaCinemaId === 'CN01' ? 'ahilyanagar' : slugifyCinema(vistaCinemaId, name),
      status: name.toLowerCase().includes('(inactive)') ? 'INACTIVE' : 'ACTIVE',
      dcEngineUrl: `http://${host}/WSVistaDCEngine/DCEngineService.asmx`,
      integrationType: DC_ENGINE_VERIFIED_IDS.has(vistaCinemaId) ? 'DC_ENGINE_SOAP' : 'ASMX_JSON',
    };
  }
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
