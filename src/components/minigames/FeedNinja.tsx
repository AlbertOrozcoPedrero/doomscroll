/**
 * Feed Ninja (Fruit Ninja with posts): balls with post icons are thrown up from below and fall back
 * down. Swipe through them to slice them. Your ex, Ads and Doom news balls are bombs (dark, red rim,
 * skull). Slicing a bomb or dropping a good ball is a strike: `maxStrikes` and you lose. Not timed: slice `good`.
 * The rules live in ninjaLogic.ts; this runs them every frame and draws.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { memo, useEffect, useRef, useState } from 'react';
import { Animated, GestureResponderEvent, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Polyline } from 'react-native-svg';
import { colors } from '../../theme';
import { Icon, TypeIcon } from '../Icons';
import { NATIVE } from '../scenes/forever';
import { BOMB_ICON, BOMB_RIM, SkullBadge } from './look';
import { Ball, newNinja, NinjaConfig, ninjaStrikes, sliceNinja, stepNinja } from './ninjaLogic';
import type { MinigameProps } from './registry';

/** how long a swipe's trail stays visible (s) */
const TRAIL = 0.14;

export function FeedNinja({ b, onEnd, config, rng = Math.random }: MinigameProps & { config?: NinjaConfig; rng?: () => number }) {
  const cfg = config ?? b.playables.feedNinja;
  const { width: W, height: H } = useWindowDimensions();
  const game = useRef(newNinja());
  const [, setFrame] = useState(0);
  const [flash] = useState(() => new Animated.Value(0));
  const trail = useRef<{ x: number; y: number; t: number }[]>([]);
  const last = useRef<{ x: number; y: number } | null>(null);
  const ended = useRef(false);
  const missedSeen = useRef(0);
  const strikeFlash = () => {
    flash.setValue(1);
    Animated.timing(flash, { toValue: 0, duration: 380, useNativeDriver: NATIVE }).start();
  };

  useEffect(() => {
    let raf = 0;
    let prev = Date.now();
    const loop = () => {
      const now = Date.now();
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      const s = stepNinja(game.current, dt, cfg, rng, W, H);
      // a good ball fell: a strike (red flash, like a bomb)
      if (s.missed > missedSeen.current) {
        missedSeen.current = s.missed;
        strikeFlash();
      }
      setFrame((f) => f + 1);
      if (s.result && !ended.current) {
        ended.current = true;
        // a short beat so you see what happened
        setTimeout(() => onEnd(s.result === 'won'), 450);
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const point = (e: GestureResponderEvent) => ({ x: e.nativeEvent.pageX, y: e.nativeEvent.pageY });
  const cut = (to: { x: number; y: number }) => {
    const from = last.current ?? to;
    last.current = to;
    trail.current = [...trail.current, { ...to, t: game.current.t }].filter((p) => game.current.t - p.t < TRAIL);
    const hit = sliceNinja(game.current, cfg, from.x, from.y, to.x, to.y);
    if (hit.bombs) strikeFlash();
  };

  const s = game.current;
  const pts = trail.current.filter((p) => s.t - p.t < TRAIL);
  return (
    <View
      style={StyleSheet.absoluteFill}
      testID="feed-ninja"
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderGrant={(e) => {
        last.current = null;
        cut(point(e));
      }}
      onResponderMove={(e) => cut(point(e))}
      onResponderRelease={() => {
        last.current = null;
        trail.current = [];
      }}
    >
      {s.balls.map((ball) => (
        <BallView key={ball.id} ball={ball} />
      ))}
      {pts.length > 1 && (
        <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
          <Polyline points={pts.map((p) => `${p.x},${p.y}`).join(' ')} stroke="#fff" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" fill="none" opacity={0.85} />
        </Svg>
      )}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(255,40,60,0.4)', opacity: flash }]} />
      <View style={styles.hud} pointerEvents="none">
        <View style={styles.bar}>
          <View style={[styles.barFill, { width: `${(s.sliced / cfg.good) * 100}%` }]} />
        </View>
        <View style={styles.hudRow}>
          <View style={styles.stat}>
            <Icon name="heart" size={22} fill="#ff3b5c" color="#ff3b5c" />
            <Text style={styles.statText} testID="ninja-sliced">
              {s.sliced}/{cfg.good}
            </Text>
          </View>
          <View style={styles.stat} testID="ninja-strikes">
            {/* strikes: bombs sliced + posts dropped */}
            {Array.from({ length: cfg.maxStrikes }, (_, i) => (
              <Icon key={i} name="skull" size={22} color={i < ninjaStrikes(s) ? colors.danger : 'rgba(255,255,255,0.35)'} />
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}

/** A ball where it is now; once sliced, two halves drifting apart across the cut and fading. */
export function BallView({ ball, still }: { ball: Ball; still?: boolean }) {
  const d = ball.r * 2;
  const pos = { left: ball.x - ball.r, top: ball.y - ball.r, width: d, height: d };
  if (ball.state === 'flying') {
    return (
      <View style={[styles.ball, pos, { transform: [{ rotate: `${ball.angle}rad` }] }]} pointerEvents="none" testID={still ? undefined : `ninja-${ball.bomb ? 'bomb' : 'ball'}-${ball.id}`}>
        <BallBody ball={ball} />
      </View>
    );
  }
  const sep = ball.since * ball.r * 2.2;
  const fade = Math.max(0, 1 - ball.since / 1.0);
  return (
    <>
    <View style={[styles.ball, pos, { opacity: fade, transform: [{ rotate: `${ball.cut - Math.PI / 2}rad` }] }]} pointerEvents="none">
      {ball.state === 'boom' ? (
        <View style={[styles.boom, { width: d * 1.4, height: d * 1.4, borderRadius: d, left: -d * 0.2, top: -d * 0.2, transform: [{ scale: 1 + ball.since }] }]} />
      ) : (
        <>
          <View style={[styles.half, { width: ball.r, height: d, left: -sep }]}>
            <View style={{ width: d, height: d, transform: [{ rotate: `${ball.angle}rad` }] }}>
              <BallBody ball={ball} />
            </View>
          </View>
          <View style={[styles.half, { width: ball.r, height: d, left: ball.r + sep }]}>
            <View style={{ width: d, height: d, left: -ball.r, transform: [{ rotate: `${ball.angle}rad` }] }}>
              <BallBody ball={ball} />
            </View>
          </View>
        </>
      )}
    </View>
    {ball.state === 'sliced' && (
      // a like pops up from the cut
      <View style={[styles.ball, { left: ball.x - ball.r / 2, top: ball.y - ball.r / 2 - ball.since * 90, opacity: fade }]} pointerEvents="none">
        <Icon name="heart" size={ball.r} fill="#ff3b5c" color="#fff" />
      </View>
    )}
    </>
  );
}

/** What a ball looks like (drawn once per ball: only its position changes per frame) */
const BallBody = memo(function BallBody({ ball }: { ball: Ball }) {
  const d = ball.r * 2;
  return (
    <View style={{ width: d, height: d }}>
      <LinearGradient colors={ball.colors} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={[StyleSheet.absoluteFill, { borderRadius: ball.r }, styles.rim, ball.bomb && styles.bombRim]} />
      <View style={styles.center}>
        <TypeIcon type={ball.type} size={ball.r * 1.05} strokeWidth={ball.bomb ? 2.2 : 1.8} color={ball.bomb ? BOMB_ICON : 'rgba(255,255,255,0.95)'} />
      </View>
      {ball.bomb && (
        <View style={styles.badge}>
          <SkullBadge size={Math.max(20, ball.r * 0.6)} />
        </View>
      )}
    </View>
  );
}, (a, b) => a.ball.id === b.ball.id);

const styles = StyleSheet.create({
  ball: { position: 'absolute' },
  rim: { borderWidth: 2, borderColor: 'rgba(255,255,255,0.6)' },
  bombRim: { borderWidth: 3, borderColor: BOMB_RIM },
  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -4, right: -4 },
  half: { position: 'absolute', top: 0, overflow: 'hidden' },
  boom: { position: 'absolute', backgroundColor: 'rgba(255,82,82,0.55)', borderWidth: 3, borderColor: '#ffb3b3' },
  hud: { position: 'absolute', top: 54, left: 16, right: 16, gap: 8 },
  bar: { height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.15)', overflow: 'hidden' },
  barFill: { height: 8, borderRadius: 4, backgroundColor: '#3ddc84' },
  hudRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stat: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  statText: { color: '#fff', fontSize: 20, fontWeight: '900' },
});
