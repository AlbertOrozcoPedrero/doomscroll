/**
 * Post Crush (match-3 with posts): swipe a post into its neighbour (or tap one, then the other) to swap them.
 * 3+ of a category in a line get liked and cleared, the rest fall, new posts drop in, new lines clear too.
 * A swap that lines nothing up swaps back. Bad posts (bomb look) can't be moved: a line right next to one
 * blows it up, clearing the 3 × 3 around it (chains), and all of it counts. Like `goal` posts before the
 * clock runs out = won. The rules live in crushLogic.ts; this animates them.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { memo, useEffect, useRef, useState } from 'react';
import { Animated, Easing, GestureResponderEvent, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Icon, TypeIcon } from '../Icons';
import { NATIVE } from '../scenes/forever';
import { TimedHud, useClock } from './clock';
import { adjacent, canSwap, Cell, collapse, CrushConfig, CrushState, findClear, Gem, hasMove, newCrush, reshuffle, swapCells, swapMatches } from './crushLogic';
import { BOMB_COLORS, BOMB_ICON, BOMB_RIM, SkullBadge, tileOf } from './look';
import type { MinigameProps } from './registry';

const SWAP_MS = 170;
const POP_MS = 200;
/** a bad post blowing up: a bit longer, so the blast reads */
const BOOM_MS = 320;
const FALL_MS = 260;

export function PostCrush({ b, onEnd, config, rng = Math.random }: MinigameProps & { config?: CrushConfig; rng?: () => number }) {
  const cfg = config ?? b.playables.postCrush;
  const { width: W, height: H } = useWindowDimensions();
  const [s] = useState<CrushState>(() => newCrush(cfg, rng));
  const [, setFrame] = useState(0);
  const [sel, setSel] = useState<Cell | null>(null);
  const [popping, setPopping] = useState<Set<number>>(new Set());
  const [booms, setBooms] = useState<{ id: number; r: number; c: number }[]>([]);
  const boomId = useRef(0);
  const busy = useRef(false);
  const done = useRef(false);
  const alive = useRef(true);
  useEffect(() => () => void (alive.current = false), []);
  const redraw = () => setFrame((f) => f + 1);
  const wait = (ms: number) => new Promise<void>((res) => setTimeout(res, ms));

  const finish = (won: boolean) => {
    if (done.current) return;
    done.current = true;
    clock.stop();
    if (won) setTimeout(() => alive.current && onEnd(true), 500);
    else onEnd(false);
  };
  const clock = useClock(cfg.seconds, () => finish(false));

  const trySwap = async (a: Cell, c: Cell) => {
    if (busy.current || done.current) return;
    if (!canSwap(s, a, c)) return;
    busy.current = true;
    setSel(null);
    const ok = swapMatches(s, a, c);
    swapCells(s, a, c);
    redraw();
    await wait(SWAP_MS);
    if (!alive.current) return;
    if (!ok) {
      // nothing lines up: swap back
      swapCells(s, a, c);
      redraw();
      await wait(SWAP_MS);
      busy.current = false;
      return;
    }
    let clear = findClear(s);
    while (clear.cells.length) {
      setPopping(new Set(clear.cells.map((p) => s.grid[p.r][p.c].id)));
      if (clear.blasts.length) setBooms(clear.blasts.map((p) => ({ id: boomId.current++, ...p })));
      await wait(clear.blasts.length ? BOOM_MS : POP_MS);
      if (!alive.current) return;
      collapse(s, clear.cells, rng);
      setPopping(new Set());
      setBooms([]);
      redraw();
      if (s.cleared >= cfg.goal) return finish(true);
      await wait(FALL_MS);
      if (!alive.current || done.current) return;
      clear = findClear(s);
    }
    if (!hasMove(s)) {
      reshuffle(s, rng);
      redraw();
    }
    busy.current = false;
  };

  const tap = (p: Cell) => {
    if (busy.current || done.current || s.grid[p.r][p.c].bad) return;
    if (sel && adjacent(sel, p)) return void trySwap(sel, p);
    setSel(sel && sel.r === p.r && sel.c === p.c ? null : p);
  };

  const { cell, left, top } = crushLayout(cfg.cols, cfg.rows, W, H);
  return (
    <View style={StyleSheet.absoluteFill} testID="post-crush">
      <CrushBoard s={s} cell={cell} left={left} top={top} sel={sel} popping={popping} booms={booms} onSwipe={(a, c) => void trySwap(a, c)} onTap={tap} />
      <TimedHud left={clock.left} seconds={cfg.seconds} icon="heart" label={`${Math.min(s.cleared, cfg.goal)}/${cfg.goal}`} testID="crush-liked" />
    </View>
  );
}

export const crushLayout = (cols: number, rows: number, W: number, H: number) => {
  const cell = Math.floor(Math.min((W - 28) / cols, (H - 250) / rows, 70));
  return { cell, left: (W - cell * cols) / 2, top: Math.max(140, (H - cell * rows) / 2 + 30) };
};

interface BoardProps {
  s: CrushState;
  cell: number;
  left: number;
  top: number;
  sel?: Cell | null;
  popping?: Set<number>;
  /** bad posts blowing up right now */
  booms?: { id: number; r: number; c: number }[];
  onSwipe?: (a: Cell, b: Cell) => void;
  onTap?: (p: Cell) => void;
  still?: boolean;
}

/** The grid of posts (also drawn still for the minigames screen) */
export function CrushBoard({ s, cell, left, top, sel, popping, booms, onSwipe, onTap, still }: BoardProps) {
  return (
    <View style={[styles.board, { left: left - 6, top: top - 6, width: cell * s.cols + 12, height: cell * s.rows + 12 }]}>
      {/* checkerboard */}
      {s.grid.map((row, r) => row.map((_, c) => ((r + c) % 2 ? <View key={`${r},${c}`} style={[styles.check, { left: 6 + c * cell, top: 6 + r * cell, width: cell, height: cell }]} /> : null)))}
      {s.grid.flatMap((row, r) =>
        row.map((g, c) => (
          <Tile key={g.id} g={g} r={r} c={c} cell={cell} selected={!!sel && sel.r === r && sel.c === c} popping={!!popping?.has(g.id)} onSwipe={onSwipe} onTap={onTap} still={still} />
        )),
      )}
      {booms?.map((b) => <Boom key={b.id} r={b.r} c={b.c} cell={cell} />)}
    </View>
  );
}

/** A blast: a ring growing over the 3 × 3 square around the bad post */
function Boom({ r, c, cell }: { r: number; c: number; cell: number }) {
  const [t] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration: BOOM_MS, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }).start();
  }, [t]);
  const size = cell * 3;
  return (
    <Animated.View
      pointerEvents="none"
      testID="crush-boom"
      style={[
        styles.boom,
        { left: 6 + (c - 1) * cell, top: 6 + (r - 1) * cell, width: size, height: size, borderRadius: size / 2 },
        { opacity: t.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0.95, 0.8, 0] }), transform: [{ scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1.15] }) }] },
      ]}
    />
  );
}

const Tile = memo(function Tile({ g, r, c, cell, selected, popping, onSwipe, onTap, still }: { g: Gem; r: number; c: number; cell: number; selected: boolean; popping: boolean; onSwipe?: (a: Cell, b: Cell) => void; onTap?: (p: Cell) => void; still?: boolean }) {
  const [x] = useState(() => new Animated.Value(c * cell));
  const [y] = useState(() => new Animated.Value((still ? r : g.from) * cell));
  const [scale] = useState(() => new Animated.Value(1));
  const start = useRef<{ x: number; y: number; used: boolean } | null>(null);
  const at = useRef({ r, c });
  at.current = { r, c };

  useEffect(() => {
    if (still) return;
    Animated.parallel([
      Animated.timing(x, { toValue: c * cell, duration: SWAP_MS, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }),
      Animated.timing(y, { toValue: r * cell, duration: FALL_MS, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }),
    ]).start();
  }, [r, c, cell]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!popping) return;
    Animated.timing(scale, { toValue: 0, duration: POP_MS, easing: Easing.in(Easing.back(2)), useNativeDriver: NATIVE }).start();
  }, [popping, scale]);

  const t = tileOf(g.type);
  const pad = cell * 0.06;
  const move = (e: GestureResponderEvent) => {
    const a = start.current;
    if (!a || a.used) return;
    const dx = e.nativeEvent.pageX - a.x;
    const dy = e.nativeEvent.pageY - a.y;
    if (Math.hypot(dx, dy) < cell * 0.3) return;
    a.used = true;
    const p = at.current;
    onSwipe?.(p, Math.abs(dx) > Math.abs(dy) ? { r: p.r, c: p.c + (dx > 0 ? 1 : -1) } : { r: p.r + (dy > 0 ? 1 : -1), c: p.c });
  };
  return (
    <Animated.View
      style={[styles.tile, { width: cell, height: cell, padding: pad, transform: [{ translateX: x }, { translateY: y }, { scale }] }]}
      testID={still ? undefined : `crush-${r}-${c}${g.bad ? '-bad' : ''}`}
      accessibilityLabel={g.bad ? `${g.type} (bad post)` : g.type}
      onStartShouldSetResponder={() => !!onTap}
      onResponderGrant={(e) => {
        start.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY, used: false };
      }}
      onResponderMove={move}
      onResponderRelease={() => {
        if (start.current && !start.current.used) onTap?.(at.current);
        start.current = null;
      }}
      onResponderTerminationRequest={() => false}
    >
      <View style={[styles.gem, g.bad && styles.bad, selected && styles.selected]}>
        <LinearGradient colors={g.bad ? BOMB_COLORS : t.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, { borderRadius: cell * 0.2 }]} />
        <View style={styles.center} pointerEvents="none">
          <TypeIcon type={g.type} size={cell * 0.5} color={g.bad ? BOMB_ICON : t.icon} strokeWidth={g.bad ? 2.4 : 2.3} />
        </View>
        {g.bad && !popping && (
          <View style={styles.skull} pointerEvents="none">
            <SkullBadge size={Math.max(14, cell * 0.28)} />
          </View>
        )}
        {popping && (
          <View style={styles.center} pointerEvents="none">
            {g.bad ? <Icon name="burst" size={cell * 0.75} color="#ffd23f" strokeWidth={2.6} /> : <Icon name="heart" size={cell * 0.6} fill="#ff3b5c" color="#fff" />}
          </View>
        )}
      </View>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  board: { position: 'absolute', borderRadius: 18, backgroundColor: 'rgba(8,6,20,0.6)', borderWidth: 2, borderColor: 'rgba(255,255,255,0.2)', overflow: 'hidden' },
  check: { position: 'absolute', backgroundColor: 'rgba(255,255,255,0.05)' },
  tile: { position: 'absolute', left: 6, top: 6 },
  gem: { flex: 1, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'rgba(255,255,255,0.6)', overflow: 'hidden' },
  selected: { borderColor: '#fff', borderWidth: 3.5, transform: [{ scale: 1.08 }] },
  bad: { borderColor: BOMB_RIM, borderWidth: 2.5 },
  skull: { position: 'absolute', top: 1, right: 1 },
  boom: { position: 'absolute', backgroundColor: 'rgba(255,150,40,0.45)', borderWidth: 4, borderColor: '#ffd23f' },
  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
});
