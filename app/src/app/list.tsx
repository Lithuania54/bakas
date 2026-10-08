import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RadiusSheet } from '@/components/RadiusSheet';
import { FuelIcon, Icon, Logo } from '@/components/ui';
import { km, price3, street } from '@/lib/format';
import { useApp } from '@/state/app';
import { F, useTheme } from '@/theme';

type Sort = 'kaina' | 'arti' | 'megstamos';

export default function List() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const app = useApp();
  const { prefs, favorites, user, nearby, refresh } = app;
  const [pulling, setPulling] = useState(false);
  const pull = async () => { setPulling(true); await refresh(); setPulling(false); };
  const [sort, setSort] = useState<Sort>('kaina');
  const [radiusOpen, setRadiusOpen] = useState(false);

  const rows = useMemo(() => {
    const l = nearby(sort === 'megstamos' ? 10000 : prefs.radius);
    // equal prices: the nearer station first
    const byPrice = (a: typeof l[number], b: typeof l[number]) => a.you - b.you || a.dist - b.dist;
    if (sort === 'megstamos') return l.filter((x) => favorites.has(x.s.id)).sort(byPrice);
    return l.sort(sort === 'kaina' ? byPrice : (a, b) => a.dist - b.dist);
  }, [nearby, sort, prefs.radius, favorites]);

  const tab = (k: Sort, label: string) => (
    <Pressable onPress={() => setSort(k)} accessibilityRole="tab" accessibilityState={{ selected: sort === k }} style={{ paddingVertical: 8, paddingHorizontal: 6 }}>
      <Text style={{ fontFamily: F.semibold, fontSize: 14.5, color: sort === k ? t.ink : t.mute, textDecorationLine: sort === k ? 'underline' : 'none', textDecorationColor: t.sun }}>{label}</Text>
    </Pressable>
  );

  return (
    <View style={{ flex: 1, backgroundColor: t.paper, paddingTop: insets.top }}>
      <View style={s.head}>
        <Pressable onPress={() => router.back()} style={s.back} accessibilityLabel="Atgal"><Icon name="down" /></Pressable>
        <Pressable onPress={() => setRadiusOpen(true)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 4 }} accessibilityLabel="Paieškos spindulys">
          <FuelIcon fuel={prefs.fuel} size={24} />
          <Text style={{ fontFamily: F.name, fontSize: 17, color: t.ink }}>{sort === 'megstamos' ? 'Mėgstamos' : `${prefs.radius} km`}</Text>
          {sort !== 'megstamos' && <Icon name="down" size={16} color={t.mute} />}
        </Pressable>
        <View style={{ flex: 1 }} />
        {tab('kaina', 'Pigiausios')}{tab('arti', 'Arčiausios')}{user && tab('megstamos', '★')}
      </View>
      <FlatList
        data={rows}
        keyExtractor={(x) => x.s.id}
        refreshing={pulling}
        onRefresh={pull}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 40 }}
        ListEmptyComponent={<Text style={{ fontFamily: F.regular, fontSize: 15.5, color: t.ink2, marginTop: 24 }}>{sort === 'megstamos' ? 'Pažymėk degalinę žvaigždute.' : `Per ${prefs.radius} km degalinių nėra.`}</Text>}
        renderItem={({ item: x, index }) => {
          const first = index === 0 && sort !== 'arti';
          return (
            <Pressable onPress={() => router.push({ pathname: '/station/[id]', params: { id: x.s.id } })} style={[s.row, { borderBottomColor: t.line }]}
              accessibilityLabel={`${x.s.brand}, ${km(x.dist)}, ${price3(x.you)} eurų`}>
              <Logo company={x.s.company} brand={x.s.brand} size={40} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 16, color: t.ink }}>{x.s.brand}</Text>
                <Text numberOfLines={1} style={{ fontFamily: F.regular, fontSize: 13, color: t.ink2, marginTop: 2 }}>{km(x.dist)} · {street(x.s.address)}</Text>
              </View>
              <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 8 }, first && { backgroundColor: t.sun, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4 }]}>
                {x.discount && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: first ? t.sunInk : t.sun }} />}
                <Text style={{ fontFamily: F.board, fontSize: 34, color: first ? t.sunInk : t.ink }}>{price3(x.you)}</Text>
              </View>
            </Pressable>
          );
        }}
      />
      <RadiusSheet open={radiusOpen} onClose={() => setRadiusOpen(false)} />
    </View>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, minHeight: 58 },
  back: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, borderBottomWidth: 1 },
});
