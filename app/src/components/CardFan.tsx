import { Text, View } from 'react-native';

import { NETWORKS } from '@/data/networks';
import { F, useTheme } from '@/theme';
import type { Network } from '@shared/pricing';
import { Logo } from './ui';

const W = 200, H = 126;
// back to front
const FAN: { net: Network; rotate: number; x: number; y: number }[] = [
  { net: 'ck', rotate: -15, x: -54, y: 6 },
  { net: 'neste', rotate: 11, x: 52, y: -2 },
  { net: 'viada', rotate: -2, x: 0, y: 14 },
];

/** Three loyalty cards fanned out with "your price" on top: the reason to keep an account. */
export function CardFan({ price = '1,799' }: { price?: string }) {
  const t = useTheme();
  return (
    <View style={{ width: W + 120, height: H + 90, alignItems: 'center', justifyContent: 'center' }} accessible={false} importantForAccessibility="no-hide-descendants">
      {FAN.map(({ net, rotate, x, y }) => {
        const n = NETWORKS[net];
        return (
          <View key={net} style={{
            position: 'absolute', width: W, height: H, borderRadius: 16, backgroundColor: n.color, overflow: 'hidden',
            transform: [{ translateX: x }, { translateY: y }, { rotate: `${rotate}deg` }],
            boxShadow: t.dark ? '0 14px 30px rgba(0,0,0,0.55)' : '0 14px 30px rgba(18,18,18,0.18)',
          }}>
            <View style={{ position: 'absolute', right: -60, top: -80, width: 190, height: 190, borderRadius: 95, backgroundColor: 'rgba(255,255,255,0.10)' }} />
            <View style={{ position: 'absolute', left: 14, top: 14 }}><Logo company={n.company} brand={n.name} size={32} /></View>
            <View style={{ position: 'absolute', left: 16, bottom: 18, width: 30, height: 22, borderRadius: 5, backgroundColor: 'rgba(255,255,255,0.78)' }} />
            <View style={{ position: 'absolute', left: 56, right: 16, bottom: 27, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.35)' }} />
          </View>
        );
      })}
      <View style={{
        position: 'absolute', right: 34, bottom: 2, flexDirection: 'row', alignItems: 'baseline', gap: 3,
        paddingHorizontal: 14, paddingVertical: 4, borderRadius: 14, backgroundColor: t.sun,
        transform: [{ rotate: '-4deg' }], boxShadow: '0 8px 20px rgba(0,0,0,0.25)',
      }}>
        <Text style={{ fontFamily: F.board, fontSize: 40, color: '#191300' }}>{price}</Text>
        <Text style={{ fontFamily: F.bold, fontSize: 15, color: '#191300' }}>€</Text>
      </View>
    </View>
  );
}
