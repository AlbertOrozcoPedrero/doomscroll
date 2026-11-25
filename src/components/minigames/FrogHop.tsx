/**
 * Doom Crossing (Frogger-style, with posts): you are a like (a big red heart) crossing from the bottom row to the top. Cars are bad posts (each lane
 * drives one way); fences and rivers only let you through at their gaps; good posts on the road must all
 * be liked (step on them) before the top row opens. Swipe to hop (tap = forward; arrow keys on web).
 * The rules live in frogLogic.ts; this runs them every frame and draws.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { Animated, Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { colors } from '../../theme';
import { Icon, TypeIcon } from '../Icons';
import { NATIVE } from '../scenes/forever';
import { Dir, FrogConfig, FrogState, hopFrog, newFrog, stepFrog } from './frogLogic';
import { BOMB_COLORS, BOMB_ICON, BOMB_RIM } from './look';
import type { MinigameProps } from './registry';

export function FrogHop({ b, onEnd, config, rng = Math.random }: MinigameProps & { config?: FrogConfig; rng?: () => number }) {
  const cfg = config ?? b.playables.frogHop;
  const { width: W, height: H } = useWindowDimensions();
  const [game] = useState<{ s: FrogState }>(() => ({ s: newFrog(cfg, rng) }));
  const s = game.s;
  const [, setFrame] = useState(0);
  const hop = useRef(new Animated.Value(0)).current;
  const ended = useRef(false);
  const start = useRef<{ x: number; y: number } | null>(null);

  const cell = Math.floor(Math.min((W - 24) / s.cols, (H - 230) / s.rows.length));
  const boardW = cell * s.cols;
  const boardH = cell * s.rows.length;
  const left = (W - boardW) / 2;
  const top = Math.max(120, (H - boardH) / 2 + 20);

  const end = () => {
    if (!s.result || ended.current) return;
    ended.current = true;
    setTimeout(() => onEnd(s.result === 'won'), 450);
  };

  useEffect(() => {
    let raf = 0;
    let prev = Date.now();
    const loop = () => {
      const now = Date.now();
      stepFrog(s, Math.min(0.05, (now - prev) / 1000));
      prev = now;
      setFrame((f) => f + 1);
      if (s.result) return end();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const move = (dir: Dir) => {
    if (!hopFrog(s, dir)) return setFrame((f) => f + 1);
    hop.setValue(1);
    Animated.spring(hop, { toValue: 0, friction: 5, tension: 160, useNativeDriver: NATIVE }).start();
    setFrame((f) => f + 1);
    end();
  };

  // arrow keys / WASD on web
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const keys: Record<string, Dir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' };
    const onKey = (e: KeyboardEvent) => {
      const d = keys[e.key];
      if (d) {
        e.preventDefault();
        move(d);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const liked = s.goods.filter((g) => g.liked).length;

  return (
    <View
      style={StyleSheet.absoluteFill}
      testID="frog-hop"
      onStartShouldSetResponder={() => true}
      onResponderGrant={(e) => {
        start.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
      }}
      onResponderRelease={(e) => {
        const a = start.current;
        start.current = null;
        if (!a) return;
        const dx = e.nativeEvent.pageX - a.x;
        const dy = e.nativeEvent.pageY - a.y;
        if (Math.hypot(dx, dy) < 14) return move('up');
        move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
      }}
    >
      <FrogBoard s={s} cell={cell} left={left} top={top} hop={hop} />

      {/* HUD */}
      <View style={styles.hud} pointerEvents="none">
        <View style={styles.bar}>
          <View style={[styles.barFill, { width: `${(liked / s.goods.length) * 100}%` }]} />
        </View>
        <View style={styles.stat}>
          <Icon name="heart" size={22} fill="#ff3b5c" color="#ff3b5c" />
          <Text style={styles.statText} testID="frog-liked">
            {liked}/{s.goods.length}
          </Text>
        </View>
      </View>
    </View>
  );
}

/** The board, the posts, the cars and you (also drawn still, for the minigames screen's preview) */
export function FrogBoard({ s, cell, left, top, hop, still }: { s: FrogState; cell: number; left: number; top: number; hop?: Animated.Value; still?: boolean }) {
  /** test ids only on the live board (the preview behind the minigames screen has none) */
  const id = (x: string) => (still ? undefined : x);
  const boardW = cell * s.cols;
  const boardH = cell * s.rows.length;
  const liked = s.goods.filter((g) => g.liked).length;
  const fence = (r: number) => s.rows[r] === 'fence';
  return (
      <View style={{ position: 'absolute', left, top, width: boardW, height: boardH, borderRadius: 14, overflow: 'hidden' }} pointerEvents="none">
        {/* the rows */}
        {s.rows.map((k, r) => (
          <View key={r} style={[styles.row, { top: r * cell, height: cell }, ROW_BG[k]]} testID={id(`frog-row-${r}-${k}`)}>
            {k === 'road' && <View style={[styles.dash, { top: cell / 2 - 1.5 }]} />}
            {(k === 'fence' || k === 'river') &&
              Array.from({ length: s.cols }, (_, c) =>
                s.gaps[r].includes(c) ? (
                  // the way through: a hole in the fence / a bridge over the river
                  <View key={c} style={[styles.gap, { left: c * cell, width: cell, height: cell }, k === 'river' && styles.bridge]} testID={id(`frog-gap-${r}-${c}`)}>
                    {k === 'river' && [0.25, 0.5, 0.75].map((f) => <View key={f} style={[styles.plank, { top: cell * f - 1 }]} />)}
                  </View>
                ) : fence(r) ? (
                  <View key={c} style={[styles.fenceCell, { left: c * cell, width: cell, height: cell }]}>
                    {[0.2, 0.5, 0.8].map((f) => <View key={f} style={[styles.post, { left: cell * f - 3, height: cell * 0.7 }]} />)}
                    <View style={[styles.rail, { top: cell * 0.35 }]} />
                    <View style={[styles.rail, { top: cell * 0.62 }]} />
                  </View>
                ) : (
                  <View key={c} style={[styles.wave, { left: c * cell + cell * 0.2, top: cell * 0.45, width: cell * 0.6 }]} />
                ),
              )}
            {k === 'goal' && (
              <View style={styles.goalLabel}>
                <Icon name={liked === s.goods.length ? 'check' : 'warning'} size={cell * 0.4} color={s.locked > 0 ? colors.danger : '#fff'} />
                <Text style={[styles.goalText, { fontSize: cell * 0.26 }, s.locked > 0 && { color: colors.danger }]}>{liked === s.goods.length ? 'Safe!' : `Like all ${s.goods.length} first`}</Text>
              </View>
            )}
          </View>
        ))}

        {/* good posts lying on the road */}
        {s.goods.map((g, i) => (
          <View key={i} style={[styles.good, { left: g.c * cell + cell * 0.12, top: g.r * cell + cell * 0.12, width: cell * 0.76, height: cell * 0.76 }, g.liked && { opacity: 0.6 }]} testID={id(`frog-good-${i}`)}>
            <LinearGradient colors={g.colors} style={[StyleSheet.absoluteFill, { borderRadius: 10 }]} />
            <View style={styles.center}>
              <TypeIcon type={g.type} size={cell * 0.45} color="#fff" />
            </View>
            {/* liked: a small badge in the corner (the big heart is you) */}
            {g.liked && (
              <View style={[styles.likedBadge, { width: cell * 0.34, height: cell * 0.34, borderRadius: cell * 0.17 }]}>
                <Icon name="heart" size={cell * 0.2} fill="#fff" color="#fff" />
              </View>
            )}
          </View>
        ))}

        {/* cars: bad posts */}
        {s.cars.map((car) => (
          <View key={car.id} style={[styles.car, { left: car.x * cell + 3, top: car.row * cell + cell * 0.14, width: car.len * cell - 6, height: cell * 0.72 }]} testID={id(`frog-car-${car.id}`)}>
            <LinearGradient colors={BOMB_COLORS} style={[StyleSheet.absoluteFill, { borderRadius: 10 }]} />
            <View style={styles.center}>
              <TypeIcon type={car.type} size={cell * 0.42} color={BOMB_ICON} strokeWidth={2.2} />
            </View>
            {/* headlights on the front */}
            <View style={[styles.light, car.speed > 0 ? { right: 2 } : { left: 2 }, { top: cell * 0.1 }]} />
            <View style={[styles.light, car.speed > 0 ? { right: 2 } : { left: 2 }, { bottom: cell * 0.1 }]} />
          </View>
        ))}

        {/* you */}
        <Animated.View
          style={[
            styles.frog,
            { left: s.frog.c * cell, top: s.frog.r * cell, width: cell, height: cell },
            hop ? { transform: [{ scale: hop.interpolate({ inputRange: [0, 1], outputRange: [1, 1.3] }) }] } : null,
          ]}
          testID={id('frog')}
        >
          {/* you are a like: a big red heart */}
          <View style={[styles.you, { width: cell * 0.78, height: cell * 0.78, borderRadius: cell * 0.39 }, s.result === 'lost' && { backgroundColor: '#444' }]}>
            {s.result === 'lost' ? <Icon name="heartBroken" size={cell * 0.5} color="#fff" strokeWidth={2.4} /> : <Icon name="heart" size={cell * 0.52} fill="#fff" color="#fff" />}
          </View>
        </Animated.View>
      </View>

  );
}

const ROW_BG = StyleSheet.create({
  goal: { backgroundColor: '#3f9a62' },
  start: { backgroundColor: '#3f9a62' },
  grass: { backgroundColor: '#3f9a62' },
  road: { backgroundColor: '#2b2f3a' },
  fence: { backgroundColor: '#4f8a52' },
  river: { backgroundColor: '#2f6fd0' },
});

const styles = StyleSheet.create({
  row: { position: 'absolute', left: 0, right: 0 },
  dash: { position: 'absolute', left: 0, right: 0, height: 3, borderStyle: 'dashed', borderTopWidth: 3, borderColor: 'rgba(255,255,255,0.25)' },
  gap: { position: 'absolute', top: 0, backgroundColor: '#8bbf73' },
  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  bridge: { backgroundColor: '#9c6a3a' },
  plank: { position: 'absolute', left: 0, right: 0, height: 2, backgroundColor: 'rgba(0,0,0,0.25)' },
  fenceCell: { position: 'absolute', top: 0 },
  post: { position: 'absolute', bottom: 4, width: 6, borderRadius: 2, backgroundColor: '#c99a62' },
  rail: { position: 'absolute', left: 0, right: 0, height: 5, backgroundColor: '#b5844e' },
  wave: { position: 'absolute', height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.35)' },
  goalLabel: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  goalText: { color: '#fff', fontWeight: '900' },
  good: { position: 'absolute', alignItems: 'center', justifyContent: 'center', borderRadius: 10, borderWidth: 2, borderColor: 'rgba(255,255,255,0.7)' },
  car: { position: 'absolute', alignItems: 'center', justifyContent: 'center', borderRadius: 10, borderWidth: 2.5, borderColor: BOMB_RIM },
  light: { position: 'absolute', width: 5, height: 5, borderRadius: 3, backgroundColor: '#ffe9a0' },
  frog: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  you: { backgroundColor: '#ff3b5c', alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#fff', shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } },
  likedBadge: { position: 'absolute', top: -6, right: -6, backgroundColor: '#ff3b5c', borderWidth: 2, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  hud: { position: 'absolute', top: 54, left: 16, right: 16, gap: 8 },
  bar: { height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.15)', overflow: 'hidden' },
  barFill: { height: 8, borderRadius: 4, backgroundColor: '#ff3b5c' },
  stat: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  statText: { color: '#fff', fontSize: 20, fontWeight: '900' },
});
