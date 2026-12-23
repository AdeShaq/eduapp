import { useColorScheme } from 'react-native';

// A desk, with paper on it. `bg` is the desk, `surface` is anything lying on top
// of it, and `well` is anything pressed into it. The interface has no colour of
// its own, so the only colour on a screen belongs to a course. Orange only ever
// means "now" or "new".
const light = {
  bg: '#ECECE9',
  surface: '#FFFFFF',
  raised: '#F0F0EE',
  well: '#DFDFDB',
  line: 'rgba(18, 18, 18, 0.13)',
  text: '#121212',
  text2: '#4A4A47',
  muted: '#62625E',
  primary: '#121212',
  onPrimary: '#FFFFFF',
  now: '#FF5B1F',
  danger: '#C2182B',
  positive: '#0A7A4B',
};

const dark: typeof light = {
  bg: '#0C0C0D',
  surface: '#1B1B1C',
  raised: '#29292A',
  well: '#040404',
  line: 'rgba(255, 255, 255, 0.16)',
  text: '#F5F5F2',
  text2: '#BDBDB8',
  muted: '#949490',
  primary: '#F5F5F2',
  onPrimary: '#121212',
  now: '#FF6E38',
  danger: '#FF7A85',
  positive: '#4CCB92',
};

export type Palette = typeof light;

export const useDark = () => useColorScheme() === 'dark';

export function usePalette(): Palette {
  return useColorScheme() === 'dark' ? dark : light;
}

/** Brand cobalt, the same in light and dark: icon, splash, sign-in and welcome. */
export const BRAND = '#2B45E0';

/** Offered when a lecturer creates a course. Loud on purpose, and far enough apart to tell at a glance. */
export const COURSE_COLORS = ['#2B45E0', '#FFC21A', '#0A7A4B', '#FF6A3D', '#7A1F5C', '#8CC9F5'];

const INK = '#121212';

/** A course colour as a solid cover, with whichever ink reads best on it. */
export function cover(hex?: string | null) {
  const n = hex && /^#[0-9a-f]{6}$/i.test(hex) ? parseInt(hex.slice(1), 16) : 0x5c5c58;
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) =>
    v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4,
  );
  const white = 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05) >= 4.5;
  return {
    bg: `#${n.toString(16).padStart(6, '0')}`,
    ink: white ? '#FFFFFF' : INK,
    shade: white ? 'rgba(0, 0, 0, 0.2)' : 'rgba(0, 0, 0, 0.1)',
  };
}

export const font = {
  display: 'BarlowCondensed_700Bold',
  displayMedium: 'BarlowCondensed_600SemiBold',
  regular: 'Barlow_400Regular',
  medium: 'Barlow_500Medium',
  semibold: 'Barlow_600SemiBold',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 };
export const radius = { sm: 6, md: 10, lg: 16, xl: 22 };
