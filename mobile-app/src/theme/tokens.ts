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
  bg: '#0E0E11',
  bg2: '#141418',
  card: '#18181D',
  card2: '#212127',
  line: 'rgba(255,255,255,0.08)',
  line2: 'rgba(255,255,255,0.14)',
  ink: '#F7F5F2',
  ink2: '#C9C6C0',
  mute: '#8F8C86',
  gold: '#FF7A1A',
  gold2: '#FFA14A',
  goldt: '#FF9A4D',
  ongold: '#FFFFFF',
  good: '#3DD68C',
  goodb: 'rgba(61,214,140,0.14)',
  warn: '#FBBF24',
  warnb: 'rgba(251,191,36,0.14)',
  crit: '#FF6B5E',
  critb: 'rgba(255,107,94,0.15)',
  info: '#4FB3FF',
  infob: 'rgba(79,179,255,0.14)',
  track: 'rgba(255,255,255,0.08)',
  pageAccent: {
    dash: '#FF7A1A',
    ana: '#4FB3FF',
    fin: '#3DD68C',
    mov: '#FF5E4D',
    off: '#FFC53D',
    trn: '#7C8CFF',
    sup: '#2DD4BF',
  },
};

export const LIGHT_THEME: ThemePalette = {
  mode: 'light',
  bg: '#F6F6F4',
  bg2: '#EFEFEC',
  card: '#FFFFFF',
  card2: '#F8F7F5',
  line: 'rgba(20,20,24,0.08)',
  line2: 'rgba(20,20,24,0.14)',
  ink: '#17171B',
  ink2: '#46464E',
  mute: '#74737A',
  gold: '#F26A0F',
  gold2: '#FF9038',
  goldt: '#C2510A',
  ongold: '#FFFFFF',
  good: '#0F8A4F',
  goodb: '#DFF4E8',
  warn: '#A15C00',
  warnb: '#FDF0D3',
  crit: '#D63A2B',
  critb: '#FCE4E0',
  info: '#1668C7',
  infob: '#E2EEFB',
  track: '#ECEBE8',
  pageAccent: {
    dash: '#F26A0F',
    ana: '#1D7FD8',
    fin: '#13965A',
    mov: '#E0412F',
    off: '#D99A00',
    trn: '#5B55D6',
    sup: '#0E9F8E',
  },
};
