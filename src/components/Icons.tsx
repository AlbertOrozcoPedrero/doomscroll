import { Fragment, isValidElement, ReactElement, ReactNode } from 'react';
import { StyleSheet, Text, TextStyle, View } from 'react-native';
import type { TypeId } from '../game/types';
import { TYPES } from '../game/content';
import { APP_GLYPH, APP_MAP } from '../game/apps';
import Svg, { Path } from 'react-native-svg';
import { BRAIN, BRAIN_FOLDS, IconName, PATHS, TYPE_PATHS } from './iconPaths';
export type { IconName } from './iconPaths';

export const ICON_NAMES = Object.keys(PATHS) as IconName[];
export const isIconName = (s: string | undefined): s is IconName => !!s && (ICON_NAMES as string[]).includes(s);

/** The colour each action uses when "on" (liked, saved…). */
export const ICON_COLOR: Partial<Record<IconName, string>> = {
  heart: '#ff3b5c',
  share: '#5ec8ff',
  bookmark: '#ffd23f',
  flag: '#ff8a3d',
  eye: '#8ab4ff',
  bag: '#c9a7ff',
  sparkle: '#ffcc33',
  flame: '#ff4dd2',
  bolt: '#ffd23f',
  link: '#ffffff',
  lighthouse: '#ffd166',
};

interface Props {
  name: IconName;
  size?: number;
  color?: string;
  /** Filled (active) state */
  fill?: string;
  strokeWidth?: number;
  /** Dark outline so white icons read on bright posts (on by default) */
  shadow?: boolean;
}

export function Icon({ name, size = 30, color = '#fff', fill, strokeWidth: sw = 2, shadow = true }: Props) {
  const strokeWidth = name === 'more' || name === 'dot' ? 3.6 : sw;
  const solidInner = name === 'radioOn';
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {shadow && <Path d={PATHS[name]} stroke="rgba(0,0,0,0.35)" strokeWidth={strokeWidth + 2} fill="none" strokeLinejoin="round" strokeLinecap="round" />}
      <Path d={PATHS[name]} stroke={fill ?? color} strokeWidth={strokeWidth} fill={fill ?? (solidInner ? 'none' : 'none')} fillRule="evenodd" strokeLinejoin="round" strokeLinecap="round" />
      {solidInner && <Path d="M8.5 12a3.5 3.5 0 1 0 7 0 3.5 3.5 0 1 0-7 0" fill={color} />}
    </Svg>
  );
}

/** Icon + text on one line, e.g. a section title or a stat label. */
export function IconLabel({ icon, text, color = '#fff', size = 15, weight = '800', iconColor, fill }: { icon: IconName; text: string; color?: string; size?: number; weight?: '600' | '700' | '800' | '900'; iconColor?: string; fill?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: Math.round(size * 0.35) }}>
      <Icon name={icon} size={Math.round(size * 1.15)} color={iconColor ?? color} fill={fill} shadow={false} />
      <Text style={{ color, fontSize: size, fontWeight: weight }}>{text}</Text>
    </View>
  );
}

/** Emojis that stand for an action are drawn with the matching icon instead. */
const EMOJI_ICON: Record<string, IconName> = {
  '❤️': 'heart', '🚩': 'flag', '🔖': 'bookmark', '🎒': 'bag', '👀': 'eye', '📤': 'share',
  '✓': 'check', '✕': 'close', '☰': 'menu', '⚙️': 'gear', '🌙': 'moon', '☀️': 'sun', '🛒': 'cart', '📦': 'pack', '🔄': 'refresh',
  '🎯': 'target', '🏷️': 'tag', '#️⃣': 'hash', '📱': 'phone', '📲': 'phone', '➕': 'plus', '🔋': 'battery', '🪫': 'batteryLow', '⏭': 'skip',
  '🛏️': 'bed', '⚠️': 'warning', '✨': 'sparkle', '⚡': 'bolt', '🔥': 'flame', '🏆': 'trophy', '💀': 'skull', '📺': 'tv', '😴': 'zzz',
  '🔁': 'repeat', '🛍️': 'bag', '🏳️': 'flag', '🔇': 'mute', '📵': 'noPhone', '😵': 'dizzy', '🥱': 'yawn', '🛡️': 'shield',
  '⬆️': 'chart', '👤': 'people', '🔌': 'battery', '🥤': 'bolt', '🔦': 'sparkle', '🔅': 'sun', '💤': 'zzz',
  '☕': 'cup', '🎮': 'gamepad', '❓': 'question', '🎁': 'gift', '🎰': 'coin', '📸': 'camera', '🎞️': 'film', '🚪': 'door', '🦵': 'knee',
  '📈': 'chart', '🗼': 'lighthouse', '🫂': 'people', '🏃': 'repeat', '😑': 'faceTired', '😪': 'faceSleepy', '🔘': 'radioOn', '⚪': 'radioOff', '🔗': 'link',
};
/** Same emoji with or without the variation selector (U+FE0F). */
const norm = (e: string) => e.replace(/\uFE0F/g, '');
const EMOJI_ICON_N: Record<string, IconName> = Object.fromEntries(Object.entries(EMOJI_ICON).map(([k, v]) => [norm(k), v]));
export const emojiIcon = (e: string): IconName | undefined => EMOJI_ICON_N[norm(e)];
const escapeRe = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Matches 🧠 or any emoji that has an icon (with optional U+FE0F). */
const ICON_RE = new RegExp(`(🧠|👑|${Object.keys(EMOJI_ICON_N).map(escapeRe).join('|')})\uFE0F?`, 'u');
const ICON_SPLIT = new RegExp(ICON_RE.source, 'gu');

/** Renders an object's emoji, or the action icon it stands for (filled, in its colour). */
/** `mono`: plain white outline, for art where every icon should look the same (e.g. the shop packs). */
export function Glyph({ emoji, size, style, mono }: { emoji: string; size: number; style?: object; mono?: boolean }) {
  const name = emojiIcon(emoji);
  const type = TYPES.find((t) => t.icon === emoji)?.id;
  if (type) return <TypeIcon type={type} size={size} strokeWidth={1.8} />;
  if (!name) return <Text style={[{ fontSize: size }, style]}>{emoji}</Text>;
  if (mono) return <Icon name={name} size={size * 1.1} color="#fff" strokeWidth={2.2} />;
  const c = ICON_COLOR[name] ?? '#fff';
  const filled = name === 'heart' || name === 'bookmark' || name === 'flag';
  return <Icon name={name} size={size * 1.1} color={c} fill={filled ? c : undefined} strokeWidth={2.2} />;
}

/** An account upgrade's icon: its glyph with a green "level up" badge (an up arrow) in the bottom-right corner. */
export function UpgradeGlyph({ emoji, size }: { emoji: string; size: number }) {
  const d = Math.max(14, Math.round(size * 0.46));
  return (
    <View style={{ width: size * 1.1, height: size * 1.1, alignItems: 'center', justifyContent: 'center' }} testID="upgrade-glyph">
      <Glyph emoji={emoji} size={size} />
      <View style={{ position: 'absolute', right: -d * 0.25, bottom: -d * 0.2, width: d, height: d, borderRadius: d / 2, backgroundColor: '#2fbf71', borderWidth: Math.max(1.5, d * 0.1), borderColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
        <Svg width={d * 0.62} height={d * 0.62} viewBox="0 0 24 24">
          <Path d="M12 20V5M5 11.5 12 4.5l7 7" stroke="#fff" strokeWidth={3.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </View>
    </View>
  );
}

/** An app's icon: its line icon, white, on a rounded square in the app's colour. */
export function AppGlyph({ id, size, radius, bare }: { id: string; size: number; radius?: number; /** just the line icon (the caller draws the square) */ bare?: boolean }) {
  const a = APP_MAP[id];
  if (!a) return null;
  const g = APP_GLYPH[id] ?? 'phone';
  const inner = size * 0.62;
  const icon = g.startsWith('type:') ? <TypeIcon type={g.slice(5) as TypeId} size={inner} strokeWidth={2.2} /> : <Icon name={g as IconName} size={inner} color="#fff" strokeWidth={2.2} shadow={false} />;
  if (bare) return icon;
  return <View style={{ width: size, height: size, borderRadius: radius ?? size * 0.26, backgroundColor: a.color, alignItems: 'center', justifyContent: 'center' }}>{icon}</View>;
}

// ---------------- category icons ----------------
/** Line icon for a post category (replaces the category emoji in chips and cards). */
export function TypeIcon({ type, size = 16, color = '#fff', strokeWidth = 2 }: { type: TypeId; size?: number; color?: string; strokeWidth?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={TYPE_PATHS[type]} stroke={color} strokeWidth={strokeWidth} fill="none" strokeLinejoin="round" strokeLinecap="round" />
    </Svg>
  );
}

// ---------------- 🧠 ----------------
/** The game's currency icon (replaces the 🧠 emoji). */
/**
 * Clout (the shop's money): a crown for now (placeholder: the icon is still to choose). Written 👑 in texts
 * (economy.CLOUT), drawn by IconText and RichText like 🧠.
 */
const CLOUT_PATH = 'M3.5 8.5 8 12l4-6.5 4 6.5 4.5-3.5-1.8 10H5.3z';
export const CLOUT_COLOR = '#c08bff';
export function Clout({ size = 16 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={CLOUT_PATH} fill={CLOUT_COLOR} stroke="#3d1f6b" strokeWidth={1.6} strokeLinejoin="round" />
      <Path d="M6 15.5h12" stroke="#3d1f6b" strokeWidth={1.4} strokeLinecap="round" />
    </Svg>
  );
}

export function Brain({ size = 16 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={BRAIN} fill="#ff9ec0" stroke="#9e2f5a" strokeWidth={1.6} strokeLinejoin="round" />
      <Path d={BRAIN_FOLDS} fill="none" stroke="#9e2f5a" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/**
 * <Text> that draws 🧠 and 🔗 as icons, sized to the font.
 * With no icons it is a plain <Text>. With icons it becomes a row of text pieces and icons,
 * all centred on one line (an icon *inside* a Text sits differently on iOS and web).
 */
type Seg = { t: 'text'; text: string; style: TextStyle } | { t: 'icon'; name: string; style: TextStyle } | { t: 'node'; node: ReactNode };
const LAYOUT_KEYS = ['margin', 'marginTop', 'marginBottom', 'marginLeft', 'marginRight', 'marginHorizontal', 'marginVertical', 'alignSelf', 'flex', 'flexShrink', 'flexGrow', 'position', 'top', 'left', 'right', 'bottom', 'width', 'maxWidth', 'minWidth'] as const;

export function IconText({ style, children, numberOfLines, testID }: { style?: TextStyle | (TextStyle | false | null | undefined)[]; children?: ReactNode; numberOfLines?: number; testID?: string }) {
  const flat = (StyleSheet.flatten(style) ?? {}) as TextStyle;
  const segs: Seg[] = [];
  let hasIcon = false;
  const walk = (node: ReactNode, st: TextStyle) => {
    if (node === null || node === undefined || node === false || node === true) return;
    if (typeof node === 'number') node = String(node);
    if (typeof node === 'string') {
      for (const part of node.split(ICON_SPLIT)) {
        if (!part || part === '\uFE0F') continue;
        if (part === '🧠' || part === '👑' || emojiIcon(part)) {
          hasIcon = true;
          segs.push({ t: 'icon', name: part, style: st });
        } else segs.push({ t: 'text', text: part, style: st });
      }
      return;
    }
    if (Array.isArray(node)) return node.forEach((n) => walk(n, st));
    if (isValidElement(node) && node.type === Text) {
      const el = node as ReactElement<{ children?: ReactNode; style?: TextStyle }>;
      return walk(el.props.children, { ...st, ...((StyleSheet.flatten(el.props.style) ?? {}) as TextStyle) });
    }
    if (isValidElement(node) && (node.type === Fragment || node.type === TextFrag)) {
      return walk((node as ReactElement<{ children?: ReactNode }>).props.children, st);
    }
    segs.push({ t: 'node', node });
  };
  walk(children, flat);
  if (!hasIcon) {
    return (
      <Text style={style} numberOfLines={numberOfLines} testID={testID}>
        {children}
      </Text>
    );
  }
  const layout: Record<string, unknown> = {};
  const textStyle: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(flat)) ((LAYOUT_KEYS as readonly string[]).includes(k) ? layout : textStyle)[k] = v;
  const justify = flat.textAlign === 'center' ? 'center' : flat.textAlign === 'right' ? 'flex-end' : 'flex-start';
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', justifyContent: justify }, layout]} testID={testID}>
      {segs.map((sg, i) => {
        if (sg.t === 'node') return <TextFrag key={i}>{sg.node}</TextFrag>;
        const own = { ...textStyle, ...Object.fromEntries(Object.entries(sg.style).filter(([k]) => !(LAYOUT_KEYS as readonly string[]).includes(k))) } as TextStyle;
        const fs = (own.fontSize as number) ?? 14;
        if (sg.t === 'icon') {
          const sz = Math.round(fs * 1.2);
          if (sg.name === '👑')
            return (
              <View key={i} style={{ marginHorizontal: 1 }}>
                <Clout size={sz} />
              </View>
            );
          if (sg.name === '🧠')
            return (
              <View key={i} style={{ marginHorizontal: 1 }}>
                <Brain size={sz} />
              </View>
            );
          const nm = emojiIcon(sg.name)!;
          return (
            <View key={i} style={{ marginHorizontal: 1 }}>
              <Icon name={nm} size={sz} color={ICON_COLOR[nm] ?? (own.color as string) ?? '#fff'} fill={nm === 'heart' ? ICON_COLOR.heart : undefined} shadow={false} />
            </View>
          );
        }
        return (
          <Text key={i} style={own}>
            {sg.text}
          </Text>
        );
      })}
    </View>
  );
}
function TextFrag({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
