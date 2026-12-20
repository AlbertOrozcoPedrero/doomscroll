/**
 * A layer resolving on a hand's card: its icon pops up big (a spring) while its +N goes into the card's number,
 * then burns away (`burning`) with the same Skia burn as an object's change on a post (RevealLayer's shader): a
 * ragged ember edge eats it from the bottom up. The icon is drawn in Skia itself (its disc, ring and line icon, as
 * LayerMark draws it) into an image (drawAsImage), so it burns on the web too (Skia can't snapshot a view there).
 * No image (tests): it fades.
 */
import { ReactElement, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import { Canvas, Circle, drawAsImage, Group, Image, LinearGradient, Path, RoundedRect, Skia, SkImage, vec } from '@shopify/react-native-skia';
import type { LayerPart } from '../game/hands';
import type { FilterId, Rarity, SealId } from '../game/types';
import { PATHS, TYPE_PATHS } from './iconPaths';
import { TYPE_MAP } from '../game/content';
import type { TypeId } from '../game/types';
import type { IconName } from './iconPaths';
import { FRAME, SEAL_COLOR } from './PostLook';
import { ICON_COLOR } from './Icons';
import { RevealLayer } from './RevealLayer';

/** Its look: the disc's colours, its ring, the line icon (24 grid) and its ink, or a filter's drawn glyph */
function lookOf(part: LayerPart | 'like'): { bg?: string[]; ring?: string; icon?: IconName; ink: string; stroke: number; glyph?: FilterId; fill?: string } | null {
  // a like's heart: filled, with a white outline (as LikeBadge)
  if (part === 'like') return { icon: 'heart', ink: '#fff', stroke: 1.6 * 2.4, fill: ICON_COLOR.heart };
  if (part.layer === 'rarity' && part.id in FRAME) {
    const f = FRAME[part.id as Exclude<Rarity, 'common'>];
    return { bg: f.badgeBg, ring: '#fff', icon: ({ rare: 'sparkle', trending: 'bolt', viral: 'flame' } as const)[part.id as Exclude<Rarity, 'common'>], ink: f.ink, stroke: 2.8 };
  }
  if (part.layer === 'seal' && part.id in SEAL_COLOR) return { bg: [SEAL_COLOR[part.id as SealId].bg, SEAL_COLOR[part.id as SealId].bg], icon: 'hash', ink: SEAL_COLOR[part.id as SealId].ink, stroke: 3 };
  if (part.layer === 'filter') return part.id === 'sparkle' ? { bg: ['#1a1426', '#0f0b19'], icon: 'sparkle', ink: '#fff', stroke: 2.4 } : { bg: ['#1a1426', '#0f0b19'], ink: '#fff', stroke: 2.4, glyph: part.id as FilterId };
  return null;
}

export function BurningIcon({ part, size, burning, burnMs, growMs = GROW_MS }: { part: LayerPart | 'like'; size: number; burning: boolean; burnMs: number; growMs?: number }) {
  // (a heart burns where it is: no pop-up)
  const grow = useRef(new Animated.Value(part === 'like' ? 1 : 0)).current;
  const fade = useRef(new Animated.Value(1)).current;
  // (room round it for the ember glow)
  const box = Math.round(size * 1.3);
  const c = box / 2;
  const r = size / 2;
  const look = lookOf(part);
  // (no Skia in tests: nothing to draw, it just fades)
  const path = useMemo(() => (look?.icon && Skia?.Path ? Skia.Path.MakeFromSVGString(PATHS[look.icon]) : null), [look?.icon]);
  const [image, setImage] = useState<SkImage | null>(null);
  // one thing at a time: it pops up once its picture is drawn (no Skia: at once), and it only burns once the pop is
  // done (a burn asked for sooner waits for it), so the pop is never cut off
  const canDraw = !!Skia?.Path;
  const [grown, setGrown] = useState(part === 'like');
  useEffect(() => {
    if (grown || (canDraw && !image)) return;
    Animated.timing(grow, { toValue: 1, duration: growMs, easing: Easing.out(Easing.back(1.7)), useNativeDriver: false }).start(() => setGrown(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [image]);
  const burnNow = burning && grown;
  // the still picture stays under the burn for its first frames (a new canvas can take a frame to draw: no blink)
  const [still, setStill] = useState(true);
  useEffect(() => {
    if (!burnNow) return;
    const t = setTimeout(() => setStill(false), 60);
    return () => clearTimeout(t);
  }, [burnNow]);
  useEffect(() => {
    if (burnNow && !image) Animated.timing(fade, { toValue: 0, duration: burnMs, useNativeDriver: false }).start();
  }, [burnNow, image, burnMs, fade]);
  if (!look) return null;
  // the line icon: 24 grid → about 58% of the disc, centred
  // (a heart fills it, as LikeBadge)
  const g = (size * (part === 'like' ? 1 : 0.58)) / 24;
  const off = c - 12 * g;
  // (drawn at 2×: sharp on a phone)
  const k = 2;
  const icon = (
    <Group transform={[{ scale: k }]}>
      {look.bg && (
        <Circle cx={c} cy={c} r={r}>
          <LinearGradient start={vec(c - r, c - r)} end={vec(c + r, c + r)} colors={look.bg} />
        </Circle>
      )}
      {look.ring && <Circle cx={c} cy={c} r={r - size * 0.04} style="stroke" strokeWidth={size * 0.08} color={look.ring} />}
      {path && (
        <Group transform={[{ translateX: off }, { translateY: off }, { scale: g }]}>
          <Path path={path} style="stroke" strokeWidth={look.stroke} color={look.ink} strokeJoin="round" strokeCap="round" />
          {look.fill && <Path path={path} color={look.fill} />}
        </Group>
      )}
      {look.glyph && (
        // ◐ Black & White (left half), ◒ Gold Hour (bottom half): a ring, half filled
        <Group>
          <Circle cx={c} cy={c} r={size * 0.24} style="stroke" strokeWidth={size * 0.05} color={look.ink} />
          <Path
            path={look.glyph === 'bw' ? `M ${c} ${c - size * 0.24} A ${size * 0.24} ${size * 0.24} 0 0 0 ${c} ${c + size * 0.24} Z` : `M ${c - size * 0.24} ${c} A ${size * 0.24} ${size * 0.24} 0 0 0 ${c + size * 0.24} ${c} Z`}
            color={look.ink}
          />
        </Group>
      )}
    </Group>
  );
  return (
    <Animated.View style={{ width: box, height: box, opacity: fade, transform: [{ scale: grow.interpolate({ inputRange: [0, 1], outputRange: [0.25, 1] }) }] }} testID={part === 'like' ? 'hand-score-heart-burn' : `hand-score-resolve-${part.layer}`}>
      <Draw icon={icon} box={box} k={k} onImage={setImage} />
      {image && (!burnNow || still) && (
        <Canvas style={{ position: 'absolute', width: box, height: box }}>
          <Image image={image} x={0} y={0} width={box} height={box} fit="fill" />
        </Canvas>
      )}
      {image && burnNow && (
        <View style={{ position: 'absolute' }}>
          <RevealLayer image={image} width={box} height={box} mode="burn" duration={burnMs} />
        </View>
      )}
    </Animated.View>
  );
}

/** how long a layer's icon takes to pop up (its burn starts after) */
export const GROW_MS = 300;

/**
 * A post's card (the pot's look: its category's colour and icon, a white border) that burns away (`burning`) with the
 * same Skia burn. Drawn in Skia into an image first; no image (tests): a plain card that fades.
 */
export function BurningCard({ type, w, h, burning, burnMs }: { type: TypeId; w: number; h: number; burning: boolean; burnMs: number }) {
  const fade = useRef(new Animated.Value(1)).current;
  const [image, setImage] = useState<SkImage | null>(null);
  const path = useMemo(() => (Skia?.Path ? Skia.Path.MakeFromSVGString(TYPE_PATHS[type]) : null), [type]);
  useEffect(() => {
    if (burning && !image) Animated.timing(fade, { toValue: 0, duration: burnMs, useNativeDriver: false }).start();
  }, [burning, image, burnMs, fade]);
  const k = 2;
  const r = Math.round(w * 0.2);
  const g = (w * 0.55) / 24;
  const color = TYPE_MAP[type].colors[0][0];
  const card = (
    <Group transform={[{ scale: k }]}>
      <RoundedRect x={1} y={1} width={w - 2} height={h - 2} r={r} color={color} />
      <RoundedRect x={1} y={1} width={w - 2} height={h - 2} r={r} style="stroke" strokeWidth={2} color="#fff" />
      {path && (
        <Group transform={[{ translateX: w / 2 - 12 * g }, { translateY: h / 2 - 12 * g }, { scale: g }]}>
          <Path path={path} style="stroke" strokeWidth={2.4} color="#fff" strokeJoin="round" strokeCap="round" />
        </Group>
      )}
    </Group>
  );
  return (
    <Animated.View style={{ width: w, height: h, opacity: fade }} testID={burning ? 'card-burning' : undefined}>
      <Draw icon={card} box={w} boxH={h} k={k} onImage={setImage} />
      {!image && <View style={{ position: 'absolute', width: w, height: h, borderRadius: r, backgroundColor: color, borderWidth: 2, borderColor: '#fff' }} />}
      {image && !burning && (
        <Canvas style={{ width: w, height: h }}>
          <Image image={image} x={0} y={0} width={w} height={h} fit="fill" />
        </Canvas>
      )}
      {image && burning && <RevealLayer image={image} width={w} height={h} mode="burn" duration={burnMs} />}
    </Animated.View>
  );
}

/** Draws the icon into an image once (Skia's offscreen drawing) */
function Draw({ icon, box, boxH = box, k, onImage }: { icon: ReactElement; box: number; boxH?: number; k: number; onImage: (i: SkImage) => void }) {
  useEffect(() => {
    let alive = true;
    if (!Skia?.Path) return;
    drawAsImage(icon, { width: box * k, height: boxH * k })
      // (a plain CPU copy: the image is drawn again in another canvas, and on the web a GPU image only works in its own)
      .then((i) => alive && i && onImage(i.makeNonTextureImage() ?? i))
      .catch(() => {});
    return () => {
      alive = false;
    };
    // (once)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}
