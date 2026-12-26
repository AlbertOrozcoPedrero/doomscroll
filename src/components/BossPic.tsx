import { StyleProp, ImageStyle } from 'react-native';
import { BOSS_MAP } from '../game/bosses';
import type { BossId } from '../game/types';
import { BOSS_ART } from './gameArt.generated';
import { Glyph } from './Icons';
import { Pic } from './Pic';

/** A boss's face, the same everywhere: the week, its night, its tooltip, the Collection (round, unless `radius` says otherwise) */
export function BossPic({ id, size, radius = size / 2, style }: { id: BossId; size: number; radius?: number; style?: StyleProp<ImageStyle> }) {
  const art = BOSS_ART[id];
  if (art === undefined) return <Glyph emoji={BOSS_MAP[id].icon} size={size * 0.5} mono />;
  return <Pic source={art} style={[{ width: size, height: size, borderRadius: radius }, style]} testID={`boss-pic-${id}`} />;
}
