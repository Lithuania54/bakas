import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CardRulesSheet, cardValue, MiniCard } from '@/components/CardRulesSheet';
import { Check, Cta, FuelIcon, Icon, Logo } from '@/components/ui';
import { NETWORK_ORDER, NETWORKS } from '@/data/networks';
import { ct, price3 } from '@/lib/format';
import { useApp } from '@/state/app';
import { F, useTheme } from '@/theme';
import { tick } from '@/lib/haptics';
import { FUELS, type Fuel, type Network } from '@shared/pricing';

const HERO = { light: require('../../assets/images/hero-light.webp'), dark: require('../../assets/images/hero-dark.webp') };

export default function Onboarding() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { data, prefs, setPrefs, user } = useApp();
  const params = useLocalSearchParams<{ step?: string }>();
  const [step, setStep] = useState(Number(params.step ?? 0));
  const [nets, setNets] = useState<Set<Network>>(new Set());
  const [rulesFor, setRulesFor] = useState<string | null>(null);
  // coming back from the auth sheet with ?step=1 jumps ahead (adjusting state during render, no effect needed)
  const [seenStep, setSeenStep] = useState(params.step);
  if (params.step !== seenStep) { setSeenStep(params.step); if (params.step) setStep(Number(params.step)); }

  const finish = () => { setPrefs({ onboarded: true }); router.replace('/'); };
  const next = () => {
    if (step === 0) return router.push({ pathname: '/auth', params: { from: 'onboarding' } });
    if (step < 3) setStep(step + 1); else finish();
  };
  // a returning account that already finished onboarding goes straight to the map
  useEffect(() => { if (user && prefs.onboarded) router.replace('/'); }, [user, prefs.onboarded]);

  const avg = (f: Fuel) => {
    const v = data?.stations.map((s) => s.p[f]).filter((x): x is number => !!x) ?? [];
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
  };
  // every card is listed; the networks picked on the previous step come first
  const cards = [...(data?.cards ?? [])].sort((a, b) => Number(nets.has(b.network)) - Number(nets.has(a.network)));
  const toggleCard = (id: string) => { tick(); setPrefs({ cards: prefs.cards.includes(id) ? prefs.cards.filter((x) => x !== id) : [...prefs.cards, id] }); };

  return (
    <View style={{ flex: 1, backgroundColor: t.paper, paddingTop: insets.top }}>
      {step > 0 && (
        <View style={s.topbar}>
          <Pressable onPress={() => setStep(step - 1)} style={s.back} accessibilityLabel="Atgal"><Icon name="back" /></Pressable>
          <View style={s.prog} accessibilityLabel={`Klausimas ${step} iš 3`}>
            {[1, 2, 3].map((i) => <View key={i} style={[s.progI, { backgroundColor: i <= step ? t.ink : t.line }]} />)}
          </View>
          <Pressable onPress={finish} style={{ padding: 8 }}><Text style={{ fontFamily: F.semibold, fontSize: 14.5, color: t.mute }}>Praleisti</Text></Pressable>
        </View>
      )}

      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 20, paddingBottom: 20 }} showsVerticalScrollIndicator={false}>
        {step === 0 && (
          <View style={{ flex: 1, justifyContent: 'flex-end' }}>
            <Text style={[s.bigMark, { color: t.ink }]}>bakas<Text style={{ color: t.sun }}>.</Text></Text>
            <View style={{ flex: 1, justifyContent: 'center', marginHorizontal: -20 }}>
              <Image source={t.dark ? HERO.dark : HERO.light} style={{ width: '100%', aspectRatio: 375 / 293 }} contentFit="contain" accessible={false} />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 14, marginBottom: 22 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <Text style={{ fontFamily: F.board, fontSize: 38, color: t.mute, textDecorationLine: 'line-through' }}>1,949</Text>
              <View style={{ backgroundColor: t.sun, borderRadius: 12, paddingHorizontal: 8 }}>
                <Text style={{ fontFamily: F.board, fontSize: 74, color: t.sunInk, lineHeight: 80 }}>1,849</Text>
              </View>
            </View>
            <Text style={[s.title, { color: t.ink, fontSize: 42, lineHeight: 42 }]} accessibilityRole="header">Pilk pigiau, važiuok toliau.</Text>
          </View>
        )}

        {step === 1 && (
          <View>
            <Text style={[s.title, { color: t.ink }]} accessibilityRole="header">Ką pili?</Text>
            <View style={[s.opts, { borderTopColor: t.line }]}>
              {FUELS.map((f) => {
                const on = prefs.fuel === f, a = avg(f);
                return (
                  <Pressable key={f} onPress={() => { tick(); setPrefs({ fuel: f }); setTimeout(() => setStep(2), 260); }} accessibilityRole="radio" accessibilityState={{ checked: on }} style={[s.opt, { borderBottomColor: t.line }]}>
                    <FuelIcon fuel={f} size={32} />
                    <Text style={[s.optName, { color: t.ink }]}>{f === 'benzinas_95' ? '95 benzinas' : f === 'dyzelinas' ? 'Dyzelinas' : 'Dujos'}</Text>
                    {a !== null && (
                      <View style={on ? { backgroundColor: t.sun, borderRadius: 10, paddingHorizontal: 8 } : undefined}>
                        <Text style={{ fontFamily: F.board, fontSize: 36, color: on ? t.sunInk : t.ink }}>{price3(a)}<Text style={{ fontSize: 15, color: on ? t.sunInk : t.mute }}>€</Text></Text>
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        {step === 2 && (
          <View>
            <Text style={[s.title, { color: t.ink }]} accessibilityRole="header">Kur dažniausiai pili?</Text>
            <View style={[s.opts, { borderTopColor: t.line }]}>
              {NETWORK_ORDER.map((n) => {
                const on = nets.has(n);
                return (
                  <Pressable key={n} onPress={() => {
                    tick(); const ns = new Set(nets); if (on) ns.delete(n); else ns.add(n); setNets(ns);
                    if (ns.size && data) setPrefs({ cards: prefs.cards.filter((id) => ns.has(data.cards.find((c) => c.id === id)!.network)) });
                  }} accessibilityRole="checkbox" accessibilityState={{ checked: on }} style={[s.opt, { borderBottomColor: t.line }]}>
                    <Logo company={NETWORKS[n].company} brand={NETWORKS[n].name} size={38} />
                    <Text style={[s.optName, { color: t.ink }]}>{NETWORKS[n].name}</Text>
                    <Check on={on} />
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        {step === 3 && (
          <View>
            <Text style={[s.title, { color: t.ink }]} accessibilityRole="header">Kokias korteles turi?</Text>
            <View style={[s.opts, { borderTopColor: t.line }]}>
              {cards.map((c) => {
                const on = prefs.cards.includes(c.id), v = cardValue(data?.rules ?? [], c.id);
                return (
                  <Pressable key={c.id} onPress={() => toggleCard(c.id)} onLongPress={() => setRulesFor(c.id)} accessibilityRole="checkbox" accessibilityState={{ checked: on }}
                    accessibilityHint="Ilgai paspaudus parodomos sąlygos" style={[s.opt, { borderBottomColor: t.line }]}>
                    <MiniCard color={NETWORKS[c.network].color} />
                    <Text style={[s.optName, { color: t.ink }]} numberOfLines={1}>{c.name}</Text>
                    <Text style={{ fontFamily: F.board, fontSize: 28, color: t.ink }}>
                      {v.upTo && <Text style={{ fontSize: 14, color: t.mute }}>iki </Text>}{ct(v.max)}<Text style={{ fontSize: 14, color: t.mute }}> ct</Text>
                    </Text>
                    <Check on={on} />
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}
      </ScrollView>

      {step !== 1 && (
        <View style={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: insets.bottom + 20 }}>
          <Cta label={step === 0 ? 'Pradėti' : step === 2 ? (nets.size ? 'Toliau' : 'Visur') : prefs.cards.length ? 'Baigti' : 'Neturiu kortelių'} onPress={next} />
        </View>
      )}
      <CardRulesSheet cardId={rulesFor} onClose={() => setRulesFor(null)} />
    </View>
  );
}

const s = StyleSheet.create({
  topbar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, minHeight: 58 },
  back: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  prog: { flex: 1, flexDirection: 'row', gap: 4 },
  progI: { flex: 1, height: 4, borderRadius: 2 },
  bigMark: { fontFamily: F.title, fontSize: 84, lineHeight: 90, paddingTop: 20 },
  title: { fontFamily: F.title, fontSize: 44, lineHeight: 46, marginTop: 8 },
  opts: { marginTop: 26, borderTopWidth: 1 },
  opt: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 17, paddingHorizontal: 2, borderBottomWidth: 1 },
  optName: { flex: 1, fontFamily: F.name, fontSize: 19 },
});
