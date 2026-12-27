/**
 * A post picture (assets/posts, a girl's selfie…), drawn with expo-image: decoded once and kept in memory
 * and on disk, so a screen that opens again (the gallery, the next night) shows it at once instead of
 * loading it again. `preloadPics` warms the cache before a screen needs them (a night's pictures at its start).
 */
import { Asset } from 'expo-asset';
import { Image, ImageContentFit } from 'expo-image';
import { useEffect, useState } from 'react';
import { ImageSourcePropType, ImageStyle, Platform, StyleProp } from 'react-native';
import { Feed, feedPic } from '../game/characters';
import { nightPics, planNightArt, shownPic } from '../game/postArt';
import { nightSeed } from '../game/rng';
import { DeckCard, NightArt, SaveData } from '../game/types';
import { FACES, PORTRAITS, TILES } from './characterArt.generated';
import { PICS } from './postArt.generated';

interface PicProps {
  source: ImageSourcePropType;
  style?: StyleProp<ImageStyle>;
  fit?: ImageContentFit;
  /** this picture changes in place: the old one stays until the new one is ready (without it: blank until then, never the old one) */
  keep?: boolean;
  tintColor?: string;
  onLoad?: () => void;
  onError?: () => void;
  testID?: string;
  accessibilityLabel?: string;
}

/** Every picture in the app goes through this one (the shop's repeated background is the exception: expo-image can't repeat) */
export function Pic({ source, style, fit = 'cover', keep, tintColor, onLoad, onError, testID, accessibilityLabel }: PicProps) {
  const shown = useReady(source, !!keep);
  return (
    <Image
      source={shown as number}
      style={style}
      contentFit={fit}
      cachePolicy="memory-disk"
      transition={0}
      loading="eager"
      draggable={false}
      recyclingKey={!keep && typeof shown === 'number' ? String(shown) : undefined}
      tintColor={tintColor}
      onLoad={onLoad}
      onError={onError}
      testID={testID}
      accessibilityLabel={accessibilityLabel}
    />
  );
}

/** Web, `keep`: the source to draw, the last one until the new one is decoded (the phones' own image view already does this) */
function useReady(source: ImageSourcePropType, keep: boolean): ImageSourcePropType {
  const [ready, setReady] = useState(source);
  const wait = keep && Platform.OS === 'web' && typeof source === 'number';
  useEffect(() => {
    if (!wait || ready === source) return;
    let alive = true;
    warm(Asset.fromModule(source as number).uri).then(() => alive && setReady(source));
    return () => {
      alive = false;
    };
  }, [source, wait, ready]);
  return wait ? ready : source;
}

/** Web: the pictures already loaded, kept (the browser forgets them otherwise, and loads them again). The oldest go first. */
const WARM_MAX = 200;
const warmed = new Map<string, { img: HTMLImageElement; done: Promise<void> }>();
function warm(uri: string): Promise<void> {
  const had = warmed.get(uri);
  if (had) {
    warmed.delete(uri);
    warmed.set(uri, had);
    return had.done;
  }
  const img = new window.Image();
  img.src = uri;
  const done = img.decode().catch(() => void warmed.delete(uri));
  warmed.set(uri, { img, done });
  if (warmed.size > WARM_MAX) warmed.delete(warmed.keys().next().value!);
  return done;
}

/** Load these pictures into the memory cache now (the ones already there cost nothing). `disk`: a lot of them, on a phone only onto its disk (all decoded, they'd push each other, and the next post's, out of its memory). Never throws. */
export async function preloadPics(sources: number[], disk = false): Promise<void> {
  const uris = [...new Set(sources)].map((s) => Asset.fromModule(s).uri).filter(Boolean);
  if (!uris.length) return;
  if (Platform.OS === 'web' && typeof window !== 'undefined' && 'Image' in window) await Promise.all(uris.map(warm));
  else await Image.prefetch(uris, disk ? 'disk' : 'memory-disk').catch(() => false);
}

/** Preload the character select: its tiles; on the web its big portraits too (a phone has them in the app, and all of them decoded would fill its memory) */
export const preloadRoster = () => preloadPics([...Object.values(TILES), ...Object.values(FACES), ...(Platform.OS === 'web' ? Object.values(PORTRAITS) : [])]);

/** Preload what a night will show (its first two passes through the deck: postArt.ts nightPics) */
export const preloadNight = (art: NightArt, deck: DeckCard[], feed?: Feed) => preloadPics(nightPics(art, deck).map((id) => PICS[shownPic(feedPic(id, feed))]).filter((x) => x !== undefined), true);

/** Preload the coming night's pictures before it starts (its pictures are known from the save: the night's seed) */
export const preloadNextNight = (save: Pick<SaveData, 'seed' | 'day' | 'deck' | 'feed'>) => preloadNight(planNightArt(nightSeed(save.seed, save.day)), save.deck ?? [], save.feed);
