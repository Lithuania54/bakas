import { Redirect, router } from 'expo-router';
import { memo, useCallback, useMemo, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import MapDom, { type MapPin } from '@/components/MapDom';
import { RadiusSheet } from '@/components/RadiusSheet';
import { Chip, FuelIcon, Icon, Logo, T, useToast } from '@/components/ui';
import { initials, km, price3, street, ct } from '@/lib/format';
import { navUrl } from '@/lib/nav';
import { useApp } from '@/state/app';
import { F, useTheme } from '@/theme';
import { tick } from '@/lib/haptics';
import { FUELS, haversineKm, type Fuel } from '@shared/pricing';

// On iOS and Android the map lives in a web view and every re-render resends all of its props, so it only
// re-renders when one of them really changes.
const Map = memo(MapDom);
const MAP_DOM = { style: StyleSheet.absoluteFill, scrollEnabled: false, bounces: false, overScrollMode: 'never' } as never;

export default function Home() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const app = useApp();
  const { data, prefs, setPrefs, place, best, user, dataError, nearby, priced } = app;
  const [focus, setFocus] = useState<string | null>(null);
  const [radiusOpen, setRadiusOpen] = useState(false);
  const [cardH, setCardH] = useState(170);
  const [nudge, setNudge] = useState(0);
  const reframe = () => setNudge((k) => k + 1);

  const list = useMemo(() => nearby(), [nearby]);
  const shown = useMemo(() => {
    if (focus && data) {
      const s = data.stations.find((x) => x.id === focus);
      const pr = s && priced(s);
      if (s && pr) return { s, ...pr, dist: haversineKm(place.lat, place.lon, s.lat, s.lon) };
    }
    return best;
  }, [focus, data, priced, place, best]);

  // pins for every station that sells the chosen fuel; the five cheapest in range are highlighted
  const pins = useMemo<MapPin[]>(() => {
    if (!data) return [];
    const top = new Set([...list].sort((a, b) => a.you - b.you || a.dist - b.dist).slice(0, 5).map((x) => x.s.id));
    const out: MapPin[] = [];
    for (const s of data.stations) {
      const pr = priced(s);
      if (!pr) continue;
      out.push({ id: s.id, lat: s.lat, lon: s.lon, k: pr.you, label: price3(pr.you), disc: !!pr.discount, top: top.has(s.id), co: s.company, ini: initials(s.brand) });
    }
    return out;
  }, [data, priced, list]);

  // the map refits whenever the question changes: fuel, cards, radius, location, a fresh best answer or a tap
  const frameKey = `${nudge}|${prefs.fuel}|${prefs.radius}|${place.lat}|${place.lon}|${best?.s.id ?? ''}`;
  const frame = useMemo(() => (shown && !focus ? {
    key: frameKey, a: [place.lon, place.lat] as [number, number], b: [shown.s.lon, shown.s.lat] as [number, number],
    top: insets.top + 100, bottom: cardH + 90,
  } : null), [frameKey, focus]); // eslint-disable-line react-hooks/exhaustive-deps

  const me = useMemo(() => ({ lat: place.lat, lon: place.lon }), [place.lat, place.lon]);
  const openStation = useCallback((id: string) => { setFocus(id); router.push({ pathname: '/station/[id]', params: { id } }); }, []);

  if (!prefs.onboarded) return <Redirect href="/onboarding" />;

  const avg = list.length ? list.reduce((a, y) => a + y.cash, 0) / list.length : 0;
  const diff = shown ? (avg - shown.you) * 100 : 0;

  const locate = async () => {
    const ok = await app.locate(true);
    if (!ok) toast('Leisk naudoti vietą arba pasirink miestą paieškoje');
    setFocus(null);
    reframe();
  };

  return (
    <View style={{ flex: 1, backgroundColor: t.paper }}>
      <Map pins={pins} me={me} selectedId={shown?.s.id ?? null} frame={frame} dark={t.dark} onPick={openStation} dom={MAP_DOM} />

      {/* top bar */}
      <View style={[s.top, { top: insets.top + 12 }]} pointerEvents="box-none">
        <Text style={[s.mark, { color: t.ink, textShadowColor: t.paper }]} accessibilityRole="header">bakas<Text style={{ color: t.sun }}>.</Text></Text>
        <View style={[s.fuel, { backgroundColor: t.ink }]} accessibilityRole="radiogroup" accessibilityLabel="Degalai">
          {FUELS.map((f: Fuel) => {
            const on = prefs.fuel === f;
            return (
              <Pressable key={f} onPress={() => { tick(); setFocus(null); setPrefs({ fuel: f }); }} accessibilityRole="radio" accessibilityState={{ checked: on }}
                style={[s.fuelBtn, on && { backgroundColor: t.paper }]}>
                <FuelIcon fuel={f} size={28} color={on ? t.ink : t.mute} />
              </Pressable>
            );
          })}
        </View>
        <Pressable onPress={() => router.push('/profile')} accessibilityLabel="Profilis ir kortelės" style={[s.sq, { backgroundColor: t.card, borderColor: t.line }]}>
          {user ? (
            <View style={[s.ini, { backgroundColor: t.ink }]}><Text style={{ fontFamily: F.extrabold, fontSize: 12.5, color: t.paper }}>{initials(user.name)}</Text></View>
          ) : <Icon name="user" />}
          {prefs.cards.length > 0 && <View style={[s.badge, { backgroundColor: t.sun }]}><Text style={{ fontFamily: F.extrabold, fontSize: 11, color: t.sunInk }}>{prefs.cards.length}</Text></View>}
        </Pressable>
      </View>

      {/* controls */}
      <View style={[s.ctrls, { bottom: insets.bottom + cardH + 24 }]} pointerEvents="box-none">
        <Pressable onPress={() => router.push('/list')} style={[s.ctrl, { backgroundColor: t.card, borderColor: t.line }]}>
          <Icon name="list" size={18} /><Text style={[s.ctrlTx, { color: t.ink }]}>Visos {list.length}</Text>
        </Pressable>
        <Pressable onPress={() => setRadiusOpen(true)} accessibilityLabel="Paieškos spindulys" style={[s.ctrl, { backgroundColor: t.card, borderColor: t.line }]}>
          <Icon name="ring" size={18} /><Text style={[s.ctrlTx, { color: t.ink }]}>{prefs.radius} km</Text>
        </Pressable>
        <View style={{ flex: 1 }} />
        <Pressable onPress={() => router.push('/search')} accessibilityLabel="Ieškoti miesto ar degalinės" style={[s.ctrl, s.ctrlSq, { backgroundColor: t.card, borderColor: t.line }]}><Icon name="search" size={19} /></Pressable>
        <Pressable onPress={locate} accessibilityLabel="Mano vieta" style={[s.ctrl, s.ctrlSq, { backgroundColor: t.card, borderColor: t.line }]}><Icon name="locate" size={19} /></Pressable>
      </View>

      {/* the one answer */}
      <View onLayout={(e) => setCardH(e.nativeEvent.layout.height)} style={[s.pick, { bottom: insets.bottom + 12, backgroundColor: t.card, borderColor: t.line }]}>
        {focus && (
          <Pressable onPress={() => { setFocus(null); reframe(); }} accessibilityLabel="Rodyti geriausią" style={[s.x, { backgroundColor: t.card, borderColor: t.line }]}>
            <Icon name="close" size={14} stroke={2.2} />
          </Pressable>
        )}
        {shown ? (
          <>
            <Pressable onPress={() => router.push({ pathname: '/station/[id]', params: { id: shown.s.id } })} style={s.main}
              accessibilityLabel={`${shown.s.brand}, ${price3(shown.you)} eurų už litrą`}>
              <Logo company={shown.s.company} brand={shown.s.brand} size={42} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text numberOfLines={1} style={{ fontFamily: F.name, fontSize: 20, color: t.ink }}>{shown.s.brand}</Text>
                <Text numberOfLines={1} style={{ fontFamily: F.regular, fontSize: 14, color: t.ink2, marginTop: 3 }}>{street(shown.s.address)} · {km(shown.dist)}</Text>
              </View>
              <Text style={{ fontFamily: F.board, fontSize: 46, color: t.ink, lineHeight: 48 }}>{price3(shown.you)}<Text style={{ fontSize: 20, color: t.mute }}>€</Text></Text>
            </Pressable>
            <View style={[s.acts, { borderTopColor: t.line }]}>
              <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 0 }}>
                {shown.discount ? (
                  <>
                    <Chip text={`−${ct(shown.discount.ct)} ct`} />
                    <T kind="mute" numberOfLines={1} style={{ flexShrink: 1 }}>{data?.cards.find((c) => c.id === shown.discount!.rule.card)?.name}</T>
                  </>
                ) : (
                  <T kind="mute" numberOfLines={1}>
                    {diff >= 0.5 ? `${ct(Number(diff.toFixed(1)))} ct/l pigiau nei vidutiniškai` : diff <= -0.5 ? `${ct(Number((-diff).toFixed(1)))} ct/l brangiau nei vidutiniškai` : 'Vidutinė kaina šalia'}
                  </T>
                )}
              </View>
              <Pressable onPress={() => Linking.openURL(navUrl(shown.s))} style={[s.go, { backgroundColor: t.sun }]} accessibilityRole="link">
                <Text style={{ fontFamily: F.extrabold, fontSize: 15, color: t.sunInk }}>Vesti</Text>
                <Icon name="arrow" size={17} color={t.sunInk} stroke={2.4} />
              </Pressable>
            </View>
          </>
        ) : (
          <Pressable onPress={() => (data ? setRadiusOpen(true) : app.refresh())} style={[s.main, { minHeight: 74 }]}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.name, fontSize: 20, color: t.ink }}>
                {!data ? (dataError ? 'Nepavyko gauti kainų' : 'Kraunamos kainos') : `Per ${prefs.radius} km degalinių nėra`}
              </Text>
              <T kind="mute">{!data ? (dataError ? 'Paspausk ir bandyk dar kartą' : ' ') : 'Paspausk ir padidink spindulį'}</T>
            </View>
          </Pressable>
        )}
      </View>

      <RadiusSheet open={radiusOpen} onClose={() => setRadiusOpen(false)} onPicked={() => setFocus(null)} />
    </View>
  );
}

const s = StyleSheet.create({
  top: { position: 'absolute', left: 12, right: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  mark: { fontFamily: F.title, fontSize: 30, paddingHorizontal: 4, textShadowRadius: 10, textShadowOffset: { width: 0, height: 0 } },
  fuel: { marginLeft: 'auto', flexDirection: 'row', borderRadius: 14, padding: 3, gap: 2 },
  fuelBtn: { width: 46, height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  sq: { width: 44, height: 44, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  ini: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -5, right: -5, minWidth: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  ctrls: { position: 'absolute', left: 12, right: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  ctrl: { height: 42, paddingLeft: 12, paddingRight: 14, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, flexDirection: 'row', alignItems: 'center', gap: 7, shadowColor: '#000', shadowOpacity: 0.07, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  ctrlSq: { width: 42, paddingLeft: 0, paddingRight: 0, justifyContent: 'center' },
  ctrlTx: { fontFamily: F.semibold, fontSize: 14.5 },
  pick: { position: 'absolute', left: 12, right: 12, borderRadius: 24, borderWidth: StyleSheet.hairlineWidth, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 24, shadowOffset: { width: 0, height: 14 }, elevation: 8 },
  main: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 14 },
  acts: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingRight: 10, paddingLeft: 16, borderTopWidth: StyleSheet.hairlineWidth },
  go: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingLeft: 18, paddingRight: 14, borderRadius: 999 },
  x: { position: 'absolute', zIndex: 2, top: -14, right: 16, width: 28, height: 28, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
});
