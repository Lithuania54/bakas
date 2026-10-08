import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { ago, initials } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/state/app';
import { F, useTheme } from '@/theme';
import { done, tick } from '@/lib/haptics';
import { Icon, Row, Sheet, useToast } from './ui';

const MAX = 280;
interface Comment { id: number; user_id: string; author_name: string; body: string; created_at: string; ups: number; downs: number }

async function fetchFeed(stationId: string, signedIn: boolean) {
  const { data } = await supabase.from('comment_feed').select('*').eq('station_id', stationId).order('created_at', { ascending: false }).limit(50);
  const items = (data ?? []) as Comment[];
  let mine: Record<number, 1 | -1> = {};
  if (signedIn && items.length) {
    const { data: v } = await supabase.from('comment_votes').select('comment_id, value').in('comment_id', items.map((c) => c.id));
    mine = Object.fromEntries((v ?? []).map((x) => [x.comment_id, x.value]));
  }
  return { items, mine };
}

export function Comments({ stationId }: { stationId: string }) {
  const t = useTheme();
  const toast = useToast();
  const { user } = useApp();
  const [items, setItems] = useState<Comment[]>([]);
  const [mine, setMine] = useState<Record<number, 1 | -1>>({});
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [menu, setMenu] = useState<Comment | null>(null);

  const load = useCallback(() => fetchFeed(stationId, !!user).then((r) => { setItems(r.items); setMine(r.mine); }), [stationId, user]);
  useEffect(() => {
    let live = true;
    fetchFeed(stationId, !!user).then((r) => { if (live) { setItems(r.items); setMine(r.mine); } });
    return () => { live = false; };
  }, [stationId, user]);

  const needLogin = () => { toast('Prisijunk ir komentuok'); router.push('/auth'); };

  const post = async () => {
    const body = text.trim();
    if (!body || body.length > MAX || !user) return;
    setBusy(true);
    const { error } = await supabase.from('comments').insert({ station_id: stationId, body, author_name: user.name });
    setBusy(false);
    if (error) { toast(error.message.includes('rate_limited') ? 'Per daug komentarų, pabandyk vėliau' : 'Nepavyko paskelbti'); return; }
    setText(''); setOpen(false); done(); toast('Komentaras paskelbtas'); load();
  };

  const vote = async (c: Comment, value: 1 | -1) => {
    if (!user) return needLogin();
    tick();
    const prev = mine[c.id];
    const next = prev === value ? undefined : value;
    setMine((m) => { const n = { ...m }; if (next) n[c.id] = next; else delete n[c.id]; return n; });
    setItems((list) => list.map((x) => x.id !== c.id ? x : {
      ...x,
      ups: x.ups + (next === 1 ? 1 : 0) - (prev === 1 ? 1 : 0),
      downs: x.downs + (next === -1 ? 1 : 0) - (prev === -1 ? 1 : 0),
    }));
    const res = next
      ? await supabase.from('comment_votes').upsert({ comment_id: c.id, user_id: user.id, value: next })
      : await supabase.from('comment_votes').delete().eq('comment_id', c.id).eq('user_id', user.id);
    if (res.error) load();
  };

  const report = async (c: Comment) => {
    setMenu(null);
    setItems((l) => l.filter((x) => x.id !== c.id));
    await supabase.from('comment_reports').insert({ comment_id: c.id });
    toast('Ačiū, komentaras paslėptas');
  };
  const block = async (c: Comment) => {
    setMenu(null);
    setItems((l) => l.filter((x) => x.user_id !== c.user_id));
    await supabase.from('user_blocks').insert({ blocked: c.user_id });
    toast(`${c.author_name} užblokuotas`);
  };
  const remove = async (c: Comment) => {
    setItems((l) => l.filter((x) => x.id !== c.id));
    await supabase.from('comments').delete().eq('id', c.id);
    toast('Komentaras ištrintas');
  };

  return (
    <View style={{ marginTop: 36, paddingTop: 24, borderTopWidth: 1, borderTopColor: t.line }} accessibilityLabel="Komentarai">
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, marginBottom: 14 }}>
        <Text style={{ fontFamily: F.title, fontSize: 30, color: t.ink }} accessibilityRole="header">Komentarai</Text>
        <Text style={{ fontFamily: F.semibold, fontSize: 15, color: t.mute }}>{items.length}</Text>
      </View>

      {user ? (
        <Pressable onPress={() => setOpen(true)} style={{ borderWidth: 1, borderColor: open ? t.ink : t.line, borderRadius: 16, backgroundColor: t.card, paddingHorizontal: 14, paddingVertical: 13, marginBottom: 6 }}>
          <TextInput value={text} onChangeText={setText} onFocus={() => setOpen(true)} onBlur={() => { if (!text.trim()) setOpen(false); }}
            placeholder="Kaip vertinate šią degalinę?" placeholderTextColor={t.mute} multiline maxLength={MAX + 40} accessibilityLabel="Komentaras"
            style={{ fontFamily: F.regular, fontSize: 15.5, color: t.ink, minHeight: open ? 45 : 22, maxHeight: 180, padding: 0, textAlignVertical: 'top' }} />
          {open && (
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 12, marginTop: 8 }}>
              <Text style={{ fontFamily: F.regular, fontSize: 12, color: text.length > MAX ? t.bad : t.mute }}>{text.length}/{MAX}</Text>
              <Pressable onPress={post} disabled={busy || !text.trim() || text.length > MAX}
                style={{ height: 34, paddingHorizontal: 14, borderRadius: 17, backgroundColor: t.ink, justifyContent: 'center', opacity: busy || !text.trim() || text.length > MAX ? 0.25 : 1 }}>
                <Text style={{ fontFamily: F.bold, fontSize: 14, color: t.paper }}>Skelbti</Text>
              </Pressable>
            </View>
          )}
        </Pressable>
      ) : (
        <Pressable onPress={() => router.push('/auth')} style={{ flexDirection: 'row', alignItems: 'center', padding: 16, borderWidth: 1.5, borderStyle: 'dashed', borderColor: t.line, borderRadius: 18 }}>
          <Text style={{ flex: 1, fontFamily: F.semibold, fontSize: 15, color: t.ink2 }}><Text style={{ color: t.ink, fontFamily: F.bold }}>Prisijunk</Text> ir komentuok</Text>
          <Icon name="chev" size={18} color={t.mute} />
        </Pressable>
      )}

      {items.length === 0 ? (
        <Text style={{ fontFamily: F.regular, fontSize: 15, color: t.ink2, paddingTop: 14 }}>Komentarų dar nėra.</Text>
      ) : items.map((c, i) => {
        const own = user?.id === c.user_id;
        return (
          <View key={c.id} style={{ flexDirection: 'row', gap: 10, paddingVertical: 14, borderBottomWidth: i === items.length - 1 ? 0 : 1, borderBottomColor: t.line }}>
            <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: own ? t.ink : t.soft, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontFamily: F.extrabold, fontSize: 12, color: own ? t.paper : t.ink2 }}>{initials(c.author_name)}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'baseline' }}>
                <Text style={{ fontFamily: F.bold, fontSize: 14, color: t.ink }}>{c.author_name}</Text>
                <Text style={{ fontFamily: F.regular, fontSize: 12.5, color: t.mute }}>{ago(c.created_at)}</Text>
              </View>
              <Text style={{ fontFamily: F.regular, fontSize: 15, lineHeight: 21, color: t.ink, marginTop: 3 }}>{c.body}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6, marginLeft: -8 }}>
                {([1, -1] as const).map((v) => {
                  const on = mine[c.id] === v;
                  return (
                    <Pressable key={v} onPress={() => vote(c, v)} accessibilityLabel={v === 1 ? 'Patinka' : 'Nepatinka'} accessibilityState={{ selected: on }}
                      style={{ flexDirection: 'row', alignItems: 'center', gap: 5, height: 28, paddingHorizontal: 8 }}>
                      <Icon name={v === 1 ? 'up' : 'dn'} size={15} color={on ? t.ink : t.mute} fill={on ? t.sun : 'none'} />
                      <Text style={{ fontFamily: F.semibold, fontSize: 12.5, color: on ? t.ink : t.mute }}>{v === 1 ? c.ups : c.downs}</Text>
                    </Pressable>
                  );
                })}
                <View style={{ flex: 1 }} />
                <Pressable onPress={() => (own ? remove(c) : user ? setMenu(c) : needLogin())} style={{ padding: 4 }}>
                  <Text style={{ fontFamily: F.regular, fontSize: 12.5, color: t.mute }}>{own ? 'Ištrinti' : 'Pranešti'}</Text>
                </Pressable>
              </View>
            </View>
          </View>
        );
      })}

      <Sheet open={!!menu} onClose={() => setMenu(null)}>
        {menu && (
          <>
            <Row onPress={() => report(menu)} style={{ borderTopWidth: 0 }}
              left={<Text style={{ fontFamily: F.semibold, fontSize: 16, color: t.ink }}>Pranešti apie komentarą</Text>} />
            <Row onPress={() => block(menu)}
              left={<Text style={{ fontFamily: F.semibold, fontSize: 16, color: t.bad }}>Blokuoti {menu.author_name}</Text>} />
          </>
        )}
      </Sheet>
    </View>
  );
}
