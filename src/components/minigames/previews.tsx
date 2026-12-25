/**
 * A still frame of each minigame, for the background of the minigames screen (like the place behind
 * the New run screen). Built from the games' own pieces and rules with a fixed seed, so it looks exactly
 * like the real thing mid-game.
 */
import { LinearGradient } from 'expo-linear-gradient';
import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Polyline } from 'react-native-svg';
import type { Balance } from '../../game/balance';
import { MINIGAME_MAP } from '../../game/minigames';
import { rngFor } from '../../game/rng';
import { BallView } from './FeedNinja';
import { FrogBoard } from './FrogHop';
import { newFrog, stepFrog } from './frogLogic';
import { RushCardBody, RushItem } from './LikeRush';
import { paletteFor, rollType } from './look';
import { newSwipeCard, ProfileCard } from './SwipeRight';
import { Mole, WhackBoard } from './WhackPost';
import { newNinja, sliceNinja, stepNinja } from './ninjaLogic';
import { CrushBoard, crushLayout } from './PostCrush';
import { collapse, findLines, newCrush } from './crushLogic';
import { newPlay, newSong, passBeat, tapBeat } from './beatLogic';
import { Stage } from './SkipBeat';
import { SortBoard } from './FeedSort';
import { newSort, pour, pourCount } from './sortLogic';
import { JamBoard, jamLayout } from './PostJam';
import { newJam } from './jamLogic';

/** Freya catching the first of two plates */
function BeatFrame({ b }: { b: Balance }) {
  const { song, hits, t } = useMemo(() => {
    const cfg = b.playables.skipBeat;
    const song = newSong(cfg);
    const two = song.phrases.findIndex((p) => p.scene === 'plates' && p.notes.length === 2);
    const first = song.notes.find((n) => n.phrase === two)!;
    const play = newPlay();
    passBeat(play, song, first.t - 0.01, cfg);
    tapBeat(play, song, first.t, cfg);
    return { song, hits: play.hits, t: first.t + 0.16 };
  }, [b]);
  return <Stage song={song} hits={hits} t={t} />;
}

function RushFrame({ W, H }: { W: number; H: number }) {
  const items = useMemo(() => {
    const rng = rngFor(11, 'preview-rush');
    const out: (RushItem & { y: number })[] = [];
    const spots: [number, number, boolean, RushItem['state']][] = [
      [0.06, 0.18, false, 'up'], [0.58, 0.12, true, 'up'], [0.34, 0.34, false, 'liked'], [0.7, 0.42, false, 'up'],
      [0.08, 0.55, true, 'up'], [0.42, 0.66, false, 'up'], [0.68, 0.78, false, 'up'], [0.12, 0.86, false, 'up'],
    ];
    spots.forEach(([fx, fy, bomb, state], i) => {
      const w = Math.min(124, W * 0.27) * (0.9 + rng() * 0.2);
      const type = rollType(rng, bomb);
      out.push({ id: i, type, bomb, x: fx * W, y: fy * H, w, rise: 1, colors: paletteFor(rng, type, bomb), state });
    });
    return out;
  }, [W, H]);
  return (
    <>
      {items.map((it) => (
        <View key={it.id} style={{ position: 'absolute', left: it.x, top: it.y, width: it.w, height: it.w * 1.3, opacity: it.state === 'up' ? 1 : 0.6 }}>
          <RushCardBody item={it} />
        </View>
      ))}
    </>
  );
}

function NinjaFrame({ W, H, b }: { W: number; H: number; b: Balance }) {
  const { balls, trail } = useMemo(() => {
    const cfg = b.playables.feedNinja;
    // play a few seconds and keep the busiest moment (most balls in the open middle of the screen)
    const sim = newNinja();
    const rng = rngFor(5, 'preview-ninja');
    const inView = (st: typeof sim) => st.balls.filter((x) => x.y > H * 0.42 && x.y < H * 0.82).length;
    let best = JSON.stringify(sim);
    let bestN = -1;
    for (let i = 0; i < 480 && !sim.result; i++) {
      stepNinja(sim, 1 / 60, cfg, rng, W, H);
      // keep it going: slice what's about to fall
      for (const x of sim.balls) if (x.state === 'flying' && x.vy > 0 && x.y > H * 0.9) sliceNinja(sim, cfg, x.x - 1, x.y, x.x + 1, x.y);
      if (inView(sim) > bestN) {
        bestN = inView(sim);
        best = JSON.stringify(sim);
      }
    }
    const s = JSON.parse(best) as typeof sim;
    s.balls = s.balls.filter((x) => x.state === 'flying');
    // slice one ball, mid-swipe
    const target = s.balls.find((x) => !x.bomb && x.y > H * 0.42 && x.y < H * 0.82) ?? s.balls[0];
    const trail = target ? [[target.x - 90, target.y + 40], [target.x - 30, target.y + 10], [target.x + 40, target.y - 20]] : [];
    if (target) sliceNinja(s, cfg, target.x - 90, target.y + 40, target.x + 40, target.y - 20);
    for (let i = 0; i < 12; i++) stepNinja(s, 1 / 60, cfg, rng, W, H);
    return { balls: s.balls, trail };
  }, [W, H, b]);
  return (
    <>
      {balls.map((ball) => (
        <BallView key={ball.id} ball={ball} still />
      ))}
      {trail.length > 1 && (
        <Svg style={StyleSheet.absoluteFill}>
          <Polyline points={trail.map(([x, y]) => `${x},${y}`).join(' ')} stroke="#fff" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" fill="none" opacity={0.85} />
        </Svg>
      )}
    </>
  );
}

function FrogFrame({ W, H, b }: { W: number; H: number; b: Balance }) {
  const s = useMemo(() => {
    const st = newFrog(b.playables.frogHop, rngFor(4, 'preview-frog'));
    stepFrog(st, 0.6);
    st.result = null;
    st.goods[0].liked = true;
    return st;
  }, [b]);
  const cell = Math.floor(Math.min((W - 24) / s.cols, (H - 230) / s.rows.length));
  return <FrogBoard still s={s} cell={cell} left={(W - cell * s.cols) / 2} top={Math.max(120, (H - cell * s.rows.length) / 2 + 20)} />;
}

function SwipeFrame({ W, H, b }: { W: number; H: number; b: Balance }) {
  const card = useMemo(() => {
    const rng = rngFor(3, 'preview-swipe');
    let c = newSwipeCard(rng, 0, 0);
    // a good one
    for (let i = 1; c.bomb; i++) c = newSwipeCard(rng, i, b.playables.swipeRight.bombChance);
    return c;
  }, [b]);
  const w = Math.min(340, W * 0.8);
  const h = Math.min(w * 1.38, H * 0.56);
  return (
    <View style={{ position: 'absolute', top: 130, left: (W - w) / 2, transform: [{ rotate: '-4deg' }] }}>
      <ProfileCard card={card} w={w} h={h} />
    </View>
  );
}

function WhackFrame({ W, H, b }: { W: number; H: number; b: Balance }) {
  const cfg = b.playables.whackPost;
  const moles = useMemo(() => {
    const rng = rngFor(8, 'preview-whack');
    const spots: [number, boolean, Mole['state']][] = [[1, false, 'up'], [3, true, 'up'], [7, false, 'liked'], [5, false, 'up']];
    return spots.map(([hole, bomb, state], i) => {
      const type = rollType(rng, bomb);
      return { id: i, hole, type, bomb, colors: paletteFor(rng, type, bomb), up: 1, state } as Mole;
    });
  }, []);
  const cell = Math.floor(Math.min((W - 24) / cfg.cols, (H - 240) / cfg.rows));
  return <WhackBoard still cfg={cfg} cell={cell} left={(W - cell * cfg.cols) / 2} top={Math.max(130, (H - cell * cfg.rows) / 2 + 30)} moles={moles} />;
}

function SortFrame({ W, H, b }: { W: number; H: number; b: Balance }) {
  const s = useMemo(() => {
    const st = newSort(b.playables.feedSort, rngFor(6, 'preview-sort'));
    // one move in, so it looks mid-game
    outer: for (let i = 0; i < st.feeds.length; i++)
      for (let j = 0; j < st.feeds.length; j++)
        if (st.feeds[j].length && pourCount(st.feeds, st.depth, i, j)) {
          pour(st, i, j);
          break outer;
        }
    return st;
  }, [b]);
  return <SortBoard still s={s} W={W} H={H} sel={0} />;
}

function CrushFrame({ W, H, b }: { W: number; H: number; b: Balance }) {
  const cfg = b.playables.postCrush;
  const s = useMemo(() => {
    const rng = rngFor(9, 'preview-crush');
    const st = newCrush(cfg, rng);
    const l = findLines(st);
    if (l.length) collapse(st, l, rng);
    return st;
  }, [cfg]);
  const { cell, left, top } = crushLayout(cfg.cols, cfg.rows, W, H);
  return <CrushBoard still s={s} cell={cell} left={left} top={top} sel={{ r: 3, c: 2 }} />;
}

function JamFrame({ W, H, b }: { W: number; H: number; b: Balance }) {
  const s = useMemo(() => newJam(b.playables.postJam, rngFor(2, 'preview-jam')), [b]);
  const { cell, left, top } = jamLayout(s.size, W, H);
  return <JamBoard still s={s} cell={cell} left={left} top={top} />;
}

const FRAMES: Record<string, (p: { W: number; H: number; b: Balance }) => React.ReactElement> = {
  likeRush: RushFrame,
  feedNinja: NinjaFrame,
  frogHop: FrogFrame,
  swipeRight: SwipeFrame,
  whackPost: WhackFrame,
  feedSort: SortFrame,
  postCrush: CrushFrame,
  postJam: JamFrame,
  skipBeat: BeatFrame,
};

export function MinigamePreview({ id, W, H, b }: { id: string; W: number; H: number; b: Balance }) {
  const def = MINIGAME_MAP[id];
  const Frame = FRAMES[id];
  if (!def) return null;
  return (
    <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} pointerEvents="none" testID={`preview-${id}`}>
      <LinearGradient colors={def.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      {Frame ? <Frame W={W} H={H} b={b} /> : null}
    </View>
  );
}
