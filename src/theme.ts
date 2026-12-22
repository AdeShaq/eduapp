import { useColorScheme } from 'react-native';

// Quiet, slightly blue surfaces so the colour can come from the classes
// themselves. Cobalt is the brand and marks actions; orange only ever means
// "now" or "new". Course colours fill the things that belong to a course.
const light = {
  bg: '#F6F7FB',
  surface: '#FFFFFF',
  raised: '#EBEDF6',
  line: 'rgba(20, 22, 43, 0.09)',
  text: '#14162B',
  text2: '#4B4F6B',
  muted: '#676B87',
  accent: '#2B45E0',
  accentSoft: 'rgba(43, 69, 224, 0.09)',
  primary: '#2B45E0',
  onPrimary: '#FFFFFF',
  now: '#FF6A2B',
  nowInk: '#B0410A',
  nowSoft: 'rgba(255, 106, 43, 0.13)',
  danger: '#C4203C',
  dangerSoft: 'rgba(196, 32, 60, 0.09)',
  warn: '#8F5200',
  warnSoft: 'rgba(224, 142, 11, 0.15)',
  positive: '#0B8060',
  positiveSoft: 'rgba(11, 128, 96, 0.11)',
};

const dark: typeof light = {
  bg: '#0E1020',
  surface: '#181B30',
  raised: '#242842',
  line: 'rgba(233, 236, 255, 0.10)',
  text: '#F1F2FA',
  text2: '#B5B9D2',
  muted: '#8F94B3',
  accent: '#97A7FF',
  accentSoft: 'rgba(151, 167, 255, 0.14)',
  primary: '#4A5DF5',
  onPrimary: '#FFFFFF',
  now: '#FF7F47',
  nowInk: '#FF9C70',
  nowSoft: 'rgba(255, 127, 71, 0.16)',
  danger: '#FF7D90',
  dangerSoft: 'rgba(255, 125, 144, 0.14)',
  warn: '#F2B84B',
  warnSoft: 'rgba(242, 184, 75, 0.14)',
  positive: '#4FD1A5',
  positiveSoft: 'rgba(79, 209, 165, 0.14)',
};

export type Palette = typeof light;

export function usePalette(): Palette {
  return useColorScheme() === 'dark' ? dark : light;
}

/** Brand cobalt, the same in light and dark: icon, splash, sign-in and welcome. */
export const BRAND = '#2B45E0';

/** Offered when a lecturer creates a course. White text is readable on every one. */
export const COURSE_COLORS = ['#2563EB', '#0B8060', '#C74E0E', '#7C3FE4', '#D32A68', '#0E7C95'];

/** A course colour as a fill for white text: older, paler colours are darkened to stay readable. */
export function solid(hex?: string | null) {
  const n = hex && /^#[0-9a-f]{6}$/i.test(hex) ? parseInt(hex.slice(1), 16) : 0x565b78;
  let rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const luminance = () => {
    const [r, g, b] = rgb.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  while (1.05 / (luminance() + 0.05) < 4.5) rgb = rgb.map((v) => Math.round(v * 0.95));
  return `rgb(${rgb.join(', ')})`;
}


/** Course colour at a given opacity, for block fills. Accepts #RRGGBB. */
export function tint(hex: string, alpha: number) {
  const n = parseInt(hex.replace('#', ''), 16);
  if (Number.isNaN(n) || hex.length !== 7) return `rgba(115, 115, 115, ${alpha})`;
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

export const font = {
  display: 'BricolageGrotesque_600SemiBold',
  displayBold: 'BricolageGrotesque_700Bold',
  regular: 'IBMPlexSans_400Regular',
  medium: 'IBMPlexSans_500Medium',
  semibold: 'IBMPlexSans_600SemiBold',
  mono: 'IBMPlexMono_400Regular',
  monoMedium: 'IBMPlexMono_500Medium',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 };
export const radius = { sm: 8, md: 12, lg: 18, xl: 24 };
