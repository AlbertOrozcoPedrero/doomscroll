/**
 * The scoring moment of a hand, one hand at a time (they queue): Clickbait's shuffle first if it's one, then the manga
 * strips (HandScoreStrips.tsx). Before the total flies into the dopamine counter, the hand's girl says her line
 * (`speech`: which girl and line, or none). It runs 4× fast; a finger held anywhere on the screen slows it to 1×
 * (useScoringSpeed). While it plays the feed holds still (NightScreen: no swiping on, no looking away) until it has
 * landed; new hands wait their turn. Skip, at the bottom, ends the one playing: its total lands at once. `pace` slows it down or speeds it up (0.5 = half speed).
 */
import { useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions, View } from 'react-native';
import type { HandScore } from '../game/hands';
import type { Buzz } from '../game/types';
import type { HapticKind } from '../state/nightStore';
import { ArtOf } from './HandTracker';
import { ClickbaitIntro } from './ClickbaitIntro';
import { BOY_LINES } from '../game/characters';
import { CHIBI } from './characterArt.generated';
import { GIRL_VOICES } from '../game/girlVoices';
import { type VoiceCue } from '../game/voiceCues';
import type { ChibiMood } from './characterArt.generated';
import { StripMoment } from './HandScoreStrips';
import { StickerButton } from './Sticker';

/** a cash out's colour, by how loud it is (potRank) */
export const RANK_COLOR = ['#ffffff', '#7fd3ff', '#9dff8a', '#ffb84d', '#ffd23f'];

export interface Point {
  x: number;
  y: number;
}

/**
 * The scoring moment runs fast (FAST × its pace); holding a finger anywhere on the screen slows it down to its own
 * pace (1×), to see what's happening, for as long as the finger is down. Each step picks up the speed as it starts.
 * NightScreen listens to every touch without taking it (the feed still scrolls): holdScoring(true / false).
 */
export const FAST = 4;
let held = false;
/** what the speed is multiplied by right now (FAST, or 1 while a finger is down) */
export const holdFactor = () => (held ? 1 : FAST);
/** a finger is down (true) or none is any more (false) anywhere on the night screen */
export const holdScoring = (down: boolean) => {
  held = down;
};
/** A moment's speed: its base (a rush × its pace), times FAST unless a finger is down */
export function useScoringSpeed(base: number): { readonly current: number } {
  return useRef({
    get current() {
      return base * holdFactor();
    },
  }).current;
}
/** the moment's own press area: the same as anywhere else */
export function useSlowHold() {
  return { onPressIn: () => holdScoring(true), onPressOut: () => holdScoring(false) };
}

/** The girl saying her line before the total flies: her chibi (`mood`), her line in English, her pop-in (0 → 1) */
export type Speaker = { girl: string; mood: ChibiMood; en: string; v: Animated.Value };

/** how long her line shows: enough to read it */
const readMs = (en: string) => Math.min(4500, 1400 + en.length * 45);

/** The hand's girl says her line (`speech`: which, or none): her chibi pops up, and it's over once there was time to read it */
export async function girlSpeaks(hand: HandScore, speech: ((h: HandScore) => VoiceCue | null) | undefined, setSpeaker: (s: Speaker | null) => void, after: (ms: number) => Promise<void>, alive: () => boolean) {
  const cue = speech?.(hand);
  const mood: ChibiMood = cue?.slot === 'jackpot' ? 'jackpot' : 'win';
  const line = cue && (GIRL_VOICES[cue.girl as keyof typeof GIRL_VOICES]?.lines[cue.slot].en ?? BOY_LINES[cue.girl]?.[mood]);
  // (a boy whose chibis aren't made yet says nothing)
  if (!cue || !line || !CHIBI[cue.girl]?.[mood]) return;
  // (whatever goes wrong with her, the cash out still ends)
  try {
    const v = new Animated.Value(0);
    setSpeaker({ girl: cue.girl, mood, en: line, v });
    Animated.spring(v, { toValue: 1, friction: 5, tension: 140, useNativeDriver: false }).start();
    await after(readMs(line));
    if (!alive()) return;
    // (a beat after she's done, then she goes)
    await after(250);
    await Promise.race([new Promise<void>((r) => Animated.timing(v, { toValue: 0, duration: 200, easing: Easing.in(Easing.quad), useNativeDriver: false }).start(() => r())), after(400)]);
  } catch {
    // (on to the total)
  }
  if (alive()) setSpeaker(null);
}

/** a strip of the screen (y, in the layer) left out of Clickbait's dim: your bar */
export type Lit = { top: number; bottom: number };

export type MomentProps = { /** your bar's friends, in order */ friends?: string[]; /** the ones that are Hyped, Trending or Viral */ buzz?: Record<string, Buzz>; hand: HandScore; to: Point; lit?: Lit; origin?: Point; speech?: (h: HandScore) => VoiceCue | null; screenW: number; /** what Skip takes at the bottom of the screen */ under?: number; rush: boolean; pace: number; artOf: ArtOf; onHaptic: (k: HapticKind) => void; onLand: () => void; onDone: () => void };

/** A cash out: Clickbait's shuffle and burn first (if it's one), then the moment */
function HandMoment(p: MomentProps) {
  const { height: screenH } = useWindowDimensions();
  const [intro, setIntro] = useState(!!p.hand.clickbait);
  if (intro) return <ClickbaitIntro hand={p.hand} lit={p.lit} screenW={p.screenW} screenH={screenH} pace={p.pace * (p.rush ? 1.6 : 1)} onDone={() => setIntro(false)} />;
  return <StripMoment {...p} screenH={screenH} />;
}

/** Skip's button and the space around it */
const SKIP_ROOM = 64;

/**
 * Plays the queued hands one after another. `to`: the dopamine counter (window coords). onLand(hand): its
 * total reached the counter.
 */
export function HandScoreLayer({ friends, buzz, queue, to, lit, speech, screenW, bottom = 0, pace = 1, artOf = () => undefined, onHaptic, onLand, onNext }: { friends?: string[]; buzz?: Record<string, Buzz>; queue: HandScore[]; to: Point; lit?: Lit; speech?: (h: HandScore) => VoiceCue | null; screenW: number; /** the phone's own bar at the bottom */ bottom?: number; pace?: number; artOf?: ArtOf; onHaptic: (k: HapticKind) => void; onLand: (h: HandScore) => void; onNext: () => void }) {
  const head = queue[0];
  const key = useRef(0);
  const last = useRef<HandScore | null>(null);
  if (head && head !== last.current) {
    last.current = head;
    key.current++;
  }
  // where it is on the screen (window coords: the friends' avatars are measured so)
  const rootRef = useRef<React.ComponentRef<typeof View>>(null);
  const [origin, setOrigin] = useState<Point | undefined>(undefined);
  if (!head) return null;
  return (
    <View ref={rootRef} style={StyleSheet.absoluteFill} pointerEvents="box-none" testID="hand-score-layer" onLayout={() => rootRef.current?.measureInWindow?.((x: number, y: number) => setOrigin((o) => (o && o.x === x && o.y === y ? o : { x, y })))}>
      <HandMoment key={key.current} friends={friends} buzz={buzz} hand={head} to={to} lit={lit} origin={origin} speech={speech} screenW={screenW} under={bottom + SKIP_ROOM} rush={queue.length > 1} pace={pace} artOf={artOf} onHaptic={onHaptic} onLand={() => onLand(head)} onDone={onNext} />
      <StickerButton
        kind="light"
        size="s"
        label="Skip"
        onPress={() => {
          onLand(head);
          onNext();
        }}
        style={{ position: 'absolute', bottom: bottom + 10, alignSelf: 'center', minWidth: 110 }}
        testID="hand-score-skip"
      />
    </View>
  );
}
