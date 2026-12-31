/**
 * A post picture (assets/posts, a girl's selfie…), drawn with expo-image: decoded once and kept in memory
 * and on disk, so a screen that opens again (the gallery, the next night) shows it at once instead of
 * loading it again. `preloadPics` warms the cache before a screen needs them (preloads.ts: which ones, and when).
 */
import { Asset } from 'expo-asset';
import { Image, ImageContentFit } from 'expo-image';
import { useEffect, useState } from 'react';
import { ImageSourcePropType, ImageStyle, Platform, StyleProp } from 'react-native';
import { Feed, feedPic } from '../game/characters';
import { nightPics, planNightArt, shownPic } from '../game/postArt';
import { nightSeed } from '../game/rng';
import { DeckCard, NightArt, SaveData } from '../game/types';
import { Level, loadQueue } from './loadQueue';
import { PICS } from './postArt.generated';

interface PicProps {
  source: ImageSourcePropType;
  style?: StyleProp<ImageStyle>;
  fit?: ImageContentFit;
  /** this picture changes in place: the old one stays until the new one is ready (without it: blank until then, never the old one) */
  keep?: boolean;
  tintColor?: string;
  /** blurred this much */
  blur?: number;
  onLoad?: () => void;
  /** it's on the screen now */
  onDisplay?: () => void;
  onError?: () => void;
  testID?: string;
  accessibilityLabel?: string;
}

/** Every picture in the app goes through this one (the shop's repeated background is the exception: expo-image can't repeat) */
export function Pic({ source, style, fit = 'cover', keep, tintColor, blur, onLoad, onDisplay, onError, testID, accessibilityLabel }: PicProps) {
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
      blurRadius={blur}
      onLoad={onLoad}
      onDisplay={onDisplay}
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

const onWeb = Platform.OS === 'web' && typeof window !== 'undefined' && 'Image' in window;
type Where = 'disk' | 'memory-disk';
// (one queue for both, so they share its room: a picture is asked for as `where uri`)
const queue = loadQueue((key) => {
  const at = key.indexOf(' ');
  const uri = key.slice(at + 1);
  return onWeb ? warm(uri) : Image.prefetch([uri], key.slice(0, at) as Where);
});

/** Load these pictures ahead of time (the ones already there cost nothing), as soon as `level` says (loadQueue.ts). `disk`: a lot of them, on a phone only onto its disk (all decoded, they'd push each other, and the next post's, out of its memory). Never throws. */
export async function preloadPics(sources: (number | undefined)[], { level = 'now', disk = false }: { level?: Level; disk?: boolean } = {}): Promise<void> {
  const uris = [...new Set(sources)].filter((s) => s !== undefined).map((s) => Asset.fromModule(s).uri).filter(Boolean);
  const where: Where = disk && !onWeb ? 'disk' : 'memory-disk';
  await queue(uris.map((uri) => `${where} ${uri}`), level);
}

/** Preload what a night will show (its first two passes through the deck: postArt.ts nightPics) */
export const preloadNight = (art: NightArt, deck: DeckCard[], feed?: Feed) => preloadPics(nightPics(art, deck).map((id) => PICS[shownPic(feedPic(id, feed))]), { level: 'next', disk: true });

/** Preload the coming night's pictures before it starts (its pictures are known from the save: the night's seed) */
export const preloadNextNight = (save: Pick<SaveData, 'seed' | 'day' | 'deck' | 'feed'>) => preloadNight(planNightArt(nightSeed(save.seed, save.day)), save.deck ?? [], save.feed);
