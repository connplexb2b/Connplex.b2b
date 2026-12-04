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

export const DARK_THEME: ThemePalette = {
  mode: 'dark',
  bg: '#07080D',
  bg2: '#0D1017',
  card: '#12151F',
  card2: '#191D2B',
  line: 'rgba(255,255,255,0.07)',
  line2: 'rgba(255,255,255,0.14)',
  ink: '#F8FAFC',
  ink2: '#CBD5E1',
  mute: '#64748B',
  gold: '#FF7A1A',
  gold2: '#FFB067',
  goldt: '#FF9E44',
  ongold: '#FFFFFF',
  good: '#34D399',
  goodb: 'rgba(52,211,153,0.14)',
  warn: '#FBBF24',
  warnb: 'rgba(251,191,36,0.14)',
  crit: '#FB7185',
  critb: 'rgba(251,113,133,0.15)',
  info: '#60A5FA',
  infob: 'rgba(96,165,250,0.14)',
  track: 'rgba(255,255,255,0.08)',
  pageAccent: {
    dash: '#FF7A1A',
    ana: '#60A5FA',
    fin: '#34D399',
    mov: '#FB7185',
    off: '#FBBF24',
    trn: '#A78BFA',
    sup: '#2DD4BF',
  },
};

export const LIGHT_THEME: ThemePalette = {
  mode: 'light',
  bg: '#F4F5F8',
  bg2: '#EBEDF2',
  card: '#FFFFFF',
  card2: '#F8F9FB',
  line: 'rgba(15,23,42,0.07)',
  line2: 'rgba(15,23,42,0.14)',
  ink: '#0F172A',
  ink2: '#475569',
  mute: '#94A3B8',
  gold: '#EA580C',
  gold2: '#FB923C',
  goldt: '#C2410C',
  ongold: '#FFFFFF',
  good: '#059669',
  goodb: '#D1FAE5',
  warn: '#D97706',
  warnb: '#FEF3C7',
  crit: '#E11D48',
  critb: '#FFE4E6',
  info: '#2563EB',
  infob: '#DBEAFE',
  track: '#E2E8F0',
  pageAccent: {
    dash: '#EA580C',
    ana: '#2563EB',
    fin: '#059669',
    mov: '#E11D48',
    off: '#D97706',
    trn: '#7C3AED',
    sup: '#0D9488',
  },
};
