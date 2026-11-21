/**
 * Whack-a-Post: posts pop up out of a grid of holes. Tap (whack) the good ones to like them, leave
 * Your ex, Ads and Doom news alone. Whacking a bomb or letting a good post duck back down unliked
 * is a strike: `maxStrikes` and you lose. Like `good` posts to win. Posts pop up faster, stay up
 * less and are more often bombs as you go.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { memo, useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import type { Balance } from '../../game/balance';
import { TypeId } from '../../game/types';
import { colors } from '../../theme';
import { Icon, TypeIcon } from '../Icons';
import { NATIVE } from '../scenes/forever';
import { BOMB_ICON, BOMB_RIM, paletteFor, rollType, SkullBadge } from './look';
import type { MinigameProps } from './registry';

export type WhackPostConfig = Balance['playables']['whackPost'];

export interface Mole {
  id: number;
  hole: number;
  type: TypeId;
  bomb: boolean;
  colors: [string, string];
  /** seconds it stays up */
  up: number;
  state: 'up' | 'liked' | 'boom';
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * Math.min(1, Math.max(0, t));
const TICK_MS = 40;

export function WhackPost({ b, onEnd, config, rng = Math.random }: MinigameProps & { config?: WhackPostConfig; rng?: () => number }) {
  const cfg = config ?? b.playables.whackPost;
  const { width: W, height: H } = useWindowDimensions();
  const cell = Math.floor(Math.min((W - 24) / cfg.cols, (H - 240) / cfg.rows));
  const [moles, setMoles] = useState<Mole[]>([]);
  const [likes, setLikes] = useState(0);
  const [strikes, setStrikes] = useState(0);
  const [flash] = useState(() => new Animated.Value(0));
  const done = useRef(false);
  const likesRef = useRef(0);
  const strikesRef = useRef(0);
  const spawnedGood = useRef(0);
  const missed = useRef(0);
  const nextId = useRef(0);
  const busy = useRef(new Set<number>());
  const hitIds = useRef(new Set<number>());

  const finish = (won: boolean) => {
    if (done.current) return;
    done.current = true;
    onEnd(won);
  };
  const goodLeft = () => cfg.good - (spawnedGood.current - missed.current);
  const strike = () => {
    strikesRef.current += 1;
    setStrikes(strikesRef.current);
    flash.setValue(1);
    Animated.timing(flash, { toValue: 0, duration: 350, useNativeDriver: NATIVE }).start();
    if (strikesRef.current >= cfg.maxStrikes) finish(false);
  };

  const remove = (id: number, hole: number) => {
    busy.current.delete(hole);
    setMoles((list) => list.filter((m) => m.id !== id));
  };

  const spawn = (p: number) => {
    const free = Array.from({ length: cfg.cols * cfg.rows }, (_, i) => i).filter((i) => !busy.current.has(i));
    if (!free.length || busy.current.size >= cfg.maxUp) return;
    const bomb = rng() < lerp(cfg.bombStart, cfg.bombEnd, p);
    if (!bomb) {
      if (goodLeft() <= 0) return;
      spawnedGood.current += 1;
    }
    const hole = free[Math.floor(rng() * free.length)];
    const type = rollType(rng, bomb);
    const m: Mole = { id: nextId.current++, hole, type, bomb, colors: paletteFor(rng, type, bomb), up: lerp(cfg.upStart, cfg.upEnd, p), state: 'up' };
    busy.current.add(hole);
    setMoles((list) => [...list, m]);
    // ducks back down: a good post nobody liked is a strike (and another one will come to replace it)
    setTimeout(() => {
      if (done.current) return;
      if (!hitIds.current.has(m.id)) {
        if (!m.bomb) {
          missed.current += 1;
          strike();
        }
        remove(m.id, m.hole);
      }
    }, m.up * 1000);
  };

  useEffect(() => {
    const start = Date.now();
    let next = 0.4;
    const id = setInterval(() => {
      if (done.current) return clearInterval(id);
      const t = (Date.now() - start) / 1000;
      if (t < next) return;
      spawn(Math.min(1, likesRef.current / cfg.good));
      next = t + lerp(cfg.gapStart, cfg.gapEnd, likesRef.current / cfg.good) * (0.7 + rng() * 0.6);
    }, TICK_MS);
    return () => clearInterval(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const whack = (m: Mole) => {
    if (done.current || hitIds.current.has(m.id)) return;
    hitIds.current.add(m.id);
    setMoles((list) => list.map((x) => (x.id === m.id ? { ...x, state: m.bomb ? 'boom' : 'liked' } : x)));
    if (m.bomb) strike();
    else {
      likesRef.current += 1;
      setLikes(likesRef.current);
      if (likesRef.current >= cfg.good) finish(true);
    }
    setTimeout(() => remove(m.id, m.hole), 280);
  };

  const left = (W - cell * cfg.cols) / 2;
  const top = Math.max(130, (H - cell * cfg.rows) / 2 + 30);
  return (
    <View style={StyleSheet.absoluteFill} testID="whack-post">
      <WhackBoard cfg={cfg} cell={cell} left={left} top={top} moles={moles} onWhack={whack} />
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(255,40,60,0.35)', opacity: flash }]} />
      <View style={styles.hud} pointerEvents="none">
        <View style={styles.bar}>
          <View style={[styles.barFill, { width: `${(likes / cfg.good) * 100}%` }]} />
        </View>
        <View style={styles.hudRow}>
          <View style={styles.stat}>
            <Icon name="heart" size={22} fill="#ff3b5c" color="#ff3b5c" />
            <Text style={styles.statText} testID="whack-likes">
              {likes}/{cfg.good}
            </Text>
          </View>
          <View style={styles.stat} testID="whack-strikes">
            {Array.from({ length: cfg.maxStrikes }, (_, i) => (
              <Icon key={i} name="skull" size={22} color={i < strikes ? colors.danger : 'rgba(255,255,255,0.35)'} />
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}

/** The holes and whatever is popping out of them (also drawn still for the minigames screen) */
export function WhackBoard({ cfg, cell, left, top, moles, onWhack, still }: { cfg: WhackPostConfig; cell: number; left: number; top: number; moles: Mole[]; onWhack?: (m: Mole) => void; still?: boolean }) {
  const byHole = new Map(moles.map((m) => [m.hole, m]));
  return (
    <>
      {Array.from({ length: cfg.cols * cfg.rows }, (_, i) => {
        const x = left + (i % cfg.cols) * cell;
        const y = top + Math.floor(i / cfg.cols) * cell;
        const m = byHole.get(i);
        return (
          <View key={i} style={{ position: 'absolute', left: x, top: y, width: cell, height: cell }}>
            {/* the hole */}
            <View style={[styles.hole, { left: cell * 0.08, right: cell * 0.08, height: cell * 0.26, bottom: cell * 0.06, borderRadius: cell * 0.4 }]} />
            {/* the post pops out of it (clipped at the hole's rim) */}
            <View style={[styles.clip, { height: cell * 0.9 }]} pointerEvents="box-none">
              {m && <PopUp key={m.id} m={m} size={cell} onWhack={onWhack} still={still} />}
            </View>
            <View style={[styles.rim, { left: cell * 0.08, right: cell * 0.08, height: cell * 0.13, bottom: cell * 0.06, borderBottomLeftRadius: cell * 0.4, borderBottomRightRadius: cell * 0.4 }]} pointerEvents="none" />
          </View>
        );
      })}
    </>
  );
}

const PopUp = memo(function PopUp({ m, size, onWhack, still }: { m: Mole; size: number; onWhack?: (m: Mole) => void; still?: boolean }) {
  const [rise] = useState(() => new Animated.Value(still ? 1 : 0));
  const [pop] = useState(() => new Animated.Value(0));
  const w = size * 0.7;
  const h = size * 0.78;
  useEffect(() => {
    if (still) return;
    Animated.spring(rise, { toValue: 1, friction: 6, tension: 90, useNativeDriver: NATIVE }).start();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (m.state === 'up') return;
    Animated.spring(pop, { toValue: 1, friction: 4, useNativeDriver: NATIVE }).start();
  }, [m.state, pop]);
  const translateY = rise.interpolate({ inputRange: [0, 1], outputRange: [h, 0] });
  return (
    <Animated.View style={[styles.mole, { width: w, height: h, left: (size - w) / 2, transform: [{ translateY }] }]}>
      <View onStartShouldSetResponder={() => true} onResponderGrant={() => onWhack?.(m)} style={StyleSheet.absoluteFill} testID={`whack-${m.bomb ? 'bomb' : 'post'}-${m.id}`}>
        <LinearGradient colors={m.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, styles.moleBg, m.bomb && styles.bombBg]} />
        <View style={styles.center}>
          <TypeIcon type={m.type} size={w * 0.55} strokeWidth={m.bomb ? 2.2 : 1.8} color={m.bomb ? BOMB_ICON : 'rgba(255,255,255,0.95)'} />
        </View>
        {m.bomb && (
          <View style={styles.badge}>
            <SkullBadge size={Math.max(18, w * 0.28)} />
          </View>
        )}
        {m.state !== 'up' && (
          <Animated.View style={[styles.center, { transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1.1] }) }] }]} pointerEvents="none">
            <Icon name={m.state === 'liked' ? 'heart' : 'skull'} size={w * 0.6} fill={m.state === 'liked' ? '#ff3b5c' : colors.danger} color="#fff" />
          </Animated.View>
        )}
      </View>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  hole: { position: 'absolute', backgroundColor: '#07040c', borderWidth: 2, borderColor: 'rgba(255,255,255,0.18)' },
  // posts rise from behind the hole's front lip
  clip: { position: 'absolute', left: 0, right: 0, bottom: '16%', overflow: 'hidden', justifyContent: 'flex-end' },
  rim: { position: 'absolute', backgroundColor: '#07040c', borderLeftWidth: 2, borderRightWidth: 2, borderBottomWidth: 2, borderColor: 'rgba(255,255,255,0.18)' },
  mole: { position: 'absolute', bottom: 0 },
  moleBg: { borderTopLeftRadius: 16, borderTopRightRadius: 16, borderBottomLeftRadius: 6, borderBottomRightRadius: 6, borderWidth: 2, borderColor: 'rgba(255,255,255,0.55)' },
  bombBg: { borderWidth: 3, borderColor: BOMB_RIM },
  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: 2, right: 2 },
  hud: { position: 'absolute', top: 54, left: 16, right: 16, gap: 8 },
  bar: { height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.15)', overflow: 'hidden' },
  barFill: { height: 8, borderRadius: 4, backgroundColor: '#ff3b5c' },
  hudRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stat: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  statText: { color: '#fff', fontSize: 20, fontWeight: '900' },
});
