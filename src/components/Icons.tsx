import { Fragment, isValidElement, ReactElement, ReactNode } from 'react';
import { StyleSheet, Text, TextStyle, View } from 'react-native';
import type { TypeId } from '../game/types';
import { TYPES } from '../game/content';
import Svg, { Path } from 'react-native-svg';

/** Line icons for actions (24×24 grid, Instagram-like). Used on the post rail and everywhere an action is referenced. */
export type IconName = 'heart' | 'flag' | 'bookmark' | 'share' | 'bag' | 'more' | 'exit' | 'eye' | 'link' | 'sparkle' | 'flame' | 'bolt' | 'dot' | 'arrow' | 'star'
  | 'check' | 'close' | 'menu' | 'gear' | 'moon' | 'sun' | 'cart' | 'box' | 'refresh' | 'target' | 'tag' | 'hash' | 'phone' | 'plus'
  | 'battery' | 'batteryLow' | 'skip' | 'bed' | 'warning' | 'trophy' | 'skull' | 'tv' | 'zzz' | 'repeat' | 'mute' | 'noPhone'
  | 'dizzy' | 'yawn' | 'shield' | 'chart' | 'people' | 'radioOn' | 'radioOff' | 'faceAwake' | 'faceTired' | 'faceSleepy' | 'faceAsleep';

const PATHS: Record<IconName, string> = {
  heart:
    'M12 20.5s-7.6-4.6-9.6-9.3C1 7.9 3.1 4.4 6.7 4.4c2.2 0 3.7 1.2 5.3 3.1 1.6-1.9 3.1-3.1 5.3-3.1 3.6 0 5.7 3.5 4.3 6.8-2 4.7-9.6 9.3-9.6 9.3z',
  flag: 'M5.5 21V4.5M5.5 4.5c3-1.6 5.6 1.6 8.6 0 1.6-.8 3-1 4.4-.6v9.2c-1.4-.4-2.8-.2-4.4.6-3 1.6-5.6-1.6-8.6 0',
  bookmark: 'M6.5 3.5h11a1 1 0 0 1 1 1v16.2l-6.5-4.4-6.5 4.4V4.5a1 1 0 0 1 1-1z',
  share: 'M21.5 2.5 10.6 13.4M21.5 2.5l-6.8 19-4.1-8.1-8.1-4.1 19-6.8z',
  bag: 'M5.2 8.5h13.6l-1 11.6a1.5 1.5 0 0 1-1.5 1.4H7.7a1.5 1.5 0 0 1-1.5-1.4zM8.8 8.5V7a3.2 3.2 0 0 1 6.4 0v1.5M9.5 13h5',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  exit: 'M13.5 4h4.5a1.5 1.5 0 0 1 1.5 1.5v13a1.5 1.5 0 0 1-1.5 1.5h-4.5M9 16.5 4.5 12 9 7.5M4.5 12h10.5',
  // "Seen": an open eye
  eye: 'M1.8 12S5.5 5.2 12 5.2 22.2 12 22.2 12 18.5 18.8 12 18.8 1.8 12 1.8 12zM12 8.8a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4z',
  // linked effects (combos)
  link: 'M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1.2 1.2M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2',
  // the fake "All" category (your mum takes any post)
  star: 'M12 2.8l2.8 5.7 6.3.9-4.55 4.45 1.07 6.25L12 17.15 6.38 20.1l1.07-6.25L2.9 9.4l6.3-.9z',
  // rare
  sparkle: 'M11 2.5l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM19 15.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z',
  // viral
  flame: 'M12 21.5c-4 0-7-2.8-7-6.6 0-3.1 1.8-5 3.4-6.9.4 1.4 1.2 2.4 2.4 2.9-.3-3.2 1-6.2 3.7-8.4.3 2.9 1.5 4.7 3 6.4 1.4 1.6 2.5 3.4 2.5 6 0 3.8-3.4 6.6-8 6.6zM12 21.5c-1.9 0-3.2-1.3-3.2-3 0-1.8 1.4-2.9 2.3-4.4.5 1.3 1.4 1.9 2.2 2.5.8.6 1.9 1.4 1.9 2.4 0 1.5-1.4 2.5-3.2 2.5z',
  // a combo landed on this post
  bolt: 'M13.5 2.5 4.5 13.5h6.5l-1 8 9-11h-6.5z',
  dot: 'M12 12h.01',
  arrow: 'M4 12h15M13.5 6.5 19 12l-5.5 5.5',
  check: 'M4.5 12.5l5 5 10-11',
  close: 'M6 6l12 12M18 6 6 18',
  menu: 'M4 7h16M4 12h16M4 17h16',
  gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM19.4 13.5l1.6 1.2-2 3.5-1.9-.7a7 7 0 0 1-1.9 1.1l-.3 2h-4l-.3-2a7 7 0 0 1-1.9-1.1l-1.9.7-2-3.5 1.6-1.2a7 7 0 0 1 0-2.9L2.9 9.2l2-3.5 1.9.7a7 7 0 0 1 1.9-1.1l.3-2h4l.3 2a7 7 0 0 1 1.9 1.1l1.9-.7 2 3.5-1.6 1.2a7 7 0 0 1 0 2.9z',
  moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8',
  cart: 'M3 4h2.5l2.2 10.5a1.5 1.5 0 0 0 1.5 1.2h8.2a1.5 1.5 0 0 0 1.5-1.1L20.5 8H6.3M9.5 20h.01M17 20h.01',
  box: 'M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5zM3.5 7.5 12 12l8.5-4.5M12 12v9',
  refresh: 'M20 12a8 8 0 0 1-13.7 5.7M4 12a8 8 0 0 1 13.7-5.7M17.5 2.5v4h-4M6.5 21.5v-4h4',
  target: 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M7 12a5 5 0 1 0 10 0 5 5 0 1 0-10 0M11.5 12h1',
  tag: 'M3.5 12.6V4.5a1 1 0 0 1 1-1h8.1l8 8a1.5 1.5 0 0 1 0 2.1l-6.9 6.9a1.5 1.5 0 0 1-2.1 0zM8 8h.01',
  hash: 'M5 9h15M4 15h15M10.5 3.5 8.5 20.5M15.5 3.5l-2 17',
  phone: 'M7 2.5h10a1.5 1.5 0 0 1 1.5 1.5v16a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 20V4A1.5 1.5 0 0 1 7 2.5zM11 18.5h2',
  plus: 'M12 5v14M5 12h14',
  battery: 'M3 8h15a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM21.5 10.5v3M5 10.5v3M8 10.5v3M11 10.5v3M14 10.5v3',
  batteryLow: 'M3 8h15a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM21.5 10.5v3M5 10.5v3',
  skip: 'M4 5.5 12 12l-8 6.5zM12 5.5 20 12l-8 6.5zM20.5 5v14',
  bed: 'M2.5 19V6M2.5 15h19v4M21.5 15v-3a3 3 0 0 0-3-3H10v6M6.5 11h.01',
  warning: 'M12 3.5 22 20.5H2zM12 10v4.5M12 17.5h.01',
  trophy: 'M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v1.5A3.5 3.5 0 0 0 7.5 11M17 6h3v1.5a3.5 3.5 0 0 1-3.5 3.5M12 14v4M8 21h8M9.5 18h5',
  skull: 'M12 3a8 8 0 0 0-8 8c0 2.9 1.5 4.6 3 5.5V20h10v-3.5c1.5-.9 3-2.6 3-5.5a8 8 0 0 0-8-8zM8.5 12h.01M15.5 12h.01M10.5 20v-2M13.5 20v-2',
  tv: 'M3.5 7h17a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1h-17a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1zM8 3l4 4 4-4',
  zzz: 'M4 9h6l-6 7h6M13 4h5l-5 6h5M17 13h4l-4 5h4',
  repeat: 'M4 11V9a3 3 0 0 1 3-3h12l-3-3M20 13v2a3 3 0 0 1-3 3H5l3 3',
  mute: 'M3.5 9.5h4l5-4v13l-5-4h-4zM16.5 9.5l5 5M21.5 9.5l-5 5',
  noPhone: 'M7 2.5h10a1.5 1.5 0 0 1 1.5 1.5v16a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 20V4A1.5 1.5 0 0 1 7 2.5zM3 3l18 18',
  dizzy: 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M7.5 8.5l3 3M10.5 8.5l-3 3M13.5 8.5l3 3M16.5 8.5l-3 3M9 16.5h6',
  yawn: 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M7.5 10h3M13.5 10h3M10 15.5a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  shield: 'M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z',
  chart: 'M3.5 20.5h17M5 16l4.5-5 3.5 3 6-7M15 7h4v4',
  people: 'M6 8a3 3 0 1 0 6 0 3 3 0 1 0-6 0M14.2 9a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M3.5 19.5c0-3.3 2.5-5.5 5.5-5.5s5.5 2.2 5.5 5.5M15.5 14.3c2.8 0 5 2 5 5.2',
  radioOn: 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M8.5 12a3.5 3.5 0 1 0 7 0 3.5 3.5 0 1 0-7 0',
  radioOff: 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0',
  faceAwake: 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M9 10h.01M15 10h.01M8.5 14.5a4.5 4.5 0 0 0 7 0',
  faceTired: 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M7.5 10.5h3M13.5 10.5h3M9 15.5h6',
  faceSleepy: 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M7.5 10.5q1.5 1.3 3 0M13.5 10.5q1.5 1.3 3 0M10.5 15.8a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0',
  faceAsleep: 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M7.5 10.5q1.5 1.3 3 0M13.5 10.5q1.5 1.3 3 0M9.5 15.5h5M17 2.5h3.5l-3.5 3.5h3.5',
};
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
  '✓': 'check', '✕': 'close', '☰': 'menu', '⚙️': 'gear', '🌙': 'moon', '☀️': 'sun', '🛒': 'cart', '📦': 'box', '🔄': 'refresh',
  '🎯': 'target', '🏷️': 'tag', '#️⃣': 'hash', '📱': 'phone', '📲': 'phone', '➕': 'plus', '🔋': 'battery', '🪫': 'batteryLow', '⏭': 'skip',
  '🛏️': 'bed', '⚠️': 'warning', '✨': 'sparkle', '⚡': 'bolt', '🔥': 'flame', '🏆': 'trophy', '💀': 'skull', '📺': 'tv', '😴': 'zzz',
  '🔁': 'repeat', '🛍️': 'bag', '🏳️': 'flag', '🔇': 'mute', '📵': 'noPhone', '😵': 'dizzy', '🥱': 'yawn', '🛡️': 'shield',
  '⬆️': 'chart', '👤': 'people', '🔌': 'battery', '🥤': 'bolt', '🔦': 'sparkle', '🔅': 'sun', '💤': 'zzz',
  '📈': 'chart', '🫂': 'people', '🏃': 'repeat', '😑': 'faceTired', '😪': 'faceSleepy', '🔘': 'radioOn', '⚪': 'radioOff', '🔗': 'link',
};
/** Same emoji with or without the variation selector (U+FE0F). */
const norm = (e: string) => e.replace(/\uFE0F/g, '');
const EMOJI_ICON_N: Record<string, IconName> = Object.fromEntries(Object.entries(EMOJI_ICON).map(([k, v]) => [norm(k), v]));
export const emojiIcon = (e: string): IconName | undefined => EMOJI_ICON_N[norm(e)];
const escapeRe = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Matches 🧠 or any emoji that has an icon (with optional U+FE0F). */
const ICON_RE = new RegExp(`(🧠|${Object.keys(EMOJI_ICON_N).map(escapeRe).join('|')})\uFE0F?`, 'u');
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

// ---------------- category icons ----------------
const TYPE_PATHS: Record<TypeId, string> = {
  pets: 'M7.8 16c0-2.3 1.9-4 4.2-4s4.2 1.7 4.2 4c0 2.4-1.9 3.8-4.2 3.8S7.8 18.4 7.8 16zM3.4 10.4a1.7 2.1 0 1 0 3.4 0 1.7 2.1 0 1 0-3.4 0M7 5.6a1.8 2.2 0 1 0 3.6 0 1.8 2.2 0 1 0-3.6 0M13.4 5.6a1.8 2.2 0 1 0 3.6 0 1.8 2.2 0 1 0-3.6 0M17.2 10.4a1.7 2.1 0 1 0 3.4 0 1.7 2.1 0 1 0-3.4 0',
  memes: 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M7.3 10l1.8-1.3 1.8 1.3M13.1 10l1.8-1.3 1.8 1.3M7.5 13.5h9a4.5 4.5 0 0 1-9 0z',
  food: 'M3.5 11.5h17a8.5 7.5 0 0 1-17 0zM9 20h6M13.5 8.5l6-5.5M10.5 8.5l5-6',
  travel: 'M21 15.5 13.5 11V5a1.5 1.5 0 0 0-3 0v6L3 15.5v2l7.5-2.3v3.6l-2 1.5v1.5l3.5-1 3.5 1v-1.5l-2-1.5v-3.6l7.5 2.3z',
  fitness: 'M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11',
  friends: 'M6 8a3 3 0 1 0 6 0 3 3 0 1 0-6 0M14.2 9a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M3.5 19.5c0-3.3 2.5-5.5 5.5-5.5s5.5 2.2 5.5 5.5M15.5 14.3c2.8 0 5 2 5 5.2',
  drama: 'M4.5 9.5h12v4a5.5 5.5 0 0 1-5.5 5.5h-1A5.5 5.5 0 0 1 4.5 13.5zM16.5 10.5h1.3a2.6 2.6 0 0 1 0 5.2h-1.6M8.2 3.5c-.9 1 .9 2 0 3.2M12.2 3.5c-.9 1 .9 2 0 3.2M3.5 21h14',
  news: 'M4.5 5h11.5v13.5a1.5 1.5 0 0 0 1.5 1.5H6a1.5 1.5 0 0 1-1.5-1.5zM16 9h3.5v9.5a1.5 1.5 0 0 1-3 0M7.5 8.5h5.5M7.5 12h5.5M7.5 15.5h3.5',
  ads: 'M3.5 10v4h3l8 4.5v-13l-8 4.5zM6.5 14l1.4 5.5h2.4L9.2 14.6M18 9.5a3.5 3.5 0 0 1 0 5M20.2 7.2a6.5 6.5 0 0 1 0 9.6',
  crypto: 'M12 2.5c3.4 2.4 4.9 6 4.4 10.4L14.5 15.5h-5l-1.9-2.6C7.1 8.5 8.6 4.9 12 2.5zM10.6 9.5a1.4 1.4 0 1 0 2.8 0 1.4 1.4 0 1 0-2.8 0M9.5 15.5l-2.6 2.6.8 2.4 2.6-1.6M14.5 15.5l2.6 2.6-.8 2.4-2.6-1.6M12 18v3.5',
  asmr: 'M4 15v-3a8 8 0 0 1 16 0v3M4 14.5h3.2v6H5.5A1.5 1.5 0 0 1 4 19zM20 14.5h-3.2v6h1.7A1.5 1.5 0 0 0 20 19z',
  ex: 'M12 20.5s-7.6-4.6-9.6-9.3C1 7.9 3.1 4.4 6.7 4.4c2.2 0 3.7 1.2 5.3 3.1 1.6-1.9 3.1-3.1 5.3-3.1 3.6 0 5.7 3.5 4.3 6.8-2 4.7-9.6 9.3-9.6 9.3zM12 7.5l-1.8 3.6 3.2 2.1-1.6 3.6',
};

/** Line icon for a post category (replaces the category emoji in chips and cards). */
export function TypeIcon({ type, size = 16, color = '#fff', strokeWidth = 2 }: { type: TypeId; size?: number; color?: string; strokeWidth?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={TYPE_PATHS[type]} stroke={color} strokeWidth={strokeWidth} fill="none" strokeLinejoin="round" strokeLinecap="round" />
    </Svg>
  );
}

// ---------------- 🧠 ----------------
const BRAIN = 'M12 4.6c-.8-1.3-2.3-2-3.8-1.7-1.6.3-2.7 1.6-2.8 3.1-1.6.4-2.6 1.9-2.4 3.5-1.2.9-1.6 2.5-1 3.9-.5 1.5.1 3.1 1.5 3.9.1 1.8 1.7 3.2 3.5 3.1 1.1 1.2 3 1.4 5 .1 2 1.3 3.9 1.1 5-.1 1.8.1 3.4-1.3 3.5-3.1 1.4-.8 2-2.4 1.5-3.9.6-1.4.2-3-1-3.9.2-1.6-.8-3.1-2.4-3.5-.1-1.5-1.2-2.8-2.8-3.1-1.5-.3-3 .4-3.8 1.7z';
const BRAIN_FOLDS = 'M12 4.6v15.9M8.6 8.6c1.1.1 1.9 1 1.9 2.1M15.4 8.6c-1.1.1-1.9 1-1.9 2.1M6.6 13.2c1.3.2 2.2 1.3 2.1 2.6M17.4 13.2c-1.3.2-2.2 1.3-2.1 2.6M9.5 12.2c.9.3 1.6 1 1.8 1.9M14.5 12.2c-.9.3-1.6 1-1.8 1.9';

/** The game's currency icon (replaces the 🧠 emoji). */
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
        if (part === '🧠' || emojiIcon(part)) {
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
