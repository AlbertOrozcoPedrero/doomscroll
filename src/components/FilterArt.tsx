/**
 * The filters that draw something on a post's picture (PostLook's FilterLayer; without a picture, FilterLook):
 *   Doodles    marker drawings around its edges, off the face
 *   Glitch     slices of the picture out of place, and its red and blue pulled apart
 *   Instant   the picture as an instant photo, with her phrase written on it
 * Doodles and Glitch are drawn by chance, but always the same on the same post: the dice are the run's seed and the post's
 * card (`post`). None of them moves: they're drawn once.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { useMemo, useRef, useState } from 'react';
import { ImageSourcePropType, StyleSheet, Text, View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';
import { pick, rngFor } from '../game/rng';
import { useRunStore } from '../state/runStore';
import { FONT } from './AnimeText';
import { Pic } from './Pic';
import type { ViewRef } from './Popover';
import { ViralFoil } from './ViralFoil';

type Free = { top: number; bottom: number };
/** narrower than this it's a small tile: fewer things, bigger */
const SMALL = 200;
const useRunSeed = () => useRunStore((s) => s.save?.seed ?? 0);

// ——— Doodles ———

/** the drawings, each around (0, 0), about 50 wide */
const SHAPES = {
  heart: 'M0 14C-26 -4 -14 -22 0 -9C14 -22 26 -4 0 14',
  crown: 'M-24 14L-28 -12L-12 0L0 -20L12 0L28 -12L24 14Z',
  bolt: 'M6 -24L-12 4L2 4L-6 24L14 -6L0 -6Z',
  spiral: 'M0 0C5 -5 10 3 3 8C-8 14 -17 0 -8 -10C4 -22 24 -10 20 8',
  smile: 'M-20 0A20 20 0 1 0 20 0A20 20 0 1 0 -20 0M-7 -6L-7 -2M7 -6L7 -2M-9 6C-4 13 4 13 9 6',
  wave: 'M-30 0C-24 -14 -20 14 -14 0S-4 -14 2 0S14 14 20 0S28 -12 32 -2',
  rays: 'M-14 6L-24 -8M0 2L0 -16M14 6L24 -8',
  flower: 'M-5 0A5 5 0 1 0 5 0A5 5 0 1 0 -5 0M0 -6C-10 -22 10 -22 0 -6M6 -2C22 -12 26 6 6 2M4 5C16 20 -2 26 0 7M-4 5C-16 20 -24 8 -6 2M-6 -2C-26 -4 -16 -20 -4 -5',
  arrow: 'M-22 12C-14 -10 2 -14 20 -6M8 -16L21 -6L10 6',
  cross: 'M-10 -10L10 10M10 -10L-10 10',
} as const;
const INKS = ['#ffffff', '#ff8fc7', '#ffe45c', '#7df0ff'] as const;
/** where they can go (0…1 across, 0…1 down what's free): the edges, never the middle, where she is, nor low on the right, where the
 *  feed has its buttons */
const SPOTS: [number, number][] = [[0.12, 0.03], [0.1, 0.22], [0.11, 0.42], [0.1, 0.61], [0.12, 0.8], [0.13, 0.98], [0.87, 0.03], [0.89, 0.19], [0.88, 0.35]];

interface Doodle { shape: keyof typeof SHAPES; ink: string; x: number; y: number; turn: number; size: number }

function shuffled<T>(rng: () => number, xs: readonly T[]): T[] {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** A post's doodles: which, where, in what colour. The same ones every time (a small tile shows the first few) */
export function doodlesOf(seed: number, post: string): Doodle[] {
  const rng = rngFor(seed, 'doodles', post);
  const shapes = shuffled(rng, Object.keys(SHAPES) as (keyof typeof SHAPES)[]);
  return shuffled(rng, SPOTS).slice(0, 8).map(([x, y], i) => ({
    shape: shapes[i % shapes.length],
    ink: pick(rng, INKS),
    x: x + (rng() - 0.5) * 0.04,
    y: y + (rng() - 0.5) * 0.05,
    turn: Math.round((rng() - 0.5) * 50),
    size: 0.85 + rng() * 0.45,
  }));
}

export function Doodles({ post, width: W, height: H, free }: { post: string; width: number; height: number; free?: Free }) {
  const seed = useRunSeed();
  const all = useMemo(() => doodlesOf(seed, post), [seed, post]);
  const small = W < SMALL;
  const unit = (W / 390) * (small ? 1.7 : 1);
  const top = free?.top ?? H * 0.1;
  const bottom = free?.bottom ?? H * 0.9;
  return (
    <Svg width={W} height={H} style={StyleSheet.absoluteFill} pointerEvents="none" testID="look-doodles">
      {(small ? all.slice(0, 6) : all).map((d, i) => (
        <G key={i} transform={`translate(${d.x * W} ${top + d.y * (bottom - top)}) rotate(${d.turn}) scale(${d.size * unit})`}>
          {/* (a dark edge, so it shows on a light picture) */}
          <Path d={SHAPES[d.shape]} fill="none" stroke="#1a1030" strokeOpacity={0.55} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
          <Path d={SHAPES[d.shape]} fill="none" stroke={d.ink} strokeWidth={5.5} strokeLinecap="round" strokeLinejoin="round" />
        </G>
      ))}
    </Svg>
  );
}

// ——— Glitch ———

/** A post's glitch, in shares of its size: the slices out of place, and the coloured bars. Few of them near the top, where her face is */
export function glitchOf(seed: number, post: string) {
  const rng = rngFor(seed, 'glitch', post);
  // (one above her face, the rest under it)
  const at = [0.03, 0.5, 0.6, 0.71, 0.83];
  const slices = at.map((y) => ({ y: y + rng() * 0.05, h: 0.022 + rng() * 0.04, dx: (rng() < 0.5 ? -1 : 1) * (0.07 + rng() * 0.11) }));
  const bars = [0.08, 0.14, 0.47, 0.57, 0.68, 0.8, 0.9].map((y, i) => ({ y: y + rng() * 0.05, x: rng() * 0.75, w: 0.12 + rng() * 0.24, h: 0.005 + rng() * 0.006, red: i % 2 === 0 }));
  return { slices, bars };
}

export function Glitch({ post, art, width: W, height: H }: { post: string; art?: ImageSourcePropType; width: number; height: number }) {
  const seed = useRunSeed();
  const { slices, bars } = useMemo(() => glitchOf(seed, post), [seed, post]);
  const small = W < SMALL;
  const apart = Math.max(2, W * (small ? 0.03 : 0.018));
  // the picture with only some of its colour, a little to one side: over the picture, the lightest wins
  const ghost = (dx: number, color: string) => (
    <View style={[StyleSheet.absoluteFill, { left: dx, right: -dx, mixBlendMode: 'lighten' }]} pointerEvents="none">
      <Pic source={art!} style={{ width: W, height: H }} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: color, mixBlendMode: 'multiply' }]} />
    </View>
  );
  return (
    <>
      {art !== undefined && ghost(-apart, '#ff0000')}
      {art !== undefined && ghost(apart, '#00ffff')}
      {art !== undefined &&
        (small ? slices.slice(1, 4) : slices).map((s, i) => (
          <View key={i} style={{ position: 'absolute', left: 0, top: s.y * H, width: W, height: s.h * H * (small ? 1.5 : 1), overflow: 'hidden' }} pointerEvents="none" testID="look-glitch-slice">
            <Pic source={art} style={{ position: 'absolute', left: s.dx * W, top: -s.y * H, width: W, height: H }} />
          </View>
        ))}
      {bars.map((b, i) => (
        <View key={i} style={{ position: 'absolute', left: b.x * W, top: b.y * H, width: b.w * W, height: Math.max(1.5, b.h * H * (small ? 1.6 : 1)), backgroundColor: b.red ? '#ff2a4dcc' : '#2af0ffcc' }} pointerEvents="none" />
      ))}
    </>
  );
}

// ——— Instant ———

/** the phrase's size: as big as two lines let it be */
const handSize = (caption: string, room: number) => Math.min(room * 0.082, (room * 4.1) / Math.max(1, caption.length));

export function Instant({ art, caption, foil, width: W, height: H, free }: { art?: ImageSourcePropType; caption?: string; foil?: 'viral' | 'trending'; width: number; height: number; free?: Free }) {
  const photo = useRef<ViewRef>(null);
  const [shown, setShown] = useState<ImageSourcePropType>();
  const small = W < SMALL;
  const top = free?.top ?? 0;
  const bottom = free?.bottom ?? H;
  // the card: as wide as it can be, and no taller than what's free
  const w = Math.min(W * (small ? 0.86 : 0.82), (bottom - top) / (small ? 1.3 : 1.27));
  const edge = w * 0.058;
  const inner = w - edge * 2;
  const strip = w * (small ? 0.2 : 0.27);
  const h = edge + inner + strip;
  // the picture in the photo: all its width, from a little under its top (the face is there)
  const picH = inner * 1.5;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" testID="look-instant">
      {/* behind it: the same picture, dark and blurred, so its category's colour is still there (small: only darker) */}
      {art !== undefined && !small && <Pic source={art} blur={18} style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]} />}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: art === undefined ? '#0000' : small ? '#0d0a1699' : '#0d0a1680' }]} />
      <View style={[styles.card, { width: w, height: h, left: (W - w) / 2, top: top + (bottom - top - h) / 2, borderRadius: w * 0.014 }]}>
        <LinearGradient colors={['#fdfbf4', '#e9e3d4']} style={[StyleSheet.absoluteFill, { borderRadius: w * 0.014 }]} />
        <View style={{ position: 'absolute', left: edge, top: edge, width: inner, height: inner, overflow: 'hidden', borderRadius: 2, backgroundColor: art === undefined ? '#0000001f' : '#2b2440' }}>
          {art !== undefined && (
            <View style={{ position: 'absolute', left: 0, top: -(picH - inner) * 0.3, width: inner, height: picH }}>
              <View ref={photo} collapsable={false} style={StyleSheet.absoluteFill}>
                <Pic source={art} style={{ width: inner, height: picH }} onDisplay={() => setShown(art)} />
              </View>
              {foil && <ViralFoil art={art} picture={photo} there={shown === art} width={inner} height={picH} light={foil === 'trending'} />}
            </View>
          )}
          {/* an old photo: its blacks are never black, and it's a little warm */}
          {art !== undefined && <View style={[StyleSheet.absoluteFill, { backgroundColor: '#2f2742', mixBlendMode: 'lighten' }]} />}
          <View style={[StyleSheet.absoluteFill, { backgroundColor: '#ffe9c61c' }]} />
          {/* the light on it */}
          <LinearGradient colors={['#ffffff50', '#ffffff14', '#ffffff00']} locations={[0, 0.34, 0.35]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        </View>
        {!!caption && !small && (
          <View style={[styles.strip, { left: edge * 0.8, right: edge * 0.8, height: strip }]}>
            <Text style={[styles.hand, { fontSize: handSize(caption, inner), lineHeight: handSize(caption, inner) * 1.08 }]} numberOfLines={2} testID="instant-caption">{caption}</Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { position: 'absolute', transform: [{ rotate: '-3deg' }], boxShadow: '0px 8px 22px rgba(0,0,0,0.55)' },
  strip: { position: 'absolute', bottom: 0, alignItems: 'center', justifyContent: 'center' },
  hand: { fontFamily: FONT.hand, color: '#2a2540', textAlign: 'center' },
});
