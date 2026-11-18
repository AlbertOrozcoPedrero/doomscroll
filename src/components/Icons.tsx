import { Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

/** Line icons for actions (24×24 grid, Instagram-like). Used on the post rail and everywhere an action is referenced. */
export type IconName = 'heart' | 'flag' | 'bookmark' | 'share' | 'bag' | 'more' | 'exit' | 'eye' | 'link' | 'sparkle' | 'flame' | 'bolt' | 'dot';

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
  // rare
  sparkle: 'M11 2.5l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM19 15.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z',
  // viral
  flame: 'M12 21.5c-3.9 0-6.5-2.6-6.5-6.2 0-3.4 2.3-5.2 3.6-7.6.6 1.5.6 2.8 1.7 3.6.3-3.2 1.7-5.8 4.2-8.3.2 3.5 1.6 5.4 2.9 7.3 1 1.5 1.6 3 1.6 5 0 3.6-3.1 6.2-7.5 6.2z',
  // a combo landed on this post
  bolt: 'M13.5 2.5 4.5 13.5h6.5l-1 8 9-11h-6.5z',
  dot: 'M12 12h.01',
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
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {shadow && <Path d={PATHS[name]} stroke="rgba(0,0,0,0.35)" strokeWidth={strokeWidth + 2} fill="none" strokeLinejoin="round" strokeLinecap="round" />}
      <Path d={PATHS[name]} stroke={fill ?? color} strokeWidth={strokeWidth} fill={fill ?? 'none'} strokeLinejoin="round" strokeLinecap="round" />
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
const EMOJI_ICON: Record<string, IconName> = { '❤️': 'heart', '🚩': 'flag', '🔖': 'bookmark', '🎒': 'bag', '👀': 'eye', '📤': 'share' };

/** Renders an object's emoji, or the action icon it stands for (filled, in its colour). */
export function Glyph({ emoji, size, style }: { emoji: string; size: number; style?: object }) {
  const name = EMOJI_ICON[emoji];
  if (!name) return <Text style={[{ fontSize: size }, style]}>{emoji}</Text>;
  const c = ICON_COLOR[name] ?? '#fff';
  const filled = name === 'heart' || name === 'bookmark' || name === 'flag';
  return <Icon name={name} size={size * 1.1} color={c} fill={filled ? c : undefined} strokeWidth={2.2} />;
}
