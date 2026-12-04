export type ThemeMode = 'dark' | 'light';

export type PageKey = 'dash' | 'ana' | 'fin' | 'mov' | 'off' | 'trn' | 'sup';

export interface ThemePalette {
  mode: ThemeMode;
  bg: string;
  bg2: string;
  card: string;
  card2: string;
  line: string;
  line2: string;
  ink: string;
  ink2: string;
  mute: string;
  gold: string;
  gold2: string;
  goldt: string;
  ongold: string;
  good: string;
  goodb: string;
  warn: string;
  warnb: string;
  crit: string;
  critb: string;
  info: string;
  infob: string;
  track: string;
  pageAccent: Record<PageKey, string>;
}

// Matches theconnplex.com/franchisee (Midnight Navy + Connplex Amber Gold #F5B041)
export const DARK_THEME: ThemePalette = {
  mode: 'dark',
  bg: '#0B1120',
  bg2: '#0F172A',
  card: '#111827',
  card2: '#1E293B',
  line: 'rgba(245, 176, 65, 0.18)',
  line2: 'rgba(255, 255, 255, 0.12)',
  ink: '#F8FAFC',
  ink2: '#CBD5E1',
  mute: '#94A3B8',
  gold: '#F5B041',
  gold2: '#FBBF24',
  goldt: '#F5B041',
  ongold: '#0B1120',
  good: '#34D399',
  goodb: 'rgba(16, 185, 129, 0.15)',
  warn: '#FBBF24',
  warnb: 'rgba(245, 158, 11, 0.15)',
  crit: '#F87171',
  critb: 'rgba(239, 68, 68, 0.15)',
  info: '#38BDF8',
  infob: 'rgba(56, 189, 248, 0.15)',
  track: 'rgba(255, 255, 255, 0.08)',
  pageAccent: {
    dash: '#F5B041',
    ana: '#38BDF8',
    fin: '#34D399',
    mov: '#A78BFA',
    off: '#FBBF24',
    trn: '#60A5FA',
    sup: '#2DD4BF',
  },
};

export const LIGHT_THEME: ThemePalette = {
  mode: 'light',
  bg: '#F4F5F8',
  bg2: '#EBEDF2',
  card: '#FFFFFF',
  card2: '#F8FAFC',
  line: '#E2E8F0',
  line2: '#CBD5E1',
  ink: '#0F172A',
  ink2: '#475569',
  mute: '#64748B',
  gold: '#D97706',
  gold2: '#F59E0B',
  goldt: '#B45309',
  ongold: '#FFFFFF',
  good: '#059669',
  goodb: '#D1FAE5',
  warn: '#D97706',
  warnb: '#FEF3C7',
  crit: '#DC2626',
  critb: '#FEE2E2',
  info: '#0284C7',
  infob: '#E0F2FE',
  track: '#E2E8F0',
  pageAccent: {
    dash: '#D97706',
    ana: '#0284C7',
    fin: '#059669',
    mov: '#7C3AED',
    off: '#D97706',
    trn: '#2563EB',
    sup: '#0D9488',
  },
};
