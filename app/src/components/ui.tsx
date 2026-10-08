import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Image, Modal, Pressable, StyleSheet, Text, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect, Text as SvgText } from 'react-native-svg';

import { logoFor } from '@/data/logos';
import { initials } from '@/lib/format';
import { F, useTheme } from '@/theme';
import type { Fuel } from '@shared/pricing';

// ---------------------------------------------------------------- type
export function T({ style, kind = 'body', ...p }: TextProps & { kind?: 'body' | 'semi' | 'bold' | 'name' | 'board' | 'title' | 'mute' }) {
  const t = useTheme();
  const base: Record<string, TextStyle> = {
    body: { fontFamily: F.regular, fontSize: 15, color: t.ink, lineHeight: 21 },
    semi: { fontFamily: F.semibold, fontSize: 15, color: t.ink },
    bold: { fontFamily: F.bold, fontSize: 15, color: t.ink },
    name: { fontFamily: F.name, fontSize: 20, color: t.ink },
    board: { fontFamily: F.board, fontSize: 30, color: t.ink, fontVariant: ['tabular-nums'] },
    title: { fontFamily: F.title, fontSize: 44, color: t.ink, lineHeight: 44 },
    mute: { fontFamily: F.regular, fontSize: 14, color: t.ink2 },
  };
  return <Text {...p} style={[base[kind], style]} />;
}

// ---------------------------------------------------------------- EU fuel identifiers (EN 16942)
export function FuelIcon({ fuel, size = 26, color }: { fuel: Fuel; size?: number; color?: string }) {
  const t = useTheme();
  const c = color ?? t.ink;
  const label = { benzinas_95: '95', dyzelinas: 'D', snd: 'LPG' }[fuel];
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32">
      {fuel === 'benzinas_95' && <Circle cx={16} cy={16} r={13.5} stroke={c} strokeWidth={2.4} fill="none" />}
      {fuel === 'dyzelinas' && <Rect x={3} y={3} width={26} height={26} rx={3} stroke={c} strokeWidth={2.4} fill="none" />}
      {fuel === 'snd' && <Path d="M16 1.8 30.2 16 16 30.2 1.8 16Z" stroke={c} strokeWidth={2.4} fill="none" />}
      <SvgText x={16} y={20.5} fontSize={label.length > 2 ? 9.5 : 13} fontWeight="800" fill={c} textAnchor="middle" fontFamily={F.board}>{label}</SvgText>
    </Svg>
  );
}

// ---------------------------------------------------------------- brand logo
export function Logo({ company, brand, size = 40 }: { company: string; brand: string; size?: number }) {
  const t = useTheme();
  const uri = logoFor(company);
  const r = Math.round(size * 0.3);
  if (uri) return <Image source={{ uri }} style={{ width: size, height: size, borderRadius: r, borderWidth: StyleSheet.hairlineWidth, borderColor: t.line, backgroundColor: '#fff' }} />;
  return (
    <View style={{ width: size, height: size, borderRadius: r, backgroundColor: t.soft, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontFamily: F.name, fontSize: size * 0.36, color: t.ink2 }}>{initials(brand)}</Text>
    </View>
  );
}

// ---------------------------------------------------------------- buttons
export function Cta({ label, onPress, sun, disabled, style }: { label: string; onPress: () => void; sun?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
      style={({ pressed }) => [{ height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: sun ? t.sun : t.ink, opacity: disabled ? 0.45 : pressed ? 0.85 : 1 }, style]}>
      <Text style={{ fontFamily: F.extrabold, fontSize: 16.5, color: sun ? t.sunInk : t.paper }}>{label}</Text>
    </Pressable>
  );
}

export function Chip({ text }: { text: string }) {
  const t = useTheme();
  return (
    <View style={{ backgroundColor: t.sun, borderRadius: 7, paddingHorizontal: 6, paddingVertical: 1 }}>
      <Text style={{ fontFamily: F.extrabold, fontSize: 12.5, color: t.sunInk }}>{text}</Text>
    </View>
  );
}

// ---------------------------------------------------------------- bottom sheet
export function Sheet({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={{ flex: 1, backgroundColor: t.scrim }} onPress={onClose} accessibilityLabel="Uždaryti" />
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: t.paper, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 22, paddingTop: 14, paddingBottom: 22 + insets.bottom, maxHeight: '86%' }}>
        <View style={{ alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: t.line, marginBottom: 18 }} />
        {children}
      </View>
    </Modal>
  );
}

export function Row({ left, right, onPress, style }: { left: ReactNode; right?: ReactNode; onPress?: () => void; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  const inner = <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.line }, style]}>{left}<View style={{ flex: 1 }} />{right}</View>;
  return onPress ? <Pressable onPress={onPress} accessibilityRole="button">{inner}</Pressable> : inner;
}

export function Check({ on }: { on: boolean }) {
  const t = useTheme();
  return (
    <View style={{ width: 28, height: 28, borderRadius: 14, borderWidth: on ? 0 : 1.5, borderColor: t.line, backgroundColor: on ? t.ink : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
      {on && <Svg width={14} height={14} viewBox="0 0 24 24"><Path d="M5 12l5 5 9-10" stroke={t.paper} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" /></Svg>}
    </View>
  );
}

// ---------------------------------------------------------------- icons
const ICON = {
  list: 'M4 7h16M4 12h16M4 17h10', ring: 'M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 1 0 0-17ZM12 10a2 2 0 1 0 0 4a2 2 0 1 0 0-4Z',
  locate: 'M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6ZM12 3v3M12 18v3M3 12h3M18 12h3', back: 'M15 6l-6 6 6 6', down: 'M6 9l6 6 6-6',
  arrow: 'M5 12h14M13 6l6 6-6 6', close: 'M6 6l12 12M18 6 6 18', chev: 'M9 6l6 6-6 6', search: 'M11 4a7 7 0 1 0 0 14a7 7 0 1 0 0-14ZM20 20l-4-4',
  star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.8Z', bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4ZM10 20a2 2 0 0 0 4 0',
  user: 'M12 4.7a3.8 3.8 0 1 0 0 7.6a3.8 3.8 0 1 0 0-7.6ZM4.5 20c1.4-3.6 4.2-5.4 7.5-5.4s6.1 1.8 7.5 5.4',
  up: 'M7 11v9H4v-9h3Zm0 0 4-7c1.4 0 2.2 1 2 2.4L12.5 10H18a2 2 0 0 1 2 2.3l-1.1 6A2 2 0 0 1 16.9 20H7',
  dn: 'M17 13V4h3v9h-3Zm0 0-4 7c-1.4 0-2.2-1-2-2.4l.5-3.6H6a2 2 0 0 1-2-2.3l1.1-6A2 2 0 0 1 7.1 4H17',
  mail: 'M3 5h18v14H3ZM4 7l8 6 8-6', eye: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12ZM12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6Z',
} as const;
export function Icon({ name, size = 22, color, fill, stroke = 1.8 }: { name: keyof typeof ICON; size?: number; color?: string; fill?: string; stroke?: number }) {
  const t = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={ICON[name]} stroke={color ?? t.ink} strokeWidth={stroke} fill={fill ?? 'none'} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

// ---------------------------------------------------------------- toast
const ToastCtx = createContext<(msg: string) => void>(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }: { children: ReactNode }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [msg, setMsg] = useState('');
  const [op] = useState(() => new Animated.Value(0));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = useCallback((m: string) => {
    setMsg(m);
    Animated.timing(op, { toValue: 1, duration: 180, useNativeDriver: true }).start();
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => Animated.timing(op, { toValue: 0, duration: 220, useNativeDriver: true }).start(), 2600);
  }, [op]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      <Animated.View pointerEvents="none" accessibilityLiveRegion="polite"
        style={{ position: 'absolute', top: insets.top + 60, alignSelf: 'center', maxWidth: '90%', opacity: op, backgroundColor: t.ink, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 11 }}>
        <Text style={{ fontFamily: F.semibold, fontSize: 14.5, color: t.paper, textAlign: 'center' }}>{msg}</Text>
      </Animated.View>
    </ToastCtx.Provider>
  );
}
