import { useColorScheme } from 'react-native';

// Neutral graphite surfaces; the only colour in the chrome is the ink-blue
// accent. Course colours appear on class blocks and course dots, nowhere else.
const light = {
  bg: '#FAFAF9',
  surface: '#FFFFFF',
  raised: '#F2F2F0',
  line: 'rgba(23, 23, 23, 0.09)',
  text: '#171717',
  text2: '#525252',
  muted: '#737373',
  accent: '#2447B8',
  accentSoft: 'rgba(36, 71, 184, 0.08)',
  primary: '#2447B8',
  onPrimary: '#FFFFFF',
  danger: '#B42318',
  dangerSoft: 'rgba(180, 35, 24, 0.08)',
  warn: '#93560B',
  warnSoft: 'rgba(147, 86, 11, 0.09)',
  positive: '#15803D',
};

const dark: typeof light = {
  bg: '#141415',
  surface: '#1B1B1D',
  raised: '#252527',
  line: 'rgba(237, 237, 237, 0.09)',
  text: '#EDEDED',
  text2: '#A1A1A6',
  muted: '#85858B',
  accent: '#8EA6FF',
  accentSoft: 'rgba(142, 166, 255, 0.12)',
  primary: '#EDEDED',
  onPrimary: '#141415',
  danger: '#F0706A',
  dangerSoft: 'rgba(240, 112, 106, 0.12)',
  warn: '#E3AA5A',
  warnSoft: 'rgba(227, 170, 90, 0.12)',
  positive: '#4CC38A',
};

export type Palette = typeof light;

export function usePalette(): Palette {
  return useColorScheme() === 'dark' ? dark : light;
}

/** Offered when a lecturer creates a course. Distinct at a glance, none neon. */
export const COURSE_COLORS = ['#3B6FD6', '#1E8A6E', '#C25A1C', '#8A4FC9', '#BE3A63', '#5F7F1A'];

/** Course colour at a given opacity, for block fills. Accepts #RRGGBB. */
export function tint(hex: string, alpha: number) {
  const n = parseInt(hex.replace('#', ''), 16);
  if (Number.isNaN(n) || hex.length !== 7) return `rgba(115, 115, 115, ${alpha})`;
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

export const font = {
  regular: 'IBMPlexSans_400Regular',
  medium: 'IBMPlexSans_500Medium',
  semibold: 'IBMPlexSans_600SemiBold',
  mono: 'IBMPlexMono_400Regular',
  monoMedium: 'IBMPlexMono_500Medium',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 };
export const radius = { sm: 6, md: 10, lg: 14, xl: 16 };
