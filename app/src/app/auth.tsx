import * as AppleAuthentication from 'expo-apple-authentication';
import * as Linking from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { CardFan } from '@/components/CardFan';
import { Check, Cta, Icon, useToast } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { F, useTheme } from '@/theme';

type Mode = 'choose' | 'register' | 'login';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function Auth() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { from } = useLocalSearchParams<{ from?: string }>();
  const [mode, setMode] = useState<Mode>('choose');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [terms, setTerms] = useState(false);
  const [err, setErr] = useState<{ field?: string; msg: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const done = () => {
    if (from === 'onboarding') router.replace({ pathname: '/onboarding', params: { step: '1' } });
    else if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  async function oauth(provider: 'google') {
    setBusy(true);
    try {
      if (Platform.OS === 'web') {
        const { error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo: window.location.origin } });
        if (error) throw error;
        return;
      }
      const redirectTo = Linking.createURL('auth-callback');
      const { data, error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo, skipBrowserRedirect: true } });
      if (error || !data.url) throw error ?? new Error('no url');
      const res = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (res.type !== 'success') return;
      const code = new URL(res.url).searchParams.get('code');
      if (!code) throw new Error('no code');
      const { error: e2 } = await supabase.auth.exchangeCodeForSession(code);
      if (e2) throw e2;
      done();
    } catch {
      toast('Google prisijungimas dar neįjungtas');
    } finally {
      setBusy(false);
    }
  }

  async function apple() {
    try {
      const cred = await AppleAuthentication.signInAsync({ requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL] });
      if (!cred.identityToken) throw new Error('no token');
      const { error } = await supabase.auth.signInWithIdToken({ provider: 'apple', token: cred.identityToken });
      if (error) throw error;
      const given = cred.fullName?.givenName;
      if (given) await supabase.auth.updateUser({ data: { name: given } });
      done();
    } catch (e) {
      if ((e as { code?: string })?.code !== 'ERR_REQUEST_CANCELED') toast('Nepavyko prisijungti su Apple');
    }
  }

  async function submit() {
    setErr(null);
    const em = email.trim().toLowerCase();
    if (mode === 'register') {
      if (name.trim().length < 2) return setErr({ field: 'name', msg: 'Įrašyk vardą.' });
      if (!EMAIL_RE.test(em)) return setErr({ field: 'email', msg: 'Patikrink el. pašto adresą.' });
      if (pw.length < 8) return setErr({ field: 'pw', msg: 'Slaptažodis turi būti bent 8 simbolių.' });
      if (!terms) return setErr({ msg: 'Pažymėk, kad sutinki su taisyklėmis.' });
      setBusy(true);
      const { data, error } = await supabase.auth.signUp({ email: em, password: pw, options: { data: { name: name.trim() } } });
      setBusy(false);
      if (error) return setErr({ field: 'email', msg: error.message.includes('registered') ? 'Šis el. paštas jau užregistruotas.' : 'Nepavyko sukurti paskyros.' });
      if (!data.session) { toast('Patvirtink el. paštą, tada prisijunk'); setMode('login'); return; }
      toast(`Sveikas, ${name.trim()}!`);
      done();
    } else {
      if (!em || !pw) return setErr({ field: em ? 'pw' : 'email', msg: 'Įrašyk el. paštą ir slaptažodį.' });
      setBusy(true);
      const { error } = await supabase.auth.signInWithPassword({ email: em, password: pw });
      setBusy(false);
      if (error) return setErr({ field: 'pw', msg: 'Neteisingas el. paštas arba slaptažodis.' });
      done();
    }
  }

  async function forgot() {
    const em = email.trim().toLowerCase();
    if (!EMAIL_RE.test(em)) return setErr({ field: 'email', msg: 'Įrašyk el. paštą.' });
    await supabase.auth.resetPasswordForEmail(em);
    toast('Nuorodą išsiuntėme el. paštu');
  }

  const field = (label: string, key: string, value: string, set: (v: string) => void, extra: object = {}) => (
    <View style={{ marginBottom: 14 }}>
      <Text style={{ fontFamily: F.semibold, fontSize: 14, color: t.ink2, marginBottom: 6 }}>{label}</Text>
      <TextInput value={value} onChangeText={set} placeholderTextColor={t.mute} accessibilityLabel={label}
        style={[s.input, { backgroundColor: t.card, color: t.ink, borderColor: err?.field === key ? t.bad : t.line }]} {...extra} />
    </View>
  );

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: t.paper, paddingTop: insets.top }}>
      <View style={{ paddingHorizontal: 12, minHeight: 58, justifyContent: 'center' }}>
        <Pressable onPress={() => (mode === 'choose' ? (router.canGoBack() ? router.back() : router.replace('/')) : setMode('choose'))} style={s.back} accessibilityLabel="Atgal">
          <Icon name="back" />
        </Pressable>
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 20, paddingBottom: insets.bottom + 24 }}>
        {mode === 'choose' ? (
          <View style={{ flex: 1, justifyContent: 'flex-end' }}>
            <Text style={{ fontFamily: F.title, fontSize: 44, color: t.ink }}>bakas<Text style={{ color: t.sun }}>.</Text></Text>
            <View style={{ flex: 1, minHeight: 230, alignItems: 'center', justifyContent: 'center' }}>
              <CardFan />
            </View>
            <Text style={[s.title, { color: t.ink }]} accessibilityRole="header">Prisijunk</Text>
            <View style={{ gap: 10, marginTop: 18 }}>
              {Platform.OS === 'ios' && (
                <Pressable onPress={apple} style={[s.ab, { backgroundColor: t.ink, borderColor: t.ink }]}>
                  <Svg width={20} height={20} viewBox="0 0 24 24"><Path fill={t.paper} d="M16.37 1.43c0 1.14-.47 2.26-1.17 3.06-.76.87-1.98 1.54-3 1.46-.13-1.11.43-2.28 1.12-3.03.77-.86 2.08-1.5 3.05-1.49zM20.5 17.1c-.55 1.27-.81 1.84-1.52 2.96-.99 1.56-2.38 3.5-4.11 3.52-1.53.01-1.93-1-4.01-.99-2.08.01-2.51 1.01-4.05 1-1.73-.02-3.05-1.77-4.04-3.33C.01 15.9-.27 10.84 1.46 8.17c1.23-1.9 3.17-3.01 5-3.01 1.86 0 3.03 1.02 4.57 1.02 1.5 0 2.41-1.02 4.57-1.02 1.63 0 3.36.89 4.59 2.42-4.03 2.21-3.38 7.97.31 9.52z" /></Svg>
                  <Text style={[s.abTx, { color: t.paper }]}>Tęsti su Apple</Text>
                </Pressable>
              )}
              <Pressable onPress={() => oauth('google')} disabled={busy} style={[s.ab, { backgroundColor: Platform.OS === 'ios' ? t.card : t.ink, borderColor: Platform.OS === 'ios' ? t.line : t.ink }]}>
                <Svg width={20} height={20} viewBox="0 0 48 48">
                  <Path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
                  <Path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
                  <Path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
                  <Path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
                </Svg>
                <Text style={[s.abTx, { color: Platform.OS === 'ios' ? t.ink : t.paper }]}>Tęsti su Google</Text>
              </Pressable>
              <Pressable onPress={() => { setErr(null); setMode('register'); }} style={[s.ab, { backgroundColor: t.card, borderColor: t.line }]}>
                <Icon name="mail" size={20} /><Text style={[s.abTx, { color: t.ink }]}>Registruotis el. paštu</Text>
              </Pressable>
            </View>
            <Pressable onPress={() => { setErr(null); setMode('login'); }} style={{ alignSelf: 'center', marginTop: 16, padding: 4 }}>
              <Text style={{ fontFamily: F.regular, fontSize: 14.5, color: t.ink2 }}>Turi paskyrą? <Text style={{ fontFamily: F.bold, color: t.ink, textDecorationLine: 'underline' }}>Prisijungti</Text></Text>
            </Pressable>
            <Pressable onPress={done} style={{ height: 50, alignItems: 'center', justifyContent: 'center', marginTop: 4 }}>
              <Text style={{ fontFamily: F.semibold, fontSize: 15.5, color: t.ink2 }}>Tęsti kaip svečias</Text>
            </Pressable>
          </View>
        ) : (
          <View>
            <Text style={[s.title, { color: t.ink, marginTop: 18, marginBottom: 22 }]} accessibilityRole="header">{mode === 'register' ? 'Sukurk paskyrą' : 'Sveikas sugrįžęs'}</Text>
            {mode === 'register' && field('Vardas', 'name', name, setName, { autoComplete: 'given-name', maxLength: 40 })}
            {field('El. paštas', 'email', email, setEmail, { autoComplete: 'email', keyboardType: 'email-address', autoCapitalize: 'none', inputMode: 'email' })}
            <View style={{ marginBottom: 14 }}>
              <Text style={{ fontFamily: F.semibold, fontSize: 14, color: t.ink2, marginBottom: 6 }}>Slaptažodis</Text>
              <View>
                <TextInput value={pw} onChangeText={setPw} secureTextEntry={!showPw} placeholder={mode === 'register' ? 'Bent 8 simboliai' : undefined} placeholderTextColor={t.mute}
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'} accessibilityLabel="Slaptažodis" onSubmitEditing={submit}
                  style={[s.input, { backgroundColor: t.card, color: t.ink, borderColor: err?.field === 'pw' ? t.bad : t.line, paddingRight: 52 }]} />
                <Pressable onPress={() => setShowPw(!showPw)} style={s.eye} accessibilityLabel={showPw ? 'Slėpti slaptažodį' : 'Rodyti slaptažodį'}><Icon name="eye" size={20} color={t.mute} /></Pressable>
              </View>
            </View>
            {mode === 'register' && (
              <Pressable onPress={() => setTerms(!terms)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 6 }} accessibilityRole="checkbox" accessibilityState={{ checked: terms }}>
                <Check on={terms} />
                <Text style={{ flex: 1, fontFamily: F.regular, fontSize: 14, color: t.ink2 }}>Sutinku su taisyklėmis ir privatumo politika</Text>
              </Pressable>
            )}
            <Text style={{ fontFamily: F.semibold, fontSize: 14, color: t.bad, minHeight: 22, marginVertical: 8 }} accessibilityLiveRegion="polite">{err?.msg ?? ''}</Text>
            <Cta label={mode === 'register' ? 'Sukurti paskyrą' : 'Prisijungti'} onPress={submit} disabled={busy} />
            {mode === 'login' && (
              <Pressable onPress={forgot} style={{ alignSelf: 'center', marginTop: 16, padding: 4 }}>
                <Text style={{ fontFamily: F.bold, fontSize: 14.5, color: t.ink, textDecorationLine: 'underline' }}>Pamiršai slaptažodį?</Text>
              </Pressable>
            )}
            <Pressable onPress={() => { setErr(null); setMode(mode === 'login' ? 'register' : 'login'); }} style={{ alignSelf: 'center', marginTop: 12, padding: 4 }}>
              <Text style={{ fontFamily: F.regular, fontSize: 14.5, color: t.ink2 }}>
                {mode === 'login' ? 'Neturi paskyros? ' : 'Turi paskyrą? '}
                <Text style={{ fontFamily: F.bold, color: t.ink, textDecorationLine: 'underline' }}>{mode === 'login' ? 'Registruokis' : 'Prisijungti'}</Text>
              </Text>
            </Pressable>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  back: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: F.title, fontSize: 44, lineHeight: 46 },
  ab: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, height: 54, borderRadius: 16, borderWidth: 1 },
  abTx: { fontFamily: F.bold, fontSize: 16 },
  input: { height: 52, borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, fontSize: 16, fontFamily: F.regular },
  eye: { position: 'absolute', right: 6, top: 6, width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});
