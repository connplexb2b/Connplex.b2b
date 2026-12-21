// Centralized Franchisee and ConnCloud Authentication Module

export interface FranchiseeUser {
  id: string;
  name: string;
  role: string;
  initials: string;
  email: string;
  contact: string;
  cinemaId: string; // 'c5' for Ahilyanagar, 'c1' for Jodhpur, etc. or 'all'
  franchiseCode?: string;
  cinemaName: string;
  locationKey: string; // 'ahilyanagar', 'gandhinagar', etc.
  locationTitle: string;
  authorizedCinemaIds?: string[];
  isCorporate?: boolean;
  permissions?: string[];
  token?: string;
}

export const DEFAULT_CORPORATE_USER: FranchiseeUser = {
  id: 'user_corp',
  name: 'Rakesh Patel',
  role: 'Franchise Partner & Super Admin',
  initials: 'RP',
  email: 'guptajahnvi47@gmail.com',
  contact: '+91 9511310113',
  cinemaId: 'all',
  cinemaName: 'All Cinemas',
  locationKey: 'gandhinagar',
  locationTitle: 'Connplex Capital 2, Gandhinagar'
};

export const AHILYANAGAR_USER: FranchiseeUser = {
  id: 'user_ahilyanagar',
  name: 'Vikram Shinde',
  role: 'Ahilyanagar Franchise Partner',
  initials: 'VS',
  email: 'ahilyanagar@theconnplex.com',
  contact: '+91 9511310115',
  cinemaId: 'c5',
  cinemaName: 'Connplex Ahilyanagar',
  locationKey: 'ahilyanagar',
  locationTitle: 'Connplex Luxuriance, Ahilyanagar'
};

/**
 * Client-safe stub retained for import compatibility.
 * All credential verification happens server-side in POST /api/franchisee/auth
 * against MongoDB FranchiseUser (or server-only env scrypt hashes).
 */
export function verifyFranchiseeCredentials(
  loginInput: string,
  passwordInput: string
): { success: boolean; user?: FranchiseeUser; error?: string } {
  if (!String(loginInput || '').trim() || !String(passwordInput || '')) {
    return { success: false, error: 'Please enter both login ID and password.' };
  }
  return { success: false, error: 'Invalid credentials. Check your email/contact number and password.' };
}

export function storeFranchiseeSession(user: FranchiseeUser, token?: string) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem('franchisee_session', 'authenticated');
    localStorage.setItem('franchisee_cinema', user.cinemaId);
    localStorage.setItem('franchisee_location', user.locationKey);
    const toStore = token ? { ...user, token } : user;
    localStorage.setItem('franchisee_user', JSON.stringify(toStore));
    if (token || user.token) {
      localStorage.setItem('conncloud_token', (token || user.token) as string);
    }
  } catch (e) {
    console.warn('[franchiseeAuth] Unable to store session:', e);
  }
}

export function getStoredAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const direct = localStorage.getItem('conncloud_token');
    if (direct) return direct;
    const raw = localStorage.getItem('franchisee_user');
    if (raw) {
      const parsed = JSON.parse(raw);
      return parsed?.token || null;
    }
  } catch {}
  return null;
}

export function getStoredFranchiseeUser(): FranchiseeUser | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem('franchisee_user');
    if (raw) {
      try {
        return JSON.parse(raw);
      } catch {
        return null;
      }
    }
    // Check if session is authenticated
    const session = localStorage.getItem('franchisee_session');
    if (session === 'authenticated') {
      const cinema = localStorage.getItem('franchisee_cinema');
      if (cinema === 'c5' || localStorage.getItem('franchisee_location') === 'ahilyanagar') {
        return AHILYANAGAR_USER;
      }
      return DEFAULT_CORPORATE_USER;
    }
  } catch (e) {
    console.warn('[franchiseeAuth] Unable to read stored session:', e);
  }
  return null;
}

export function clearFranchiseeSession() {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem('franchisee_session');
    localStorage.removeItem('franchisee_cinema');
    localStorage.removeItem('franchisee_location');
    localStorage.removeItem('franchisee_user');
    localStorage.removeItem('conncloud_token');
  } catch (e) {}
}
