import { useColorScheme } from 'react-native';

const light = {
  bg: '#F6F4EF',
  card: '#FFFFFF',
  sunken: '#EEEBE4',
  line: '#E2DED4',
  text: '#16213A',
  muted: '#646a78',
  accent: '#2F6F73',
  accentText: '#FFFFFF',
  accentSoft: '#E3EFEE',
  danger: '#B4432E',
  dangerSoft: '#F7E6E1',
  warn: '#9A6512',
  warnSoft: '#F6EEDC',
};

const dark: typeof light = {
  bg: '#0F1420',
  card: '#182031',
  sunken: '#121927',
  line: '#263048',
  text: '#ECEEF3',
  muted: '#9AA2B4',
  accent: '#6FB3B6',
  accentText: '#0F1420',
  accentSoft: '#1D3437',
  danger: '#E38A76',
  dangerSoft: '#3A2320',
  warn: '#E0B25E',
  warnSoft: '#35291A',
};

export type Palette = typeof light;

export function usePalette(): Palette {
  return useColorScheme() === 'dark' ? dark : light;
}

/** Colours offered when a lecturer creates a course. */
export const COURSE_COLORS = ['#2F6F73', '#3D6BB3', '#7A4E9C', '#B4632E', '#A23E5B', '#6C7A23'];

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const radius = { sm: 8, md: 12, lg: 16 };
