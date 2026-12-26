/** A character (game/characters.ts) in the screens: their face, their selection portrait and their chibi */
import { LinearGradient } from 'expo-linear-gradient';
import { StyleProp, View, ViewStyle } from 'react-native';
import { CHARACTER_MAP } from '../game/characters';
import { TYPE_MAP } from '../game/content';
import { GiftGirl } from '../game/giftShop';
import { TypeId } from '../game/types';
import { CHIBI, ChibiMood, FACES, PORTRAITS, TILES } from './characterArt.generated';
import { Face, GIRL_CUT } from './GirlFace';
import { TypeIcon } from './Icons';
import { Pic } from './Pic';
import { PICS } from './postArt.generated';

/** A category's two colours */
export const typeColors = (type: TypeId) => TYPE_MAP[type].colors[0] as [string, string];

export const hasFace = (id: string) => id in GIRL_CUT || id in FACES;

/** Their face in a circle (none: their category's icon) */
export function CharacterFace({ id, size }: { id: string; size: number }) {
  if (id in GIRL_CUT) return <Face who={id as GiftGirl} size={size} />;
  const type = CHARACTER_MAP[id]?.category ?? 'ads';
  // (the bad posts' girls have no cut-out: their portrait's top)
  const art = FACES[id] ?? PORTRAITS[id] ?? PICS[`${id}-1`];
  return (
    <LinearGradient colors={typeColors(type)} style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
      {art !== undefined ? <Pic source={art} style={{ width: size, height: size }} /> : <TypeIcon type={type} size={size * 0.55} />}
    </LinearGradient>
  );
}

/** Their selection portrait cropped to the face, filling a roster tile (portrait not made yet: their face, else the icon, on their category's colours) */
export function CharacterTile({ id, width, height }: { id: string; width: number; height: number }) {
  const type = CHARACTER_MAP[id]?.category ?? 'ads';
  const art = TILES[id] ?? FACES[id];
  return (
    <LinearGradient colors={typeColors(type)} style={{ width, height, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
      {art !== undefined ? <Pic source={art} style={{ width, height }} keep /> : id in GIRL_CUT ? <Face who={id as GiftGirl} size={height} bare /> : <TypeIcon type={type} size={width * 0.55} />}
    </LinearGradient>
  );
}

/** Their selection portrait, filling its box (not made yet: one of their pictures; none either: their category's colours and icon) */
export function CharacterPortrait({ id, style, testID }: { id: string; style?: StyleProp<ViewStyle>; testID?: string }) {
  const type = CHARACTER_MAP[id]?.category ?? 'ads';
  const art = PORTRAITS[id] ?? PICS[`${id}-1`];
  return (
    <LinearGradient colors={typeColors(type)} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[{ overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }, style]} testID={testID}>
      {art !== undefined ? <Pic source={art} style={{ width: '100%', height: '100%' }} keep /> : <TypeIcon type={type} size={96} strokeWidth={1.8} />}
    </LinearGradient>
  );
}

/** A sticker's shadow: its own shape in black, see-through, down and to the right of it (render it first, behind) */
export function ChibiShadow({ id, mood, width, height, up = 1 }: { id: string; mood: ChibiMood; width: number; height: number; up?: number }) {
  const art = CHIBI[id]?.[mood];
  if (art === undefined) return null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: width * 0.05 * up, top: height * 0.045 * up, opacity: 0.4 }} testID="chibi-shadow">
      <Pic source={art} style={{ width, height }} fit="contain" tintColor="#000" keep />
    </View>
  );
}

/** Their chibi sticker, `height` tall, with its shadow (nothing when it isn't made yet) */
export function Chibi({ id, mood, height, style, shadow = true }: { id: string; mood: ChibiMood; height: number; style?: StyleProp<ViewStyle>; shadow?: boolean }) {
  const art = CHIBI[id]?.[mood];
  if (art === undefined) return null;
  return (
    <View style={style} pointerEvents="none">
      {shadow && <ChibiShadow id={id} mood={mood} width={height * 0.72} height={height} />}
      <Pic source={art} style={{ width: height * 0.72, height }} fit="contain" testID={`chibi-${id}-${mood}`} />
    </View>
  );
}
