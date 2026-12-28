/**
 * A friend's or an object's picture, by its alias, everywhere it's shown small (your bar, the store, the gift boxes, object
 * packs, tooltips). None made yet (scripts/friend-panels.ts): its emoji. `radius`: its corners (a friend: half its size).
 */
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { friendOf, friendBase } from '../game/friends';
import { OBJECT_MAP } from '../game/objects';
import { RARITY } from '../theme';
import { FRIEND_ART, OBJECT_ART } from './friendArt.generated';
import { Pic } from './Pic';
import { RarityIcon } from './PostLook';
import type { Buzz } from '../game/types';

export function ItemPic({ id, size, height = size, radius = friendOf(id) ? size / 2 : 0 }: { id: string; size: number; height?: number; radius?: number }) {
  const art = FRIEND_ART[friendBase(id)]?.on ?? OBJECT_ART[id];
  if (art === undefined) return <Text style={{ fontSize: Math.round(height * 0.5) }}>{(friendOf(id) ?? OBJECT_MAP[id])?.emoji}</Text>;
  return <Pic source={art} style={{ width: size, height, borderRadius: radius }} testID={`item-pic-${id}`} />;
}

/** how big it is in the store: as big as its card allows (what it does is in the tooltip) */
export const STORE_PIC = 102;
/** Its picture as in the store: big, its border its rarity (a friend: round) */
export function StorePic({ id, buzz, style }: { id: string; /** a friend that's Hyped, Trending or Viral */ buzz?: Buzz; style?: StyleProp<ViewStyle> }) {
  const f = friendOf(id);
  if (f)
    return (
      <View style={[styles.friend, { borderColor: RARITY[f.rarity].color }, style]}>
        <ItemPic id={id} size={STORE_PIC - 6} />
        {buzz && <RarityIcon rarity={buzz} size={30} style={styles.buzz} testID={`buzz-${id}`} />}
      </View>
    );
  return (
    <View style={[styles.object, { borderColor: RARITY[OBJECT_MAP[id].tier].color }, style]}>
      <ItemPic id={id} size={STORE_PIC - 6} radius={9} />
    </View>
  );
}

const styles = StyleSheet.create({
  friend: { width: STORE_PIC, height: STORE_PIC, borderRadius: STORE_PIC / 2, borderWidth: 3, alignItems: 'center', justifyContent: 'center', backgroundColor: '#2c2645' },
  buzz: { position: 'absolute', right: -3, bottom: -3 },
  object: { width: STORE_PIC, height: STORE_PIC, borderRadius: 12, borderWidth: 3, alignItems: 'center', justifyContent: 'center', backgroundColor: '#ffffff' },
});
