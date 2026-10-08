// Bakas "price board" design system: paper + ink + one signal colour (sun).
import { useColorScheme } from 'react-native';

export const SUN = '#FFC21A';
export const SUN_INK = '#191300';

const light = {
  dark: false,
  paper: '#F3F1EC', card: '#FFFFFF', ink: '#121212', ink2: '#45433E', mute: '#8A867C', line: '#E3DFD6', soft: '#ECE9E2',
  sun: SUN, sunInk: SUN_INK, sunSoft: '#FFF3CC', bad: '#B42318', scrim: 'rgba(0,0,0,0.45)',
};
const dark: typeof light = {
  dark: true,
  paper: '#0F0F10', card: '#1A1A1C', ink: '#F3F1EC', ink2: '#C9C5BC', mute: '#8A867C', line: '#2C2C2F', soft: '#262629',
  sun: SUN, sunInk: SUN_INK, sunSoft: '#2E2508', bad: '#F97066', scrim: 'rgba(0,0,0,0.55)',
};
export type Theme = typeof light;
export const useTheme = (): Theme => (useColorScheme() === 'dark' ? dark : light);

/** Static font instances generated from Archivo (see assets/fonts). */
export const F = {
  regular: 'Archivo-Regular',
  semibold: 'Archivo-SemiBold',
  bold: 'Archivo-Bold',
  extrabold: 'Archivo-ExtraBold',
  name: 'ArchivoName-ExtraBold',     // station names, 88 % width
  board: 'ArchivoBoard-ExtraBold',   // prices, 68 % width
  title: 'ArchivoTitle-Black',       // headlines, 66 % width
} as const;

export const FONT_FILES = {
  [F.regular]: require('../assets/fonts/Archivo-Regular.ttf'),
  [F.semibold]: require('../assets/fonts/Archivo-SemiBold.ttf'),
  [F.bold]: require('../assets/fonts/Archivo-Bold.ttf'),
  [F.extrabold]: require('../assets/fonts/Archivo-ExtraBold.ttf'),
  [F.name]: require('../assets/fonts/ArchivoName-ExtraBold.ttf'),
  [F.board]: require('../assets/fonts/ArchivoBoard-ExtraBold.ttf'),
  [F.title]: require('../assets/fonts/ArchivoTitle-Black.ttf'),
};
