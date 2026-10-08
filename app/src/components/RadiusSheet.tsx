import { Pressable, Text, View } from 'react-native';

import { haversineKm } from '@shared/pricing';
import { useApp } from '@/state/app';
import { F, useTheme } from '@/theme';
import { Check, Sheet } from './ui';

const RADII = [3, 5, 10, 25, 50];

export function RadiusSheet({ open, onClose, onPicked }: { open: boolean; onClose: () => void; onPicked?: () => void }) {
  const t = useTheme();
  const { data, prefs, setPrefs, place } = useApp();
  return (
    <Sheet open={open} onClose={onClose}>
      <Text style={{ fontFamily: F.title, fontSize: 34, color: t.ink, marginBottom: 8 }}>Kaip toli važiuotum?</Text>
      {RADII.map((r) => {
        const n = data?.stations.filter((s) => s.p[prefs.fuel] && haversineKm(place.lat, place.lon, s.lat, s.lon) <= r).length ?? 0;
        return (
          <Pressable key={r} onPress={() => { setPrefs({ radius: r }); onPicked?.(); onClose(); }} accessibilityRole="radio" accessibilityState={{ checked: prefs.radius === r }}
            style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 15, borderTopWidth: 1, borderTopColor: t.line }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.name, fontSize: 19, color: t.ink }}>{r} km</Text>
              <Text style={{ fontFamily: F.regular, fontSize: 13.5, color: t.ink2, marginTop: 2 }}>{n} degalinės</Text>
            </View>
            <Check on={prefs.radius === r} />
          </Pressable>
        );
      })}
    </Sheet>
  );
}
