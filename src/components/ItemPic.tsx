/**
 * A friend's or an object's picture, by its alias, everywhere it's shown small (your bar, the store, the gift boxes, object
 * packs, tooltips). None made yet (scripts/friend-panels.ts): its emoji. `radius`: its corners (a friend: half its size).
 */
import { Text } from 'react-native';
import { FRIEND_MAP } from '../game/friends';
import { OBJECT_MAP } from '../game/objects';
import { FRIEND_ART, OBJECT_ART } from './friendArt.generated';
import { Pic } from './Pic';

export function ItemPic({ id, size, height = size, radius = FRIEND_MAP[id] ? size / 2 : 0 }: { id: string; size: number; height?: number; radius?: number }) {
  const art = FRIEND_ART[id]?.on ?? OBJECT_ART[id];
  if (art === undefined) return <Text style={{ fontSize: Math.round(height * 0.5) }}>{(FRIEND_MAP[id] ?? OBJECT_MAP[id])?.emoji}</Text>;
  return <Pic source={art} style={{ width: size, height, borderRadius: radius }} testID={`item-pic-${id}`} />;
}
