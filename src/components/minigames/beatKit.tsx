/** What the rhythm games' scenes share: what each one is told, how the one you play moves, and what they shout */
import { View } from 'react-native';
import { FONT, OutlinedText } from '../AnimeText';
import { Pic } from '../Pic';
import { tr } from '../../i18n';
import type { Hit, Phrase } from './beatLogic';
import { Say } from './kit';

export const clamp = (x: number) => Math.min(1, Math.max(0, x));

export interface SceneProps {
  /** the phrase on now, and where we are in it, in beats */
  p: Phrase;
  at: number;
  /** 1 on the beat, gone before the next one */
  pop: number;
  /** its notes: when (in beats) and what happened to them so far (`age`: beats since) */
  notes: { beat: number; hit?: Hit; age: number }[];
  /** the last thing that happened to you in this scene (beats ago) */
  last?: { hit: Hit; age: number };
  /** beats since you last tapped on nothing: she stumbles (it's in `last` too, as a miss) */
  slip: number;
  W: number;
  H: number;
  u: number;
}

/** How the one you play looks right now */
export function you(last: SceneProps['last'], pop: number, hold = 0.9) {
  if (last && last.hit === 'miss' && last.age < 1.3) return { pose: 'miss', rot: 9 * Math.sin(last.age * 14) * Math.exp(-last.age * 3), sx: 1, sy: 1, lift: 0 };
  if (last && last.hit !== 'miss' && last.age < hold) {
    const e = Math.exp(-last.age * 6);
    return { pose: 'hit', rot: last.hit === 'ok' ? 7 * Math.sin(last.age * 18) * e : 0, sx: 1 - 0.12 * e, sy: 1 + 0.16 * e, lift: 22 * Math.sin(clamp(last.age * 1.6) * Math.PI) };
  }
  return { pose: 'idle', rot: 0, sx: 1 + 0.045 * pop, sy: 1 - 0.06 * pop, lift: 0 };
}
/** the stumble of a tap on nothing, for those who don't pose with `you` */
export const stumble = (slip: number) => (slip < 1 ? 8 * Math.sin(slip * 18) * Math.exp(-slip * 3) : 0);
export const bounce = (pop: number) => ({ sx: 1 + 0.04 * pop, sy: 1 - 0.055 * pop });
/** is this one giving a cue now? (it holds the pose for most of the beat) */
export const cueing = (p: Phrase, at: number) => p.calls.some((c) => at >= c && at < c + 0.7);

/** A round thing of the gym, its middle at (x, y) (its sticker has room round it: `mid` is how far down its middle is) */
export function Round({ src, mid = 0.632, x, y, r, opacity = 1, rot = 0 }: { src: number; mid?: number; x: number; y: number; r: number; opacity?: number; rot?: number }) {
  const size = r * 3.1;
  return <Pic source={src} fit="contain" style={{ position: 'absolute', left: x - size / 2, top: y - size * mid, width: size, height: size, opacity, transformOrigin: `50% ${mid * 100}%`, transform: [{ rotate: `${rot}deg` }] }} />;
}

/** Under the feet of the one you play (y: the floor) */
export function You({ x, y, u }: { x: number; y: number; u: number }) {
  return (
    <View style={{ position: 'absolute', left: x - 50 * u, top: y + 3 * u, width: 100 * u, alignItems: 'center' }}>
      <OutlinedText style={{ fontFamily: FONT.black, color: '#fff', fontSize: 16 * u, lineHeight: 21 * u }} stroke={2}>
        {tr('You')}
      </OutlinedText>
    </View>
  );
}

/** What you say when it goes well (one for all your notes, or one each) (a bit off: smaller) or wrong */
export function Verdicts({ notes, good, x, y, u }: { notes: SceneProps['notes']; good: string | string[]; x: number; y: number; u: number }) {
  return (
    <>
      {notes.map((n, i) => (n.hit ? <Say key={i} text={n.hit === 'perfect' ? (typeof good === 'string' ? good : good[i]) : n.hit === 'ok' ? tr('phew') : tr('OW!')} loud={n.hit === 'perfect'} x={x} y={y} age={n.age} u={u} /> : null))}
    </>
  );
}

/** A jump that's already off the floor when you tap */
export const hop = (last: SceneProps['last'], high: number) => (last && last.hit !== 'miss' && last.age < 0.62 ? high * Math.sin((0.22 + (last.age / 0.62) * 0.78) * Math.PI) : 0);
