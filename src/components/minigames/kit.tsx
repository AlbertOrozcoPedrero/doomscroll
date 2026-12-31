/**
 * What the minigames share: the 360 × 700 board they're drawn on, their loop, the characters (chibis and sprites), speech
 * bubbles, the "ad" they open with and how they end.
 */
import { ReactNode, useEffect, useReducer, useRef } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { FONT, INK, OutlinedText } from '../AnimeText';
import { Pic, preloadPics } from '../Pic';
import { S, sticker, stickerSm } from '../Sticker';
import { tr } from '../../i18n';

// ---- the board ----

/** Games are drawn on a 360 × 700 board, as big as fits, in the middle. Backgrounds draw past its edges. */
export const BW = 360;
export const BH = 700;
export function useBoard() {
  const { width: W, height: H } = useWindowDimensions();
  const u = Math.min(W / BW, H / BH);
  const ox = (W - BW * u) / 2;
  const oy = (H - BH * u) / 2;
  return { W, H, u, ox, oy, at: (e: { nativeEvent: { pageX: number; pageY: number } }) => ({ x: (e.nativeEvent.pageX - ox) / u, y: (e.nativeEvent.pageY - oy) / u }) };
}
/** Runs `step` every frame (seconds since the last one) once `pics` are loaded, until it returns true */
export function useLoop(step: (dt: number) => boolean | void, pics: number[]) {
  const [, draw] = useReducer((n: number) => n + 1, 0);
  const cb = useRef(step);
  cb.current = step;
  const load = useRef(pics);
  useEffect(() => {
    let raf = 0;
    let alive = true;
    let last = 0;
    const loop = () => {
      const now = Date.now();
      const stop = cb.current(Math.min(0.1, (now - last) / 1000));
      last = now;
      draw();
      if (!stop) raf = requestAnimationFrame(loop);
    };
    // (a slow picture doesn't hold the game up for more than a moment)
    Promise.race([preloadPics(load.current).catch(() => {}), new Promise((r) => setTimeout(r, 1500))]).then(() => {
      if (!alive) return;
      last = Date.now();
      raf = requestAnimationFrame(loop);
    });
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
    };
  }, []);
  return draw;
}

// ---- who's in it ----

/** a sprite's square canvas has room round them: this much of it is their height, and this much is under their feet */
const SPRITE = { tall: 0.83, foot: 0.045 };
export type Pose = { src: number; sprite?: boolean };
export type Poses = Record<string, Pose>;
export const sprite = (src: number): Pose => ({ src, sprite: true });
export const picsOf = (...p: Poses[]) => p.flatMap((x) => Object.values(x).map((q) => q.src));

/** Somebody standing at (x, y = the floor), `h` tall. Every pose stays mounted, so changing it never blinks. */
export function Actor({ poses, pose, x, y, h, sx = 1, sy = 1, rot = 0, lift = 0, flip, shadow = true }: { poses: Poses; pose: string; x: number; y: number; h: number; sx?: number; sy?: number; rot?: number; lift?: number; flip?: boolean; shadow?: boolean }) {
  const box = h * 1.25;
  return (
    <>
      {shadow && <View style={{ position: 'absolute', left: x - h * 0.27, top: y - h * 0.055, width: h * 0.54, height: h * 0.11, borderRadius: h, backgroundColor: 'rgba(26,14,46,0.32)' }} />}
      <View style={{ position: 'absolute', left: x - box / 2, top: y - box - lift, width: box, height: box, transformOrigin: '50% 100%', transform: [{ rotate: `${rot}deg` }, { scaleX: sx * (flip ? -1 : 1) }, { scaleY: sy }] }}>
        {Object.entries(poses).map(([k, q]) => {
          const size = q.sprite ? h / SPRITE.tall : h;
          return <Pic key={k} source={q.src} fit="contain" style={{ position: 'absolute', left: (box - size) / 2, bottom: q.sprite ? -size * SPRITE.foot : 0, width: size, height: size, opacity: k === pose ? 1 : 0 }} />;
        })}
      </View>
    </>
  );
}

// ---- words ----

export const Center = ({ y, children }: { y: number; children: ReactNode }) => <View style={{ position: 'absolute', left: 0, right: 0, top: y, alignItems: 'center' }}>{children}</View>;

export function Sign({ text, color, size }: { text: string; color: string; size: number }) {
  return (
    <View style={[sticker, { backgroundColor: color, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 3 }]}>
      <OutlinedText style={{ color: '#fff', fontSize: size, lineHeight: size * 1.35 }} stroke={1.5}>
        {text}
      </OutlinedText>
    </View>
  );
}

/** What somebody says, popping in (`age`: since then, gone at 1) */
export function Say({ text, x, y, age, u = 1, loud }: { text: string; x: number; y: number; age: number; u?: number; loud?: boolean }) {
  if (age < 0 || age > 0.95) return null;
  const s = 1 + 0.35 * Math.exp(-age * 7);
  const w = 220 * u;
  return (
    <View style={{ position: 'absolute', left: x - w / 2, top: y, width: w, alignItems: 'center', transform: [{ scale: s }] }}>
      <View style={[stickerSm, { backgroundColor: loud ? S.pink : '#fff', borderRadius: 13, paddingHorizontal: 12, paddingVertical: 2 }]}>
        <Text style={{ fontFamily: FONT.black, color: loud ? '#fff' : INK, fontSize: (loud ? 24 : 20) * u, lineHeight: (loud ? 32 : 27) * u }}>{text}</Text>
      </View>
    </View>
  );
}

/** How it went, over the game */
export function TheEnd({ src, label, color, age, testID }: { src: number; label: string; color: string; age: number; testID?: string }) {
  const { u } = useBoard();
  const s = age < 0.12 ? 0.6 + age * 5 : 1 + 0.12 * Math.exp(-(age - 0.12) * 8);
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(19,11,42,0.86)', alignItems: 'center', justifyContent: 'center' }]} pointerEvents="none" testID={testID}>
      <Pic source={src} fit="contain" style={{ width: 240 * u, height: 240 * u }} />
      <View style={{ transform: [{ scale: s }] }}>
        <OutlinedText style={{ color, fontSize: 50 * u, lineHeight: 68 * u }} stroke={4}>
          {label}
        </OutlinedText>
      </View>
    </View>
  );
}

// ---- the ad ----

/** Every game opens like the fake ad it is: a ghost hand plays it badly for `AD_S` seconds. `t`: seconds in; `still`: a frame of it for the minigames screen, without the hand. */
export interface AdProps {
  b: import('../../game/balance').Balance;
  t: number;
  still?: boolean;
}
export const AD_S = 3;
/** The ghost hand, its finger at (x, y) on the board */
export function Hand({ x, y, down }: { x: number; y: number; down: boolean }) {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: x - 17, top: y - 4, opacity: 0.95, transformOrigin: '30% 0%', transform: [{ scale: down ? 0.88 : 1.05 }] }}>
      <Svg width={58} height={70} viewBox="0 0 58 70">
        <Path d="M12 10 Q12 3 18 3 Q24 3 24 10 V28 Q26 24 31 25 Q35 26 35 30 Q38 27 42 29 Q45 31 45 34 Q49 32 52 35 Q54 37 54 42 V50 Q54 66 37 66 H30 Q21 66 16 58 L5 42 Q2 37 6 34 Q9 32 12 36 Z" fill="#fff" stroke={INK} strokeWidth={3.5} strokeLinejoin="round" />
      </Svg>
    </View>
  );
}
/** what the ad says over it */
export function AdWords({ t }: { t: number }) {
  const { H, u } = useBoard();
  const fail = t > AD_S - 0.75;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" testID="game-ad">
      <Center y={H * 0.155}>
        <View style={{ transform: [{ rotate: '-3deg' }] }}>
          <Sign text={tr('Only 1% can pass this')} color={S.red} size={21 * u} />
        </View>
      </Center>
      {fail && (
        <Center y={H * 0.4}>
          <View style={{ transform: [{ rotate: '-8deg' }, { scale: 1 + 0.6 * Math.exp(-(t - AD_S + 0.75) * 10) }] }}>
            <OutlinedText style={{ color: S.red, fontSize: 84 * u, lineHeight: 112 * u }} stroke={5}>
              {tr('FAIL')}
            </OutlinedText>
          </View>
        </Center>
      )}
    </View>
  );
}

