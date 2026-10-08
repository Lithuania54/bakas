import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CardRulesSheet, cardValue } from '@/components/CardRulesSheet';
import { Cta, FuelIcon, Icon, Logo, Sheet, useToast } from '@/components/ui';
import { NETWORKS } from '@/data/networks';
import { ct, initials, price3, street } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/state/app';
import { F, useTheme } from '@/theme';
import { tick } from '@/lib/haptics';
import { ruleApplies, type Rule } from '@shared/pricing';

const DAYS = ['S', 'Pr', 'A', 'T', 'K', 'Pn', 'Š'], WEEK = [1, 2, 3, 4, 5, 6, 0];

/** Best discount the user can get each weekday (network wide rules only). */
function weekBest(rules: Rule[], cards: string[], today: string) {
  return WEEK.map((dow) => {
    let b: Rule | null = null;
    for (const r of rules) {
      if (!cards.includes(r.card) || r.stationFlag) continue;
      if (!ruleApplies(r, { company: NETWORKS[r.network].company }, { dow, date: today, holiday: false })) continue;
      if (!b || r.ct > b.ct) b = r;
    }
    return { dow, b };
  });
}

export default function Profile() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { data, prefs, setPrefs, user, signOut, favorites, alerts, reloadAlerts, day, priced } = useApp();
  const [rulesFor, setRulesFor] = useState<string | null>(null);
  const [sheet, setSheet] = useState<'how' | 'about' | null>(null);

  const toggleCard = (id: string) => { tick(); setPrefs({ cards: prefs.cards.includes(id) ? prefs.cards.filter((x) => x !== id) : [...prefs.cards, id] }); };
  const favStations = (data?.stations ?? []).filter((s) => favorites.has(s.id));
  const wk = data ? weekBest(data.rules, prefs.cards, day.date) : [];

  const deleteAccount = () => {
    const go = async () => {
      const { error } = await supabase.rpc('delete_my_account');
      if (error) return toast('Nepavyko ištrinti');
      await signOut();
      toast('Paskyra ištrinta');
      router.back();
    };
    if (Platform.OS === 'web') { if (window.confirm('Ištrinti paskyrą ir visus jos duomenis?')) go(); return; }
    Alert.alert('Ištrinti paskyrą?', 'Bus ištrinti tavo komentarai, mėgstamos ir pranešimai.', [
      { text: 'Atšaukti', style: 'cancel' }, { text: 'Ištrinti', style: 'destructive', onPress: go },
    ]);
  };
  const removeAlert = async (id: number) => { await supabase.from('price_alerts').delete().eq('id', id); reloadAlerts(); };

  return (
    <View style={{ flex: 1, backgroundColor: t.paper, paddingTop: insets.top }}>
      <View style={{ paddingHorizontal: 12, minHeight: 58, justifyContent: 'center' }}>
        <Pressable onPress={() => router.back()} style={s.back} accessibilityLabel="Atgal"><Icon name="down" /></Pressable>
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 48 }} showsVerticalScrollIndicator={false}>
        {user ? (
          <View style={[s.acct, { backgroundColor: t.card, borderColor: t.line }]}>
            <View style={[s.av, { backgroundColor: t.ink }]}><Text style={{ fontFamily: F.extrabold, fontSize: 18, color: t.paper }}>{initials(user.name)}</Text></View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ fontFamily: F.name, fontSize: 18, color: t.ink }}>{user.name}</Text>
              <Text numberOfLines={1} style={{ fontFamily: F.regular, fontSize: 13.5, color: t.ink2 }}>{user.email}</Text>
            </View>
            <Pressable onPress={async () => { await signOut(); toast('Atsijungei'); }} style={{ padding: 8 }}>
              <Text style={{ fontFamily: F.semibold, fontSize: 14, color: t.ink2 }}>Atsijungti</Text>
            </Pressable>
          </View>
        ) : (
          <View style={[s.guest, { borderColor: t.line }]}>
            <Text style={{ fontFamily: F.name, fontSize: 18, color: t.ink }}>Naršai kaip svečias</Text>
            <Text style={{ fontFamily: F.regular, fontSize: 14.5, color: t.ink2, marginTop: 4, marginBottom: 14 }}>Kortelės neišsaugomos.</Text>
            <Cta label="Prisijungti" onPress={() => router.push('/auth')} />
          </View>
        )}

        <Text style={[s.h, { color: t.ink }]} accessibilityRole="header">Mano kortelės</Text>
        {prefs.cards.length > 0 && (
          <View style={s.week} accessibilityLabel="Tavo didžiausia nuolaida kiekvieną savaitės dieną">
            {wk.map(({ dow, b }) => {
              const now = dow === day.dow;
              return (
                <View key={dow} style={[s.wd, now && { backgroundColor: t.ink }]}>
                  <Text style={{ fontFamily: F.semibold, fontSize: 12.5, color: now ? t.paper : t.ink2 }}>{DAYS[dow]}</Text>
                  <Text style={{ fontFamily: F.board, fontSize: 26, color: b ? (now ? t.paper : t.ink) : t.line, marginTop: 5 }}>{b ? ct(b.ct) : '0'}</Text>
                  <Text numberOfLines={1} style={{ fontFamily: F.semibold, fontSize: 10.5, color: t.mute, marginTop: 3 }}>{b ? NETWORKS[b.network].name.split(' ')[0] : ' '}</Text>
                </View>
              );
            })}
          </View>
        )}
        <View style={s.cards}>
          {(data?.cards ?? []).map((c) => {
            const on = prefs.cards.includes(c.id), v = cardValue(data?.rules ?? [], c.id), color = NETWORKS[c.network].color;
            return (
              <Pressable key={c.id} onPress={() => toggleCard(c.id)} onLongPress={() => setRulesFor(c.id)} accessibilityRole="checkbox" accessibilityState={{ checked: on }}
                accessibilityHint="Ilgai paspaudus parodomos sąlygos"
                style={[s.cc, on ? { backgroundColor: color, borderWidth: 0 } : { borderColor: t.line }]}>
                <Text style={{ fontFamily: F.semibold, fontSize: 12, color: on ? 'rgba(255,255,255,0.85)' : t.ink2 }}>{NETWORKS[c.network].name}</Text>
                <Text style={{ fontFamily: F.name, fontSize: 15, color: on ? '#fff' : t.ink2 }}>{c.name}</Text>
                <Text style={{ alignSelf: 'flex-end', fontFamily: F.board, fontSize: 28, color: on ? '#fff' : t.ink2 }}>
                  {v.upTo && <Text style={{ fontSize: 13 }}>iki </Text>}{ct(v.max)}<Text style={{ fontSize: 13 }}> ct</Text>
                </Text>
                <View style={[s.tick, on ? { backgroundColor: '#fff', borderColor: '#fff' } : { borderColor: t.line }]}>
                  {on && <Text style={{ color, fontFamily: F.extrabold, fontSize: 13, lineHeight: 15 }}>✓</Text>}
                </View>
              </Pressable>
            );
          })}
        </View>

        {user && favStations.length > 0 && (
          <>
            <Text style={[s.h, { color: t.ink }]} accessibilityRole="header">Mėgstamos</Text>
            {favStations.map((st) => {
              const pr = priced(st);
              return (
                <Pressable key={st.id} onPress={() => router.push({ pathname: '/station/[id]', params: { id: st.id } })} style={[s.row, { borderBottomColor: t.line }]}>
                  <Logo company={st.company} brand={st.brand} size={36} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 15.5, color: t.ink }}>{st.brand}</Text>
                    <Text numberOfLines={1} style={{ fontFamily: F.regular, fontSize: 13, color: t.ink2 }}>{street(st.address)}</Text>
                  </View>
                  {pr && <Text style={{ fontFamily: F.board, fontSize: 28, color: t.ink }}>{price3(pr.you)}</Text>}
                </Pressable>
              );
            })}
          </>
        )}

        {user && alerts.length > 0 && (
          <>
            <Text style={[s.h, { color: t.ink }]} accessibilityRole="header">Pranešimai</Text>
            {alerts.map((a) => {
              const st = data?.stations.find((x) => x.id === a.station_id);
              return (
                <View key={a.id} style={[s.row, { borderBottomColor: t.line }]}>
                  <FuelIcon fuel={a.fuel} size={26} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 15.5, color: t.ink }}>{st ? st.brand : `Šalia, ${a.radius_km} km`}</Text>
                    <Text numberOfLines={1} style={{ fontFamily: F.regular, fontSize: 13, color: t.ink2 }}>{st ? street(st.address) : ''}</Text>
                  </View>
                  <Text style={{ fontFamily: F.board, fontSize: 26, color: t.ink }}><Text style={{ fontSize: 14, color: t.mute }}>iki </Text>{price3(a.max_price)}</Text>
                  <Pressable onPress={() => removeAlert(a.id)} accessibilityLabel="Ištrinti pranešimą" style={{ padding: 6 }}><Icon name="close" size={16} color={t.mute} /></Pressable>
                </View>
              );
            })}
          </>
        )}

        <View style={{ marginTop: 30, borderTopWidth: 1, borderTopColor: t.line }}>
          {[['Kaip skaičiuojame tavo kainą?', () => setSheet('how')], ['Apie programėlę', () => setSheet('about')], ...(user ? [['Ištrinti paskyrą', deleteAccount]] : [])].map(([label, fn]) => (
            <Pressable key={label as string} onPress={fn as () => void} style={[s.link, { borderBottomColor: t.line }]}>
              <Text style={{ fontFamily: F.semibold, fontSize: 15.5, color: label === 'Ištrinti paskyrą' ? t.bad : t.ink }}>{label as string}</Text>
              <Icon name="chev" size={18} color={t.mute} />
            </Pressable>
          ))}
        </View>
      </ScrollView>

      <CardRulesSheet cardId={rulesFor} onClose={() => setRulesFor(null)} />
      <Sheet open={sheet !== null} onClose={() => setSheet(null)}>
        {sheet === 'how' ? (
          <>
            <Text style={{ fontFamily: F.title, fontSize: 34, color: t.ink, marginBottom: 10 }}>Kaip skaičiuojame</Text>
            {[['Kasos kaina', '1,949'], ['Tavo nuolaida', '0,100'], ['Tavo kaina', '1,849']].map(([l, v], i) => (
              <View key={l} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 13, borderTopWidth: 1, borderTopColor: t.line }}>
                <Text style={{ fontFamily: i === 2 ? F.extrabold : F.semibold, fontSize: 16, color: t.ink }}>{l}</Text>
                <View style={i === 2 ? { backgroundColor: t.sun, borderRadius: 9, paddingHorizontal: 8 } : undefined}>
                  <Text style={{ fontFamily: F.board, fontSize: 30, color: i === 2 ? t.sunInk : t.ink }}>{v}</Text>
                </View>
              </View>
            ))}
          </>
        ) : (
          <>
            <Text style={{ fontFamily: F.title, fontSize: 34, color: t.ink, marginBottom: 10 }}>bakas. 0.8</Text>
            <Text style={{ fontFamily: F.regular, fontSize: 13.5, color: t.ink2 }}>Žemėlapis © OpenStreetMap bendraautoriai, OpenFreeMap, OpenMapTiles.</Text>
          </>
        )}
      </Sheet>
    </View>
  );
}

const s = StyleSheet.create({
  back: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  acct: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 20, borderWidth: 1, marginTop: 4, marginBottom: 30 },
  av: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  guest: { padding: 18, borderRadius: 20, borderWidth: 1.5, borderStyle: 'dashed', marginTop: 4, marginBottom: 30 },
  h: { fontFamily: F.title, fontSize: 30, lineHeight: 32, marginTop: 6, marginBottom: 14 },
  week: { flexDirection: 'row', gap: 4, marginBottom: 22 },
  wd: { flex: 1, alignItems: 'center', paddingTop: 10, paddingBottom: 8, borderRadius: 12 },
  cards: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 30 },
  cc: { width: '48.4%', aspectRatio: 1.58, borderRadius: 16, padding: 12, justifyContent: 'space-between', borderWidth: 1.5, borderStyle: 'dashed' },
  tick: { position: 'absolute', top: 10, right: 10, width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, borderBottomWidth: 1 },
  link: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 16, borderBottomWidth: 1 },
});
