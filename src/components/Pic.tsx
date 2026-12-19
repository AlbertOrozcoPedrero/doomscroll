/**
 * A post picture (assets/posts, a girl's selfie…), drawn with expo-image: decoded once and kept in memory
 * and on disk, so a screen that opens again (the gallery, the next night) shows it at once instead of
 * loading it again. `preloadPics` warms the cache before a screen needs them (a night's pictures at its start).
 */
import { Asset } from 'expo-asset';
import { Image, ImageContentFit } from 'expo-image';
import { ImageSourcePropType, ImageStyle, StyleProp } from 'react-native';
import { nightPics, planNightArt } from '../game/postArt';
import { nightSeed } from '../game/rng';
import { DeckCard, NightArt, SaveData } from '../game/types';
import { PICS } from './postArt.generated';

export function Pic({ source, style, fit = 'cover', testID, accessibilityLabel }: { source: ImageSourcePropType; style?: StyleProp<ImageStyle>; fit?: ImageContentFit; testID?: string; accessibilityLabel?: string }) {
  return <Image source={source as number} style={style} contentFit={fit} cachePolicy="memory-disk" transition={0} recyclingKey={typeof source === 'number' ? String(source) : undefined} testID={testID} accessibilityLabel={accessibilityLabel} />;
}

/** Load these pictures into the memory cache now (the ones already there cost nothing). Never throws. */
export async function preloadPics(sources: number[]): Promise<void> {
  const uris = [...new Set(sources)].map((s) => Asset.fromModule(s).uri).filter(Boolean);
  if (!uris.length) return;
  await Image.prefetch(uris, 'memory-disk').catch(() => false);
}

/** Preload what a night will show (its first two passes through the deck: postArt.ts nightPics) */
export const preloadNight = (art: NightArt, deck: DeckCard[]) => preloadPics(nightPics(art, deck).map((id) => PICS[id]).filter((x) => x !== undefined));

/** Preload the coming night's pictures before it starts (its pictures are known from the save: the night's seed) */
export const preloadNextNight = (save: Pick<SaveData, 'seed' | 'day' | 'deck'>) => preloadNight(planNightArt(nightSeed(save.seed, save.day)), save.deck ?? []);
