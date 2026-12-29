/**
 * What the minigames share: the 360 × 700 board they're drawn on, their loop, the characters (chibis and sprites), speech
 * bubbles, the two counters at the top, the "ad" they open with and how they end.
 */
import { ReactNode, useEffect, useReducer, useRef } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { CHARACTER_MAP, CHARACTERS, characterOf } from '../../game/characters';
import type { SaveData, TypeId } from '../../game/types';
import { FONT, INK, OutlinedText } from '../AnimeText';
import { CHIBI } from '../characterArt.generated';
import { Icon, IconName } from '../Icons';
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
export function Board({ children }: { children: ReactNode }) {
  const { u, ox, oy } = useBoard();
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: ox, top: oy, width: BW, height: BH, transformOrigin: '0% 0%', transform: [{ scale: u }] }}>
      {children}
    </View>
  );
}
/** the board's Svg background: draws from (-200, -200) to (560, 900), so it covers any screen */
export function Ground({ children }: { children: ReactNode }) {
  return (
    <Svg width={760} height={1100} viewBox="-200 -200 760 1100" style={{ position: 'absolute', left: -200, top: -200 }}>
      {children}
    </Svg>
  );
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

export type Player = Pick<SaveData, 'character' | 'feed'>;
/** The star of a category's game: you, if you play as somebody of that category; else its girl or her pair's boy (the girls / boys / both setting) */
export function starOf(girl: string, player: Player | undefined, coin: number): string {
  const g = CHARACTER_MAP[girl];
  const me = player && characterOf(player);
  if (me?.category === g.category) return me.id;
  return player?.feed === 'boys' || (player?.feed === 'both' && coin < 0.5) ? g.pair : g.id;
}
/** Everybody else, with the same setting */
export function extras(player: Player | undefined, but: string, category?: TypeId): string[] {
  const feed = player?.feed ?? 'girls';
  return CHARACTERS.filter((c) => c.id !== but && c.category !== 'ads' && (!category || c.category === category) && (feed === 'both' || c.who === (feed === 'boys' ? 'boy' : 'girl'))).map((c) => c.id);
}

/** a sprite's square canvas has room round them: this much of it is their height, and this much is under their feet */
const SPRITE = { tall: 0.83, foot: 0.045 };
export type Pose = { src: number; sprite?: boolean };
export type Poses = Record<string, Pose>;
/** (the bad posts' people only have some of the moods: hello instead) */
export const chibi = (id: string, mood: keyof (typeof CHIBI)[string]): Pose => ({ src: (CHIBI[id][mood] ?? CHIBI[id].hello)! });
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
  const w = 170 * u;
  return (
    <View style={{ position: 'absolute', left: x - w / 2, top: y, width: w, alignItems: 'center', transform: [{ scale: s }] }}>
      <View style={[stickerSm, { backgroundColor: loud ? S.pink : '#fff', borderRadius: 13, paddingHorizontal: 12, paddingVertical: 2 }]}>
        <Text style={{ fontFamily: FONT.black, color: loud ? '#fff' : INK, fontSize: (loud ? 24 : 20) * u, lineHeight: (loud ? 32 : 27) * u }}>{text}</Text>
      </View>
    </View>
  );
}

/** The counters at the top: how it's going on the left, the time (or what's left) on the right */
export function Hud({ left, right, icon, low, testID }: { left: string; right?: string; icon?: IconName; low?: boolean; testID: string }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[st.hud, { top: insets.top + 14 }]} pointerEvents="none">
      <View style={[sticker, st.pill]}>
        <Text style={st.pillText} testID={testID}>
          {left}
        </Text>
      </View>
      {right !== undefined && (
        <View style={[sticker, st.pill, low && { backgroundColor: S.red }]}>
          {icon && <Icon name={icon} size={18} color="#fff" shadow={false} />}
          <Text style={st.pillText} testID={`${testID}-right`}>
            {right}
          </Text>
        </View>
      )}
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

const st = StyleSheet.create({
  hud: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: S.dark, borderRadius: 15, paddingHorizontal: 14, paddingVertical: 5 },
  pillText: { color: '#fff', fontFamily: FONT.black, fontSize: 17, lineHeight: 23 },
});
