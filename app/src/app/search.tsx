import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, Logo } from '@/components/ui';
import { city, price3, street } from '@/lib/format';
import { useApp } from '@/state/app';
import { F, useTheme } from '@/theme';

const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Offline search over the stations we already have: cities (by station address) and stations. */
export default function Search() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { data, setPlace, priced, place } = useApp();
  const [q, setQ] = useState('');

  const cities = useMemo(() => {
    const m = new Map<string, { n: number; lat: number; lon: number }>();
    for (const s of data?.stations ?? []) {
      const c = city(s.address);
      const e = m.get(c) ?? { n: 0, lat: 0, lon: 0 };
      e.n++; e.lat += s.lat; e.lon += s.lon; m.set(c, e);
    }
    return [...m.entries()].map(([name, e]) => ({ name, n: e.n, lat: e.lat / e.n, lon: e.lon / e.n })).sort((a, b) => b.n - a.n);
  }, [data]);

  const results = useMemo(() => {
    const f = fold(q.trim());
    if (f.length < 2) return cities.slice(0, 12).map((c) => ({ kind: 'city' as const, ...c }));
    const cs = cities.filter((c) => fold(c.name).startsWith(f)).slice(0, 5).map((c) => ({ kind: 'city' as const, ...c }));
    const ss = (data?.stations ?? []).filter((s) => fold(`${s.brand} ${s.address}`).includes(f)).slice(0, 25).map((s) => ({ kind: 'station' as const, s }));
    return [...cs, ...ss];
  }, [q, cities, data]);

  return (
    <View style={{ flex: 1, backgroundColor: t.paper, paddingTop: insets.top }}>
      <View style={s.head}>
        <Pressable onPress={() => router.back()} style={s.back} accessibilityLabel="Atgal"><Icon name="down" /></Pressable>
        <View style={[s.box, { backgroundColor: t.card, borderColor: t.line }]}>
          <Icon name="search" size={19} color={t.mute} />
          <TextInput autoFocus value={q} onChangeText={setQ} placeholder="Miestas, gatvė ar degalinė" placeholderTextColor={t.mute}
            style={{ flex: 1, fontFamily: F.regular, fontSize: 16, color: t.ink, paddingVertical: 0 }} accessibilityLabel="Paieška" returnKeyType="search" />
        </View>
      </View>
      <FlatList
        data={results}
        keyboardShouldPersistTaps="handled"
        keyExtractor={(r) => (r.kind === 'city' ? `c:${r.name}` : `s:${r.s.id}`)}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 40 }}
        renderItem={({ item: r }) => r.kind === 'city' ? (
          <Pressable onPress={() => { setPlace({ lat: r.lat, lon: r.lon, label: r.name, source: 'manual' }); router.back(); }} style={[s.row, { borderBottomColor: t.line }]}>
            <View style={[s.pinIco, { backgroundColor: t.soft }]}><Icon name="ring" size={18} color={t.ink2} /></View>
            <Text style={{ flex: 1, fontFamily: F.name, fontSize: 18, color: t.ink }}>{r.name}</Text>
            <Text style={{ fontFamily: F.regular, fontSize: 13.5, color: place.label === r.name ? t.ink : t.mute }}>{r.n}</Text>
          </Pressable>
        ) : (
          <Pressable onPress={() => router.replace({ pathname: '/station/[id]', params: { id: r.s.id } })} style={[s.row, { borderBottomColor: t.line }]}>
            <Logo company={r.s.company} brand={r.s.brand} size={36} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 15.5, color: t.ink }}>{r.s.brand}</Text>
              <Text numberOfLines={1} style={{ fontFamily: F.regular, fontSize: 13, color: t.ink2 }}>{city(r.s.address)}, {street(r.s.address)}</Text>
            </View>
            {priced(r.s) && <Text style={{ fontFamily: F.board, fontSize: 26, color: t.ink }}>{price3(priced(r.s)!.you)}</Text>}
          </Pressable>
        )}
      />
    </View>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingRight: 20, minHeight: 58 },
  back: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  box: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, height: 46, borderRadius: 14, borderWidth: 1, paddingHorizontal: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, borderBottomWidth: 1 },
  pinIco: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
});
