import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { price3 } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import { F, useTheme } from '@/theme';
import type { Fuel } from '@shared/pricing';

/** 30 day cash price line for one station; hidden until there are at least two days of history. */
export function PriceHistory({ stationId, fuel }: { stationId: string; fuel: Fuel }) {
  const t = useTheme();
  const [pts, setPts] = useState<{ day: string; price: number }[]>([]);
  const [w, setW] = useState(0);
  useEffect(() => {
    let live = true;
    supabase.rpc('price_history', { p_station: stationId, p_fuel: fuel, p_days: 30 }).then(({ data }) => {
      if (live) setPts((data ?? []).map((r: { day: string; price: string }) => ({ day: r.day, price: Number(r.price) })));
    });
    return () => { live = false; };
  }, [stationId, fuel]);
  if (pts.length < 2) return null;

  const H = 64, lo = Math.min(...pts.map((p) => p.price)), hi = Math.max(...pts.map((p) => p.price)), span = hi - lo || 0.01;
  const x = (i: number) => (i / (pts.length - 1)) * (w - 8) + 4;
  const y = (v: number) => 6 + (1 - (v - lo) / span) * (H - 12);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.price).toFixed(1)}`).join(' ');
  const last = pts[pts.length - 1], first = pts[0], delta = last.price - first.price;

  return (
    <View style={{ marginBottom: 26 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 }}>
        <Text style={{ fontFamily: F.semibold, fontSize: 15, color: t.ink }}>Per {pts.length} d.</Text>
        <Text style={{ fontFamily: F.board, fontSize: 18, color: delta > 0 ? t.bad : t.ink }}>{delta > 0 ? '+' : delta < 0 ? '−' : ''}{price3(Math.abs(delta))}</Text>
      </View>
      <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: H }}>
        {w > 0 && (
          <Svg width={w} height={H}>
            <Path d={d} stroke={t.ink} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
            <Circle cx={x(pts.length - 1)} cy={y(last.price)} r={5} fill={t.sun} stroke={t.ink} strokeWidth={1.5} />
          </Svg>
        )}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
        <Text style={{ fontFamily: F.regular, fontSize: 12.5, color: t.mute }}>{price3(lo)}</Text>
        <Text style={{ fontFamily: F.regular, fontSize: 12.5, color: t.mute }}>{price3(hi)}</Text>
      </View>
    </View>
  );
}
