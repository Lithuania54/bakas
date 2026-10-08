import { Platform } from 'react-native';

/** Opens turn-by-turn navigation in the phone's default maps app. */
export const navUrl = (s: { lat: number; lon: number }) =>
  Platform.OS === 'ios' ? `maps://?daddr=${s.lat},${s.lon}` : `https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lon}`;
