/**
 * How good posts and bombs look in every minigame: good posts keep their bright category
 * colours; bombs (Your ex, Ads, Doom news) are near-black with a red rim, a red icon and a skull badge,
 * so they read as "don't" at a glance.
 */
import { StyleSheet, View } from 'react-native';
import { TYPE_MAP, TYPES } from '../../game/content';
import { BOMB_TYPES } from '../../game/minigames';
import { TypeId } from '../../game/types';
import { colors } from '../../theme';
import { Icon } from '../Icons';

export const GOOD_TYPES: TypeId[] = TYPES.filter((t) => t.positive).map((t) => t.id);
export const BAD_TYPES: TypeId[] = [...BOMB_TYPES];

export const BOMB_COLORS: [string, string] = ['#2a0508', '#0a0a0a'];
export const BOMB_RIM = colors.danger;
export const BOMB_ICON = '#ff6b6b';

/**
 * One clearly different colour per good category, for the puzzles where the colour is the thing you
 * match (Feed Sort, Post Crush): the category palettes are too close to each other (Pets / Food / Crypto
 * are all orange). `icon` is the icon colour on it.
 */
export const TILE: Partial<Record<TypeId, { colors: [string, string]; icon: string }>> = {
  pets: { colors: ['#ffa24d', '#ff6a2b'], icon: '#fff' },
  food: { colors: ['#ff6b8a', '#e0245e'], icon: '#fff' },
  crypto: { colors: ['#fff176', '#ffcc1f'], icon: '#7a4b00' },
  travel: { colors: ['#5aa9ff', '#2f6bff'], icon: '#fff' },
  drama: { colors: ['#6f7dff', '#3a2ac2'], icon: '#fff' },
  memes: { colors: ['#d08bff', '#9b3cf0'], icon: '#fff' },
  friends: { colors: ['#ff8fc4', '#f2387f'], icon: '#fff' },
  asmr: { colors: ['#ffffff', '#c9d6e3'], icon: '#4a5a70' },
  fitness: { colors: ['#5ee07a', '#1fa35a'], icon: '#fff' },
};
export const tileOf = (type: TypeId) => TILE[type] ?? { colors: TYPE_MAP[type].colors[0], icon: '#fff' };

/** A random type: a bomb type or a good one */
export const rollType = (rng: () => number, bomb: boolean): TypeId => {
  const list = bomb ? BAD_TYPES : GOOD_TYPES;
  return list[Math.floor(rng() * list.length)];
};
/** One of the type's palettes (good posts) or the bomb colours */
export const paletteFor = (rng: () => number, type: TypeId, bomb: boolean): [string, string] => {
  if (bomb) return BOMB_COLORS;
  const pal = TYPE_MAP[type].colors;
  return pal[Math.floor(rng() * pal.length)];
};

/** Red skull badge for a bomb's corner */
export function SkullBadge({ size }: { size: number }) {
  return (
    <View style={[styles.badge, { width: size, height: size, borderRadius: size / 2 }]} pointerEvents="none">
      <Icon name="skull" size={size * 0.7} color="#fff" />
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#fff' },
});
