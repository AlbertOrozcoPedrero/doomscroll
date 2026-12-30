/**
 * The screens' shared look (the design system, picked 2026-12-25): the feed's anime style on every screen. Stickers (a
 * white border, a dark ring and a hard shadow under it), the anime font, one violet background with a light band and
 * manga dots, one pink → violet main button and one selected colour (pink). Build a new screen out of these.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { ReactNode } from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle, useWindowDimensions } from 'react-native';
import { Pressable } from './Pressable';
import type { SoundName } from '../sound';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient as SvgGradient, Polygon, Stop } from 'react-native-svg';
import { FONT, Halftone, INK, OutlinedText } from './AnimeText';
import { Icon, IconName, IconText } from './Icons';
import { tr } from '../i18n';

export const S = {
  /** the background, top → bottom */
  night: ['#4a2596', '#241352', '#130b2a'] as const,
  /** a dark sticker: secondary buttons, cards */
  dark: '#2c1d5c',
  /** a box you read in */
  box: '#1f1244',
  /** selected */
  pink: '#ff3d7f',
  /** the main button */
  main: ['#ff3d7f', '#a855f7'] as const,
  red: '#e5394f',
  green: '#17a55b',
  gold: '#ffd23f',
  /** quiet text on the dark background */
  soft: '#cfc6ef',
};

/** A sticker's edge: a white border, a dark ring round it and a hard shadow. Add a background and a radius. */
export const sticker: ViewStyle = { borderWidth: 3, borderColor: '#fff', boxShadow: `0px 0px 0px 2.5px ${INK}, 0px 5px 0px 1px ${INK}` };
export const stickerSm: ViewStyle = { borderWidth: 2, borderColor: '#fff', boxShadow: `0px 0px 0px 2px ${INK}, 0px 3px 0px 1px ${INK}` };

/** Every screen's background: the violet (or `colors`), a light band across it and manga dots in its top corner */
export function Backdrop({ colors = S.night, locations = [0, 0.45, 1], children }: { colors?: readonly [string, string, ...string[]]; locations?: readonly [number, number, ...number[]]; children?: ReactNode }) {
  const { width: W, height: H } = useWindowDimensions();
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <LinearGradient colors={colors} locations={locations.length === colors.length ? locations : undefined} style={StyleSheet.absoluteFill} />
      <Svg width={W} height={H} style={StyleSheet.absoluteFill}>
        <Defs>
          <SvgGradient id="band" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#fff" stopOpacity={0.1} />
            <Stop offset="1" stopColor="#fff" stopOpacity={0.14} />
          </SvgGradient>
        </Defs>
        <Polygon points={`0,${H * 0.56} ${W},${H * 0.34} ${W},${H * 0.5} 0,${H * 0.72}`} fill="url(#band)" />
      </Svg>
      <Halftone width={W} height={H} opacity={0.3} />
      {children}
    </View>
  );
}

export type ButtonKind = 'main' | 'light' | 'dark' | 'red' | 'gold';
const FILL: Record<Exclude<ButtonKind, 'main'>, string> = { light: '#fff', dark: S.dark, red: S.red, gold: S.gold };

/** A button. `sub`: a small second line. `size` s: the ones two or three in a row. `children`: its own content, in a row. */
export function StickerButton({ label, sub, icon, before, kind = 'main', size = 'l', onPress, disabled, style, testID, accessibilityLabel, sound, children }: {
  label?: string; sub?: string; icon?: IconName; /** left of the label (`children`: right of it) */ before?: ReactNode; kind?: ButtonKind; size?: 'l' | 's' | 'xs'; onPress: () => void; disabled?: boolean; style?: StyleProp<ViewStyle>; testID?: string; accessibilityLabel?: string; /** another sound than a button's (null: none) */ sound?: SoundName | null; children?: ReactNode;
}) {
  const ink = kind === 'light' || kind === 'gold' ? INK : '#fff';
  const r = size === 'l' ? 19 : size === 's' ? 15 : 11;
  const fs = size === 'l' ? 19 : size === 's' ? 15 : 13;
  return (
    <Pressable
      onPress={() => !disabled && onPress()}
      sound={sound}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      testID={testID}
      style={({ pressed }) => [size === 'xs' ? stickerSm : sticker, { borderRadius: r, overflow: 'hidden', backgroundColor: kind === 'main' ? S.main[0] : FILL[kind] }, disabled && { opacity: 0.45 }, pressed && { transform: [{ translateY: 2 }] }, style]}
    >
      {kind === 'main' && <LinearGradient colors={S.main} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />}
      <View style={[st.btnIn, { minHeight: size === 'l' ? 50 : size === 's' ? 40 : 28, gap: size === 'l' ? 8 : 5 }]}>
        {icon && <Icon name={icon} size={fs + 4} color={ink} shadow={false} />}
        {before}
        {!!label && (
          <View style={{ alignItems: 'center', flexShrink: 1 }}>
            <Text style={[st.btnText, { color: ink, fontSize: fs, lineHeight: Math.round(fs * 1.3) }]} numberOfLines={1} adjustsFontSizeToFit>{label}</Text>
            {!!sub && <IconText style={[st.btnSub, { color: ink }]}>{sub}</IconText>}
          </View>
        )}
        {children}
      </View>
    </Pressable>
  );
}

/** Round back button (`close`: an ✕, for what's open over a screen) */
export function BackButton({ onPress, close, testID }: { onPress: () => void; close?: boolean; testID?: string }) {
  return (
    <Pressable onPress={onPress} sound="back" hitSlop={12} style={st.back} accessibilityRole="button" accessibilityLabel={close ? tr('Close') : tr('Back')} testID={testID}>
      <Icon name={close ? 'close' : 'back'} size={21} color={INK} shadow={false} />
    </Pressable>
  );
}

/** A screen's top: back and its title */
export function ScreenHeader({ title, onBack, backTestID }: { title: string; onBack: () => void; backTestID?: string }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[st.header, { paddingTop: insets.top + 12 }]}>
      <BackButton onPress={onBack} testID={backTestID} />
      <OutlinedText style={st.title}>{title}</OutlinedText>
    </View>
  );
}

/** A filter or tab: pink when it's on (`color`: its own colour when it's off) */
export function StickerChip({ label, count, on, color, icon, onPress, testID }: { label: string; count?: number; on: boolean; color?: string; icon?: ReactNode; onPress: () => void; testID?: string }) {
  return (
    <Pressable onPress={onPress} sound="toggle" style={[stickerSm, st.chip, { backgroundColor: on ? S.pink : (color ?? S.dark) }]} accessibilityRole="button" accessibilityState={{ selected: on }} testID={testID}>
      {icon}
      <Text style={st.chipText}>
        {label}
        {count !== undefined && <Text style={st.count}> {count}</Text>}
      </Text>
    </Pressable>
  );
}

/** One of a few, side by side in one pill */
export function Segment<T extends string>({ options, value, onChange, testID }: { options: { id: T; label: string }[]; value: T; onChange: (v: T) => void; testID?: string }) {
  return (
    <View style={[stickerSm, st.seg]} testID={testID}>
      {options.map((o) => (
        <Pressable key={o.id} onPress={() => onChange(o.id)} sound="toggle" style={[st.segOn, o.id !== value && { backgroundColor: 'transparent' }]} accessibilityRole="button" accessibilityState={{ selected: o.id === value }} testID={testID && `${testID}-${o.id}`}>
          <Text style={st.chipText}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** A line of a box: what, and how much */
export function StatRow({ label, value, color = S.gold }: { label: string; value: string; color?: string }) {
  return (
    <View style={st.row}>
      <IconText style={st.rowLabel}>{label}</IconText>
      <IconText style={[st.rowValue, { color }]}>{value}</IconText>
    </View>
  );
}

const st = StyleSheet.create({
  btnIn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8, paddingVertical: 3 },
  btnText: { fontFamily: FONT.black, textAlign: 'center' },
  btnSub: { fontFamily: FONT.heavy, fontSize: 12, lineHeight: 16, textAlign: 'center' },
  back: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', boxShadow: `0px 0px 0px 2.5px ${INK}, 0px 3px 0px 1px ${INK}` },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 8 },
  title: { color: '#fff', fontSize: 26, lineHeight: 34 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 14, paddingHorizontal: 10, height: 34 },
  chipText: { color: '#fff', fontFamily: FONT.black, fontSize: 13, lineHeight: 18 },
  count: { color: 'rgba(255,255,255,0.7)', fontFamily: FONT.heavy, fontSize: 12 },
  seg: { flexDirection: 'row', borderRadius: 15, backgroundColor: INK, padding: 2 },
  segOn: { borderRadius: 11, paddingHorizontal: 13, paddingVertical: 5, backgroundColor: S.pink },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  rowLabel: { color: '#fff', fontFamily: FONT.heavy, fontSize: 15, flexShrink: 1 },
  rowValue: { color: S.gold, fontFamily: FONT.black, fontSize: 15 },
});
