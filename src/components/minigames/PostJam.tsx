/**
 * Post Jam (Unblock Me with posts): a square box packed with bad posts (Your ex, Ads, Doom news) and one
 * good post. Drag the bad posts along their length to clear the way, then drag the good post out through
 * the hole in the right wall before the clock runs out. Blocks only slide along their own length and
 * never through each other. The rules live in jamLogic.ts; this draws them and handles the drags.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { memo, useEffect, useRef, useState } from 'react';
import { Animated, Easing, GestureResponderEvent, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Icon, TypeIcon } from '../Icons';
import { NATIVE } from '../scenes/forever';
import { TimedHud, useClock } from './clock';
import { Block, JamConfig, JamState, newJam, slideRange, slideTo } from './jamLogic';
import { BOMB_COLORS, BOMB_ICON, BOMB_RIM, SkullBadge, tileOf } from './look';
import type { MinigameProps } from './registry';

export function PostJam({ b, onEnd, config, rng = Math.random }: MinigameProps & { config?: JamConfig; rng?: () => number }) {
  const cfg = config ?? b.playables.postJam;
  const { width: W, height: H } = useWindowDimensions();
  const [s] = useState<JamState>(() => newJam(cfg, rng));
  const [, setFrame] = useState(0);
  const done = useRef(false);
  const finish = (won: boolean) => {
    if (done.current) return;
    done.current = true;
    clock.stop();
    if (won) setTimeout(() => onEnd(true), 650);
    else onEnd(false);
  };
  const clock = useClock(cfg.seconds, () => finish(false));

  const drop = (id: number, to: number) => {
    if (done.current) return;
    slideTo(s, id, to);
    setFrame((f) => f + 1);
    if (s.won) finish(true);
  };

  const { cell, left, top } = jamLayout(s.size, W, H);
  return (
    <View style={StyleSheet.absoluteFill} testID="post-jam">
      <JamBoard s={s} cell={cell} left={left} top={top} onDrop={drop} />
      <TimedHud left={clock.left} seconds={cfg.seconds} icon="door" label={`${s.moves} moves`} testID="jam-moves" />
    </View>
  );
}

export const jamLayout = (size: number, W: number, H: number) => {
  const cell = Math.floor(Math.min((W - 64) / size, (H - 280) / size, 66));
  return { cell, left: (W - cell * size) / 2 - 8, top: Math.max(150, (H - cell * size) / 2 + 20) };
};

const PAD = 6;
/** how far (in cells) the good post has to be dragged toward a clear exit to slide out on its own */
const NUDGE = 0.12;

/** The box, the hole and the blocks (also drawn still for the minigames screen) */
export function JamBoard({ s, cell, left, top, onDrop, still }: { s: JamState; cell: number; left: number; top: number; onDrop?: (id: number, to: number) => void; still?: boolean }) {
  const inner = cell * s.size;
  return (
    <View style={{ position: 'absolute', left, top, width: inner + PAD * 2 + 40, height: inner + PAD * 2 }} pointerEvents="box-none">
      <View style={[styles.box, { width: inner + PAD * 2, height: inner + PAD * 2 }]} pointerEvents="none">
        {Array.from({ length: s.size * s.size }, (_, i) => (
          <View key={i} style={[styles.slot, { left: PAD + (i % s.size) * cell + 2, top: PAD + Math.floor(i / s.size) * cell + 2, width: cell - 4, height: cell - 4 }]} />
        ))}
      </View>
      {/* the hole in the right wall, and the way out */}
      <View style={[styles.hole, { left: inner + PAD - 1, top: PAD + s.exitRow * cell + 3, width: PAD + 4, height: cell - 6 }]} pointerEvents="none" testID={still ? undefined : 'jam-exit'} />
      <View style={[styles.exitArrow, { left: inner + PAD * 2 + 4, top: PAD + s.exitRow * cell + cell / 2 - 14 }]} pointerEvents="none">
        <Icon name="arrow" size={28} color="#7dffb0" strokeWidth={3} />
      </View>
      <View style={{ position: 'absolute', left: PAD, top: PAD, width: inner, height: inner }} pointerEvents="box-none">
        {s.blocks.map((bk) => (
          <BlockView key={bk.id} bk={bk} pos={bk.dir === 'h' ? bk.c : bk.r} won={s.won && bk.good} s={s} cell={cell} onDrop={onDrop} still={still} />
        ))}
      </View>
    </View>
  );
}

/** `pos` and `won` are passed on their own: the block object is changed in place, so memo wouldn't see a move */
const BlockView = memo(function BlockView({ bk, pos, won, s, cell, onDrop, still }: { bk: Block; pos: number; won: boolean; s: JamState; cell: number; onDrop?: (id: number, to: number) => void; still?: boolean }) {
  const [v] = useState(() => new Animated.Value(pos * cell));
  const drag = useRef<{ page: number; from: number; lo: number; hi: number; at: number } | null>(null);

  // settle where the rules put it (after a drop); the good post slides out through the hole when it's free
  useEffect(() => {
    if (still) return;
    if (won) {
      Animated.timing(v, { toValue: (s.size + 1) * cell, duration: 450, easing: Easing.in(Easing.quad), useNativeDriver: NATIVE }).start();
      return;
    }
    Animated.spring(v, { toValue: pos * cell, friction: 7, tension: 160, useNativeDriver: NATIVE }).start();
  }, [pos, won, cell]); // eslint-disable-line react-hooks/exhaustive-deps

  const page = (e: GestureResponderEvent) => (bk.dir === 'h' ? e.nativeEvent.pageX : e.nativeEvent.pageY);
  const w = (bk.dir === 'h' ? bk.len : 1) * cell;
  const h = (bk.dir === 'v' ? bk.len : 1) * cell;
  const fixed = bk.dir === 'h' ? { top: bk.r * cell } : { left: bk.c * cell };
  const tr = bk.dir === 'h' ? { translateX: v } : { translateY: v };
  const iconSize = cell * 0.5;
  return (
    <Animated.View
      style={[styles.block, fixed, { width: w, height: h, transform: [tr] }]}
      testID={still ? undefined : `jam-${bk.good ? 'good' : 'bad'}-${bk.id}`}
      onStartShouldSetResponder={() => !!onDrop && !s.won}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => {
        const [lo, hi] = slideRange(s, bk.id);
        drag.current = { page: page(e), from: pos, lo, hi, at: pos };
      }}
      onResponderMove={(e) => {
        const d = drag.current;
        if (!d) return;
        d.at = Math.max(d.lo, Math.min(d.hi, d.from + (page(e) - d.page) / cell));
        v.setValue(d.at * cell);
      }}
      onResponderRelease={() => {
        const d = drag.current;
        drag.current = null;
        if (!d) return;
        // the good post nudged toward the hole with nothing in the way: it just goes out
        const out = bk.good && d.hi === s.size - bk.len && d.at - d.from > NUDGE;
        const to = out ? d.hi : Math.round(d.at);
        onDrop?.(bk.id, to);
        // didn't move (or not allowed): back into its slot
        if (to === d.from) Animated.spring(v, { toValue: d.from * cell, friction: 7, tension: 160, useNativeDriver: NATIVE }).start();
      }}
    >
      <View style={[styles.face, bk.good ? styles.goodFace : styles.badFace]}>
        <LinearGradient colors={bk.good ? tileOf(bk.type).colors : BOMB_COLORS} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, { borderRadius: 12 }]} />
        <View style={[styles.icons, { flexDirection: bk.dir === 'h' ? 'row' : 'column' }]} pointerEvents="none">
          <TypeIcon type={bk.type} size={iconSize} color={bk.good ? tileOf(bk.type).icon : BOMB_ICON} strokeWidth={bk.good ? 2 : 2.2} />
          {bk.good && <Icon name="heart" size={iconSize * 0.8} fill="#ff3b5c" color="#fff" />}
        </View>
        {!bk.good && (
          <View style={styles.badge} pointerEvents="none">
            <SkullBadge size={Math.max(16, cell * 0.3)} />
          </View>
        )}
        {/* grip lines: which way it slides */}
        <View style={[styles.grip, bk.dir === 'h' ? { bottom: 4, left: '35%', right: '35%', height: 3 } : { right: 4, top: '35%', bottom: '35%', width: 3 }]} />
      </View>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  box: { position: 'absolute', left: 0, top: 0, borderRadius: 16, backgroundColor: 'rgba(8,6,20,0.7)', borderWidth: PAD, borderColor: '#5b4a8a' },
  slot: { position: 'absolute', borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.04)' },
  hole: { position: 'absolute', backgroundColor: '#05030c', borderTopRightRadius: 4, borderBottomRightRadius: 4 },
  exitArrow: { position: 'absolute' },
  block: { position: 'absolute', left: 0, top: 0, padding: 3 },
  face: { flex: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  goodFace: { borderWidth: 3, borderColor: '#fff' },
  badFace: { borderWidth: 2.5, borderColor: BOMB_RIM },
  icons: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', gap: 4 },
  badge: { position: 'absolute', top: 3, right: 3 },
  grip: { position: 'absolute', borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.35)' },
});
