import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AlertSheet } from '@/components/AlertSheet';
import { Comments } from '@/components/Comments';
import { PriceHistory } from '@/components/PriceHistory';
import { Chip, Cta, FuelIcon, Icon, Logo, useToast } from '@/components/ui';
import { FUEL_NAME } from '@/data/networks';
import { city, ct, km, price3, street } from '@/lib/format';
import { navUrl } from '@/lib/nav';
import { useApp } from '@/state/app';
import { F, useTheme } from '@/theme';
import { FUELS, haversineKm, type Fuel } from '@shared/pricing';

export default function StationScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, prefs, priced, place, user, favorites, toggleFavorite, alerts } = useApp();
  const s = data?.stations.find((x) => x.id === id);
  const [fuel, setFuel] = useState<Fuel>(prefs.fuel);
  const [alertOpen, setAlertOpen] = useState(false);

  const all = useMemo(() => (data?.stations.map((x) => x.p[fuel]).filter((v): v is number => !!v) ?? []).sort((a, b) => a - b), [data, fuel]);
  if (!s) {
    return (
      <View style={{ flex: 1, backgroundColor: t.paper, paddingTop: insets.top + 60, paddingHorizontal: 20 }}>
        <Text style={{ fontFamily: F.title, fontSize: 34, color: t.ink }}>Degalinė nerasta</Text>
      </View>
    );
  }
  const p = priced(s, fuel);
  const fav = favorites.has(s.id);
  const alert = alerts.find((a) => a.active && a.station_id === s.id && a.fuel === fuel);
  const lo = all[0] ?? 0, hi = all[all.length - 1] ?? 1;
  const cheaper = p ? Math.min(99, Math.floor((all.filter((v) => v > p.you).length / Math.max(1, all.length)) * 100)) : 0;
  const pos = p ? Math.max(0, Math.min(100, ((p.you - lo) / (hi - lo || 1)) * 100)) : 0;
  const cardName = p?.discount ? data?.cards.find((c) => c.id === p.discount!.rule.card)?.name : null;

  const needLogin = (msg: string) => { toast(msg); router.push('/auth'); };

  return (
    <View style={{ flex: 1, backgroundColor: t.paper, paddingTop: insets.top }}>
      <View style={s2.head}>
        <Pressable onPress={() => router.back()} style={s2.icon} accessibilityLabel="Atgal"><Icon name="down" /></Pressable>
        <View style={{ flex: 1 }} />
        <Pressable onPress={() => (user ? toggleFavorite(s.id) : needLogin('Prisijunk ir išsaugok mėgstamas'))} style={s2.icon}
          accessibilityLabel={fav ? 'Pašalinti iš mėgstamų' : 'Į mėgstamas'} accessibilityState={{ selected: fav }}>
          <Icon name="star" color={fav ? t.ink : t.ink2} fill={fav ? t.sun : 'none'} />
        </Pressable>
        <Pressable onPress={() => (!user ? needLogin('Prisijunk ir gauk pranešimus') : p ? setAlertOpen(true) : null)} style={s2.icon}
          accessibilityLabel={alert ? `Pranešimas, kai ${price3(alert.max_price)}` : 'Pranešti, kai pigiau'} accessibilityState={{ selected: !!alert }}>
          <Icon name="bell" color={alert ? t.ink : t.ink2} fill={alert ? t.sun : 'none'} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 48 }} showsVerticalScrollIndicator={false}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Logo company={s.company} brand={s.brand} size={36} />
          <Text style={{ fontFamily: F.semibold, fontSize: 15, color: t.ink2, flexShrink: 1 }} numberOfLines={1}>{s.brand}</Text>
        </View>
        <Text style={{ fontFamily: F.title, fontSize: 44, lineHeight: 46, color: t.ink, marginTop: 14 }} accessibilityRole="header">{street(s.address)}</Text>
        <Text style={{ fontFamily: F.regular, fontSize: 15, color: t.ink2 }}>{city(s.address)} · {km(haversineKm(place.lat, place.lon, s.lat, s.lon))}</Text>

        {p ? (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6, marginTop: 22, marginBottom: 10 }}>
              <Text style={{ fontFamily: F.board, fontSize: 132, lineHeight: 128, color: t.ink }} accessibilityLabel={`${price3(p.you)} eurų už litrą`}>{price3(p.you)}</Text>
              <Text style={{ fontFamily: F.board, fontSize: 30, color: t.mute, marginBottom: 14 }}>€/l</Text>
            </View>
            {p.discount && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <Text style={{ fontFamily: F.regular, fontSize: 15, color: t.mute, textDecorationLine: 'line-through' }}>{price3(p.cash)}</Text>
                <Chip text={`−${ct(p.discount.ct)} ct`} />
                <Text style={{ fontFamily: F.regular, fontSize: 15, color: t.ink2 }}>{cardName}</Text>
              </View>
            )}
          </>
        ) : (
          <Text style={{ fontFamily: F.regular, fontSize: 15.5, color: t.ink2, marginTop: 20 }}>Čia {FUEL_NAME[fuel].toLowerCase()} nėra.</Text>
        )}

        <View style={[s2.fuels, { borderColor: t.line }]} accessibilityRole="radiogroup">
          {FUELS.map((f, i) => {
            const q = priced(s, f), on = f === fuel;
            return (
              <Pressable key={f} onPress={() => setFuel(f)} accessibilityRole="radio" accessibilityState={{ checked: on }}
                style={[s2.fuelCell, i > 0 && { borderLeftWidth: 1, borderLeftColor: t.line, paddingLeft: 14 }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <FuelIcon fuel={f} size={18} color={on ? t.ink : t.mute} />
                  <Text style={{ fontFamily: F.semibold, fontSize: 13.5, color: on ? t.ink : t.ink2 }}>{FUEL_NAME[f]}</Text>
                </View>
                {q ? <Text style={{ fontFamily: F.board, fontSize: 30, color: on ? t.ink : t.mute, marginTop: 8 }}>{price3(q.you)}</Text>
                   : <Text style={{ fontFamily: F.semibold, fontSize: 15, color: t.mute, marginTop: 14 }}>nėra</Text>}
              </Pressable>
            );
          })}
        </View>

        {p && (
          <>
            <PriceHistory stationId={s.id} fuel={fuel} />
            <View style={{ marginBottom: 26 }}>
              <Text style={{ fontFamily: F.regular, fontSize: 15, color: t.ink, marginBottom: 12 }}>
                {cheaper >= 50 ? 'Pigiau nei ' : 'Brangiau nei '}<Text style={{ fontFamily: F.extrabold }}>{cheaper >= 50 ? cheaper : 100 - cheaper} %</Text> Lietuvos degalinių
              </Text>
              <View style={{ height: 6, borderRadius: 3, backgroundColor: t.line }}>
                <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${pos}%`, borderRadius: 3, backgroundColor: t.ink }} />
                <View style={[s2.knob, { left: `${pos}%`, backgroundColor: t.sun, borderColor: t.paper }]} />
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
                <Text style={{ fontFamily: F.regular, fontSize: 12.5, color: t.mute }}>{price3(lo)}</Text>
                <Text style={{ fontFamily: F.regular, fontSize: 12.5, color: t.mute }}>{price3(hi)}</Text>
              </View>
            </View>
            <Cta label={`Vesti · ${km(haversineKm(place.lat, place.lon, s.lat, s.lon))}`} sun onPress={() => Linking.openURL(navUrl(s))} />
          </>
        )}

        <Comments stationId={s.id} />
      </ScrollView>

      {p && <AlertSheet open={alertOpen} onClose={() => setAlertOpen(false)} stationId={s.id} fuel={fuel} current={p.you} />}
    </View>
  );
}

const s2 = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, minHeight: 58 },
  icon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  fuels: { flexDirection: 'row', borderTopWidth: 1, borderBottomWidth: 1, marginVertical: 24 },
  fuelCell: { flex: 1, paddingTop: 14, paddingBottom: 12 },
  knob: { position: 'absolute', top: -6, width: 18, height: 18, marginLeft: -9, borderRadius: 9, borderWidth: 3 },
});
