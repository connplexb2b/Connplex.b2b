export const API_BASE_URL = 'https://www.theconnplex.com';

export interface AuthUser {
  id: string;
  name: string;
  role: string;
  initials: string;
  email: string;
  contact: string;
  cinemaId: string;
  franchiseCode?: string;
  cinemaName: string;
  locationKey: string;
  locationTitle: string;
}

export interface DailyRevenueRecord {
  Date: string;
  Day?: string;
  TicketsSold: number;
  OccupancyPercent?: number;
  TicketRevenue: number;
  DailyATP: number;
  FnBItemsSold: number;
  FnBRevenue: number;
  Glass3DRevenue?: number;
  DailySPH: number;
  TotalDailyRevenue: number;
  BoxTransactions?: number;
  CafeTransactions?: number;
}

export interface RevenueResponse {
  Status: string;
  msg: string;
  isLive?: boolean;
  source?: string;
  data?: {
    Cinema: {
      CinemaId?: string;
      FranchiseCode?: string;
      CinemaName: string;
      City?: string;
      State?: string;
    };
    DateRange: { FromDate: string; ToDate: string };
    Summary: {
      TotalGrossRevenue: number;
      TotalTicketRevenue: number;
      TotalFnBRevenue: number;
      Total3DGlassRevenue?: number;
      TotalTicketsSold: number;
      TotalFnBItemsSold: number;
      OverallATP: number;
      OverallSPH: number;
      OverallOccupancyPercent?: number;
      FnBToBoxOfficeRatioPercent: number;
    };
    DailyBreakdown: DailyRevenueRecord[];
  };
}

export interface LiveSessionItem {
  sessionId: string;
  filmCode: string;
  filmTitle: string;
  screenNumber: number;
  screenName: string;
  format: string;
  showTime: string;
  businessDate: string;
  seatsSold: number;
  seatsAvailable: number;
  capacity: number;
  occupancyPercent: number;
  grossCollection: number;
  status: string;
}

export interface MoviesOverviewResponse {
  success: boolean;
  source?: string;
  cinema?: {
    cinemaId: string;
    franchiseCode: string;
    name: string;
    city: string;
    state: string;
  };
  kpis?: {
    filmsInScreening: number;
    totalCatalogFilms: number;
    todaysLiveScreens: number;
    todaysLiveSessionsCount: number;
    totalCinemaBoxOffice: number;
    avgSeatOccupancy: number;
    totalAdmissions: number;
  };
  movies?: Array<{
    id: string;
    code: string;
    title: string;
    language: string;
    genre: string;
    censor: string;
    duration: string;
    showsCount: number;
    admissions: number;
    capacity: number;
    occupancyPercent: number;
    boxOffice: number;
    atp: number;
    status: string;
    description?: string;
  }>;
  liveSessions?: LiveSessionItem[];
}

export async function loginFranchisee(loginInput: string, password: string): Promise<{ success: boolean; user?: AuthUser; error?: string }> {
  const res = await fetch(`${API_BASE_URL}/api/franchisee/auth`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ loginInput, password }),
  });
  return res.json();
}

export async function fetchRevenueData(cinemaId: string, fromDate: string, toDate: string): Promise<RevenueResponse> {
  const res = await fetch(`${API_BASE_URL}/api/conncloud/ahilyanagar-revenue`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      CinemaID: cinemaId,
      FromDate: fromDate,
      ToDate: toDate,
    }),
  });
  return res.json();
}

export async function fetchMoviesOverview(cinemaId: string, fromDate: string, toDate: string): Promise<MoviesOverviewResponse> {
  const url = `${API_BASE_URL}/api/conncloud/movies-overview?cinemaId=${encodeURIComponent(cinemaId)}&fromDate=${fromDate}&toDate=${toDate}`;
  const res = await fetch(url);
  return res.json();
}

export async function fetchDashboardSummary(franchiseCode: string) {
  const res = await fetch(`${API_BASE_URL}/api/v1/franchise-dashboard/summary?franchiseCode=${encodeURIComponent(franchiseCode)}`);
  return res.json();
}
