import { PageKey } from '../theme/tokens';

export interface ModuleDefinition {
  key: string;
  label: string;
  phase: 1 | 2;
  enabled: boolean;
  group: 'Operations' | 'Programming' | 'People' | 'Phase 2 Backup';
  description: string;
}

export const PHASE_1_PAGES: Array<{ key: PageKey; label: string; group: string }> = [
  { key: 'dash', label: 'Dashboard', group: 'Operations' },
  { key: 'ana', label: 'Analytics', group: 'Operations' },
  { key: 'fin', label: 'Finance', group: 'Operations' },
  { key: 'mov', label: 'Movies', group: 'Programming' },
  { key: 'off', label: 'Offers', group: 'Programming' },
  { key: 'trn', label: 'SOPs', group: 'People' },
  { key: 'sup', label: 'Support', group: 'People' },
];

/**
 * Feature-flag registry for Phase 1 (Live) and Phase 2 (Backed up & ready to activate).
 * Flip `enabled: true` when launching Phase 2 modules.
 */
export const APP_MODULES: Record<string, ModuleDefinition> = {
  dashboard: { key: 'dash', label: 'Dashboard', phase: 1, enabled: true, group: 'Operations', description: 'Live KPIs, screen wall & quick actions' },
  analytics: { key: 'ana', label: 'Analytics', phase: 1, enabled: true, group: 'Operations', description: 'Executive box office KPIs & occupancy trends' },
  finance: { key: 'fin', label: 'Finance', phase: 1, enabled: true, group: 'Operations', description: 'Date-wise revenue ledger, Box Office & F&B' },
  movies: { key: 'mov', label: 'Movies', phase: 1, enabled: true, group: 'Programming', description: 'Catalog, live sessions & screen status' },
  offers: { key: 'off', label: 'Offers', phase: 1, enabled: true, group: 'Programming', description: 'Promo codes, bank offers & redemptions' },
  sops: { key: 'trn', label: 'SOPs & Training', phase: 1, enabled: true, group: 'People', description: 'Cinema SOP checklists & staff training' },
  support: { key: 'sup', label: 'Support', phase: 1, enabled: true, group: 'People', description: 'Raise ticket, live chat & emergency hotline' },
  notifications: { key: 'notif', label: 'In-App Notifications', phase: 1, enabled: true, group: 'People', description: 'Real-time alerts & unread badge' },

  // Phase 2+ Backup Modules (preserved in src/features/phase2/)
  ticketSales: { key: 'ticket_sales', label: 'Ticket Sales', phase: 2, enabled: false, group: 'Phase 2 Backup', description: 'Channel-level ticket audit & refunds' },
  fnbMatrix: { key: 'fnb_matrix', label: 'Food & Beverage', phase: 2, enabled: false, group: 'Phase 2 Backup', description: 'Concession inventory & margin matrix' },
  operations: { key: 'operations', label: 'Operations & HVAC', phase: 2, enabled: false, group: 'Phase 2 Backup', description: 'Projector, HVAC & equipment telemetry' },
  marketing: { key: 'marketing', label: 'Marketing', phase: 2, enabled: false, group: 'Phase 2 Backup', description: 'Campaigns, poster library & social toolkit' },
  reports: { key: 'reports', label: 'Reports & MIS', phase: 2, enabled: false, group: 'Phase 2 Backup', description: 'Automated DCR & monthly MIS exports' },
  groupBooking: { key: 'group_booking', label: 'Group Booking', phase: 2, enabled: false, group: 'Phase 2 Backup', description: 'Corporate & school bulk bookings' },
  merchandise: { key: 'merchandise', label: 'Merchandise', phase: 2, enabled: false, group: 'Phase 2 Backup', description: 'Connplex merchandise catalog' },
  documents: { key: 'documents', label: 'Documents & Licenses', phase: 2, enabled: false, group: 'Phase 2 Backup', description: 'FSSAI, Fire NOC & Cinematograph licenses' },
  calendar: { key: 'calendar', label: 'Calendar', phase: 2, enabled: false, group: 'Phase 2 Backup', description: 'Releases & maintenance schedule' },
  settings: { key: 'settings', label: 'Settings', phase: 2, enabled: false, group: 'Phase 2 Backup', description: 'Partner account & POS endpoint config' },
};
