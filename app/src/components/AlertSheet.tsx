import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { FUEL_NAME } from '@/data/networks';
import { price3 } from '@/lib/format';
import { registerForPush } from '@/lib/push';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/state/app';
import { F, useTheme } from '@/theme';
import { done, tick } from '@/lib/haptics';
import type { Fuel } from '@shared/pricing';
import { Cta, Sheet, useToast } from './ui';

/** "Tell me when this gets cheaper": one stepper, one button. */
export function AlertSheet({ open, onClose, stationId, fuel, current }: { open: boolean; onClose: () => void; stationId: string; fuel: Fuel; current: number }) {
  const t = useTheme();
  const toast = useToast();
  const { reloadAlerts } = useApp();
  const [target, setTarget] = useState(Math.round((current - 0.02) * 100) / 100);
  const [busy, setBusy] = useState(false);
  // every time the sheet opens it starts two cents below today's price
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) { setWasOpen(open); if (open) setTarget(Math.round((current - 0.02) * 100) / 100); }

  const save = async () => {
    setBusy(true);
    // one alert per station and fuel: a new target replaces the old one
    await supabase.from('price_alerts').delete().eq('station_id', stationId).eq('fuel', fuel);
    const { error } = await supabase.from('price_alerts').insert({ fuel, max_price: target, station_id: stationId });
    if (error) { setBusy(false); toast('Nepavyko išsaugoti'); return; }
    const push = await registerForPush();
    setBusy(false);
    await reloadAlerts();
    done();
    onClose();
    toast(push === 'ok' ? 'Pranešime, kai bus pigiau' : push === 'denied' ? 'Įjunk pranešimus nustatymuose' : 'Išsaugota. Pranešimai veiks programėlėje telefone');
  };
  const step = (d: number) => { tick(); setTarget((v) => Math.max(0.3, Math.round((v + d) * 100) / 100)); };

  return (
    <Sheet open={open} onClose={onClose}>
      <Text style={{ fontFamily: F.title, fontSize: 34, color: t.ink }}>Pranešti, kai pigiau</Text>
      <Text style={{ fontFamily: F.regular, fontSize: 15, color: t.ink2, marginTop: 4 }}>{FUEL_NAME[fuel]}, tavo kaina</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginVertical: 26 }}>
        <StepBtn label="−" onPress={() => step(-0.01)} a11y="Mažiau" />
        <Text style={{ flex: 1, textAlign: 'center', fontFamily: F.board, fontSize: 64, color: t.ink }}>{price3(target)}</Text>
        <StepBtn label="+" onPress={() => step(0.01)} a11y="Daugiau" />
      </View>
      <Cta label="Pranešti" sun onPress={save} disabled={busy} />
    </Sheet>
  );
}

function StepBtn({ label, onPress, a11y }: { label: string; onPress: () => void; a11y: string }) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityLabel={a11y} accessibilityRole="button"
      style={{ width: 56, height: 56, borderRadius: 18, borderWidth: 1, borderColor: t.line, backgroundColor: t.card, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontFamily: F.title, fontSize: 30, color: t.ink }}>{label}</Text>
    </Pressable>
  );
}
