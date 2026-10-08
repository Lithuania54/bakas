import { Text, View } from 'react-native';

import { NETWORKS } from '@/data/networks';
import { ct } from '@/lib/format';
import { useApp } from '@/state/app';
import { F, useTheme } from '@/theme';
import { Sheet } from './ui';

/** One row per rule: when it applies and how much. */
export function CardRulesSheet({ cardId, onClose }: { cardId: string | null; onClose: () => void }) {
  const t = useTheme();
  const { data } = useApp();
  const card = data?.cards.find((c) => c.id === cardId);
  const rules = data?.rules.filter((r) => r.card === cardId) ?? [];
  return (
    <Sheet open={!!card} onClose={onClose}>
      {card && (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 }}>
            <MiniCard color={NETWORKS[card.network].color} />
            <Text style={{ fontFamily: F.title, fontSize: 34, color: t.ink, flexShrink: 1 }}>{card.name}</Text>
          </View>
          {rules.map((r) => (
            <View key={r.id} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 13, borderTopWidth: 1, borderTopColor: t.line }}>
              <Text style={{ flex: 1, fontFamily: F.semibold, fontSize: 16, color: t.ink }}>
                {r.label}{!r.verified && <Text style={{ color: t.sun }}>  ●</Text>}
              </Text>
              <Text style={{ fontFamily: F.board, fontSize: 30, color: t.ink }}>{ct(r.ct)}<Text style={{ fontSize: 14, color: t.mute }}> ct</Text></Text>
            </View>
          ))}
        </>
      )}
    </Sheet>
  );
}

export function MiniCard({ color }: { color: string }) {
  return (
    <View style={{ width: 48, height: 31, borderRadius: 7, backgroundColor: color, overflow: 'hidden' }}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: 7, height: 5, backgroundColor: 'rgba(0,0,0,0.28)' }} />
      <View style={{ position: 'absolute', left: 6, bottom: 6, width: 10, height: 7, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.75)' }} />
    </View>
  );
}

/** "10 ct" or "iki 10 ct" when the amount depends on the day or station. */
export function cardValue(rules: { card: string; ct: number }[], cardId: string) {
  const v = rules.filter((r) => r.card === cardId).map((r) => r.ct);
  if (!v.length) return { upTo: false, max: 0 };
  const max = Math.max(...v);
  return { upTo: Math.min(...v) < max, max };
}
