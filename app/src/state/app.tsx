import { dayContext, haversineKm, personalPrice, tripCost, type DayCtx, type Discount, type Fuel } from '@shared/pricing';
import type { Session } from '@supabase/supabase-js';
import * as Location from 'expo-location';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState as RNAppState } from 'react-native';

import { DEFAULT_PLACE } from '@/data/networks';
import { fetchDataset, loadCachedDataset, saveCachedDataset, type Dataset, type Station } from '@/lib/data';
import { kv } from '@/lib/kv';
import { supabase } from '@/lib/supabase';
import { syncWidget } from '@/widgets/sync';
import { tick } from '@/lib/haptics';

export interface Prefs { fuel: Fuel; cards: string[]; radius: number; tank: number; onboarded: boolean }
export interface Place { lat: number; lon: number; label: string; source: 'gps' | 'manual' | 'default' }
export interface User { id: string; email: string | null; name: string }
export interface Alert { id: number; fuel: Fuel; max_price: number; station_id: string | null; lat: number | null; lon: number | null; radius_km: number | null; active: boolean }
export interface Priced { s: Station; cash: number; you: number; discount: Discount | null; dist: number; cost: number }

const DEFAULT_PREFS: Prefs = { fuel: 'benzinas_95', cards: [], radius: 10, tank: 40, onboarded: false };
const STALE_MS = 10 * 60 * 1000;
/** a price nobody has confirmed for a week is never recommended */
const OLD_PRICE_MS = 7 * 24 * 3600e3;
const NO_FAVORITES: Set<string> = new Set();
const NO_ALERTS: Alert[] = [];

interface Ctx {
  ready: boolean;
  data: Dataset | null;
  dataError: string | null;
  refresh: () => Promise<void>;
  user: User | null;
  prefs: Prefs;
  setPrefs: (p: Partial<Prefs>) => void;
  place: Place;
  setPlace: (p: Place) => void;
  locate: (ask?: boolean) => Promise<boolean>;
  favorites: Set<string>;
  toggleFavorite: (stationId: string) => Promise<void>;
  alerts: Alert[];
  reloadAlerts: () => Promise<void>;
  day: DayCtx;
  priced: (s: Station, fuel?: Fuel) => { cash: number; you: number; discount: Discount | null } | null;
  nearby: (radius?: number) => Priced[];
  best: Priced | null;
  signOut: () => Promise<void>;
}
const AppCtx = createContext<Ctx | null>(null);
export const useApp = () => {
  const c = useContext(AppCtx);
  if (!c) throw new Error('useApp outside <AppProvider>');
  return c;
};

export function AppProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Dataset | null>(null);
  const [dataError, setDataError] = useState<string | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [prefs, setPrefsState] = useState<Prefs>(DEFAULT_PREFS);
  const [place, setPlace] = useState<Place>({ ...DEFAULT_PLACE, source: 'default' });
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const prefsRef = useRef(prefs);
  useEffect(() => { prefsRef.current = prefs; }, [prefs]);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ---------------------------------------------------------------- prices
  const refresh = useCallback(() => fetchDataset().then(
    (fresh) => { setData(fresh); setDataError(null); saveCachedDataset(fresh); },
    (e) => { setDataError(String((e as Error)?.message ?? e)); },
  ), []);
  useEffect(() => {
    // cache first so the map paints instantly, then the network
    loadCachedDataset().then((cached) => { if (cached) setData((d) => d ?? cached); refresh(); });
    const sub = RNAppState.addEventListener('change', (st) => {
      if (st === 'active') setData((d) => { if (!d || Date.now() - new Date(d.fetchedAt).getTime() > STALE_MS) refresh(); return d; });
    });
    return () => sub.remove();
  }, [refresh]);

  // ---------------------------------------------------------------- auth + profile
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session: s } }) => { setSession(s); setAuthReady(true); });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  const loadUserData = useCallback(async (uid: string) => {
    const [{ data: fav }, { data: al }] = await Promise.all([
      supabase.from('favorites').select('station_id'),
      supabase.from('price_alerts').select('id, fuel, max_price, station_id, lat, lon, radius_km, active').order('created_at', { ascending: false }),
    ]);
    setFavorites(new Set((fav ?? []).map((f) => f.station_id)));
    setAlerts((al ?? []).map((a) => ({ ...a, max_price: Number(a.max_price), radius_km: a.radius_km == null ? null : Number(a.radius_km) })) as Alert[]);
    void uid;
  }, []);

  // signed out state is derived below, so this effect only loads; it never has to clear anything.
  // Keyed on the account, not the session object: token refreshes must not reload everything.
  const uid = session?.user.id;
  const email = session?.user.email ?? null;
  useEffect(() => {
    if (!uid) return;
    (async () => {
      const [cachedPrefs, { data: profile }] = await Promise.all([
        kv.get(`bakas.prefs.${uid}`),
        supabase.from('profiles').select('name, prefs').eq('id', uid).single(),
        loadUserData(uid),
      ]);
      setUser({ id: uid, email, name: profile?.name ?? 'Vairuotojas' });
      const remote = (profile?.prefs ?? {}) as Partial<Prefs>;
      if (Object.keys(remote).length) {
        setPrefsState({ ...DEFAULT_PREFS, ...remote });
      } else if (cachedPrefs) {
        setPrefsState({ ...DEFAULT_PREFS, ...JSON.parse(cachedPrefs) });
      } else {
        // brand new account: keep what the person chose as a guest and store it
        await supabase.from('profiles').update({ prefs: prefsRef.current }).eq('id', uid);
      }
    })();
  }, [uid, email, loadUserData]);

  const setPrefs = useCallback((p: Partial<Prefs>) => {
    setPrefsState((old) => {
      const next = { ...old, ...p };
      const uid = session?.user.id;
      if (uid) { // guests: nothing is persisted
        kv.set(`bakas.prefs.${uid}`, JSON.stringify(next));
        if (saveTimer.current) clearTimeout(saveTimer.current);
        saveTimer.current = setTimeout(() => { supabase.from('profiles').update({ prefs: next }).eq('id', uid).then(() => {}); }, 600);
      }
      return next;
    });
  }, [session]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setPrefsState({ ...DEFAULT_PREFS, onboarded: true });
  }, []);

  // ---------------------------------------------------------------- location
  const locate = useCallback(async (ask = false) => {
    try {
      const perm = ask ? await Location.requestForegroundPermissionsAsync() : await Location.getForegroundPermissionsAsync();
      if (!perm.granted) return false;
      const pos = (await Location.getLastKnownPositionAsync({ maxAge: 5 * 60e3 })) ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
      setPlace({ lat: pos.coords.latitude, lon: pos.coords.longitude, label: 'Tu čia', source: 'gps' });
      return true;
    } catch {
      return false;
    }
  }, []);
  // only uses the location silently when permission was already given
  useEffect(() => { Location.getForegroundPermissionsAsync().then((p) => { if (p.granted) locate(false); }, () => {}); }, [locate]);

  // ---------------------------------------------------------------- favourites & alerts
  const toggleFavorite = useCallback(async (stationId: string) => {
    if (!session) return;
    tick();
    const has = favorites.has(stationId);
    setFavorites((f) => { const n = new Set(f); if (has) n.delete(stationId); else n.add(stationId); return n; });
    const res = has
      ? await supabase.from('favorites').delete().eq('station_id', stationId)
      : await supabase.from('favorites').insert({ station_id: stationId });
    if (res.error) setFavorites((f) => { const n = new Set(f); if (has) n.add(stationId); else n.delete(stationId); return n; });
  }, [session, favorites]);
  const reloadAlerts = useCallback(async () => { if (session) await loadUserData(session.user.id); }, [session, loadUserData]);

  // ---------------------------------------------------------------- price maths
  const day = useMemo(() => dayContext(new Date(), data?.holidays ?? []), [data?.holidays]);
  const priced = useCallback((s: Station, fuel: Fuel = prefs.fuel) => {
    const cash = s.p[fuel];
    if (!cash || !data) return null;
    return personalPrice(cash, s, fuel, prefs.cards, data.rules, day);
  }, [data, prefs.fuel, prefs.cards, day]);
  const nearby = useCallback((radius = prefs.radius) => {
    if (!data) return [];
    const now = Date.now();
    const out: Priced[] = [];
    for (const s of data.stations) {
      const pr = priced(s);
      if (!pr) continue;
      const at = s.t[prefs.fuel];
      if (at && now - Date.parse(at) > OLD_PRICE_MS) continue;
      const dist = haversineKm(place.lat, place.lon, s.lat, s.lon);
      if (dist > radius) continue;
      out.push({ s, ...pr, dist, cost: tripCost(pr.you, dist, prefs.tank) });
    }
    return out;
  }, [data, priced, place, prefs.radius, prefs.tank, prefs.fuel]);
  const best = useMemo(() => nearby().sort((a, b) => a.cost - b.cost)[0] ?? null, [nearby]);

  // keep the home screen widget in step with the app
  useEffect(() => { if (best) syncWidget(best, prefs.fuel); }, [best, prefs.fuel]);

  const me = session && user?.id === session.user.id ? user : null;
  const value: Ctx = {
    ready: authReady && (!session || me !== null), data, dataError, refresh, user: me, prefs, setPrefs, place, setPlace, locate,
    favorites: me ? favorites : NO_FAVORITES, toggleFavorite, alerts: me ? alerts : NO_ALERTS, reloadAlerts, day, priced, nearby, best, signOut,
  };
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}
