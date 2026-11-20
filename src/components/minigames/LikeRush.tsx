/**
 * Like Rush: posts fly up the screen, tap every good one to like it. Let one get away and you lose.
 * Your ex, Ads and Doom news are bombs (dark, red rim, skull). Touching a bomb or letting a good post
 * get away is a strike: `maxStrikes` and you lose. Like `good` posts to win.
 * Not timed: like all `good` posts to win. As you go, posts come faster and less evenly (random gaps,
 * sometimes two at once), rise faster (each at its own speed) and are more often bombs.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { memo, useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import type { Balance } from '../../game/balance';
import { TypeId } from '../../game/types';
import { colors } from '../../theme';
import { Icon, TypeIcon } from '../Icons';
import { NATIVE } from '../scenes/forever';
import { BOMB_ICON, BOMB_RIM, paletteFor, rollType, SkullBadge } from './look';
import type { MinigameProps } from './registry';

export type LikeRushConfig = Balance['playables']['likeRush'];

export interface RushItem {
  id: number;
  type: TypeId;
  bomb: boolean;
  x: number;
  w: number;
  rise: number;
  colors: [string, string];
  state: 'up' | 'liked' | 'boom';
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * Math.min(1, Math.max(0, t));
const TICK_MS = 40;

export function LikeRush({ b, onEnd, config, rng = Math.random }: MinigameProps & { config?: LikeRushConfig; rng?: () => number }) {
  const cfg = config ?? b.playables.likeRush;
  const { width: W, height: H } = useWindowDimensions();
  const baseW = Math.min(124, W * 0.27);
  const [items, setItems] = useState<RushItem[]>([]);
  const [likes, setLikes] = useState(0);
  // strikes: bombs touched + good posts that got away
  const [strikes, setStrikes] = useState(0);
  const [flash] = useState(() => new Animated.Value(0));
  const done = useRef(false);
  const likesRef = useRef(0);
  const strikesRef = useRef(0);
  const missed = useRef(0);
  const spawnedGood = useRef(0);
  const nextId = useRef(0);
  const recentX = useRef<number[]>([]);
  // ids already tapped (a fast double tap arrives before the re-render)
  const hitIds = useRef(new Set<number>());
  const escaped = useRef<number | null>(null);

  const finish = (won: boolean) => {
    if (done.current) return;
    done.current = true;
    onEnd(won);
  };

  /** A free spot: not on top of the last couple of posts */
  const spotX = (w: number) => {
    let x = 0;
    for (let tries = 0; tries < 6; tries++) {
      x = 6 + rng() * (W - w - 12);
      if (recentX.current.every((r) => Math.abs(r - x) > w * 0.8)) break;
    }
    recentX.current = [x, ...recentX.current].slice(0, 2);
    return x;
  };

  /** good posts still to come: one for every like still needed (posts that got away are replaced) */
  const goodLeft = () => cfg.good - (spawnedGood.current - missed.current);
  const strike = () => {
    strikesRef.current += 1;
    setStrikes(strikesRef.current);
    flash.setValue(1);
    Animated.timing(flash, { toValue: 0, duration: 350, useNativeDriver: NATIVE }).start();
    if (strikesRef.current >= cfg.maxStrikes) finish(false);
  };

  const spawn = (p: number) => {
    const bomb = rng() < lerp(cfg.bombStart, cfg.bombEnd, p);
    if (!bomb) {
      if (goodLeft() <= 0) return;
      spawnedGood.current += 1;
    }
    const type = rollType(rng, bomb);
    const w = baseW * (0.85 + rng() * 0.3);
    const rise = lerp(cfg.riseStart, cfg.riseEnd, p) * (1 + (rng() * 2 - 1) * cfg.riseJitter);
    setItems((list) => [...list, { id: nextId.current++, type, bomb, x: spotX(w), w, rise, colors: paletteFor(rng, type, bomb), state: 'up' }]);
  };

  // one timer: gaps are decided in seconds of play, so a slow frame never bunches posts up
  useEffect(() => {
    const start = Date.now();
    let next = 0.3;
    const id = setInterval(() => {
      if (done.current) return clearInterval(id);
      const t = (Date.now() - start) / 1000;
      const p = Math.min(1, likesRef.current / cfg.good);
      if (t < next || goodLeft() <= 0) return;
      spawn(p);
      if (rng() < cfg.burstChance) spawn(p);
      next = t + lerp(cfg.gapStart, cfg.gapEnd, p) * (1 + (rng() * 2 - 1) * cfg.gapJitter);
    }, TICK_MS);
    return () => clearInterval(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const tap = (it: RushItem) => {
    if (done.current || hitIds.current.has(it.id)) return;
    hitIds.current.add(it.id);
    if (it.bomb) {
      setItems((list) => list.map((x) => (x.id === it.id ? { ...x, state: 'boom' } : x)));
      strike();
    } else {
      likesRef.current += 1;
      setLikes(likesRef.current);
      setItems((list) => list.map((x) => (x.id === it.id ? { ...x, state: 'liked' } : x)));
      if (likesRef.current >= cfg.good) finish(true);
    }
  };
  // reached the top: a good post nobody liked got away (a strike; another one comes to replace it)
  const gone = (it: RushItem) => {
    if (!it.bomb && !hitIds.current.has(it.id) && !done.current) {
      escaped.current = it.id;
      missed.current += 1;
      strike();
    }
    setItems((list) => list.filter((x) => x.id !== it.id));
  };

  return (
    <View style={StyleSheet.absoluteFill} testID="like-rush">
      {items.map((it) => (
        <Flyer key={it.id} item={it} h={it.w * 1.3} from={H} to={-it.w * 1.3 - 20} onPress={tap} onGone={gone} />
      ))}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(255,40,60,0.35)', opacity: flash }]} />
      <View style={styles.hud} pointerEvents="none">
        <View style={styles.bar}>
          <View style={[styles.barFill, { width: `${(likes / cfg.good) * 100}%` }]} />
        </View>
        <View style={styles.hudRow}>
          <View style={styles.stat}>
            <Icon name="heart" size={22} fill="#ff3b5c" color="#ff3b5c" />
            <Text style={styles.statText} testID="rush-likes">
              {likes}/{cfg.good}
            </Text>
          </View>
          <View style={styles.stat} testID="rush-strikes">
            {Array.from({ length: cfg.maxStrikes }, (_, i) => (
              <Icon key={i} name="skull" size={22} color={i < strikes ? colors.danger : 'rgba(255,255,255,0.35)'} />
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}

const Flyer = memo(function Flyer({ item, h, from, to, onPress, onGone }: { item: RushItem; h: number; from: number; to: number; onPress: (it: RushItem) => void; onGone: (it: RushItem) => void }) {
  const [y] = useState(() => new Animated.Value(from));
  const [pop] = useState(() => new Animated.Value(0));
  const w = item.w;
  useEffect(() => {
    const a = Animated.timing(y, { toValue: to, duration: item.rise * 1000, easing: Easing.linear, useNativeDriver: NATIVE });
    a.start();
    // off the top: decided by the clock, not the animation's callback (same moment, and it never gets lost)
    const t = setTimeout(() => onGone(item), item.rise * 1000);
    return () => {
      a.stop();
      clearTimeout(t);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (item.state === 'up') return;
    Animated.spring(pop, { toValue: 1, friction: 4, useNativeDriver: NATIVE }).start();
  }, [item.state, pop]);
  return (
    <Animated.View style={[styles.card, { width: w, height: h, left: item.x, transform: [{ translateY: y }] }, item.state !== 'up' && { opacity: 0.55 }]}>
      {/* a touch counts the moment it lands (no press delay: the card keeps moving) */}
      <View onStartShouldSetResponder={() => true} onResponderGrant={() => onPress(item)} style={StyleSheet.absoluteFill} testID={`rush-${item.bomb ? 'bomb' : 'post'}-${item.id}`}>
        <RushCardBody item={item} pop={pop} />
      </View>
    </Animated.View>
  );
});

/** What a flying post looks like (also drawn still, for the minigames screen's preview) */
export function RushCardBody({ item, pop }: { item: RushItem; pop?: Animated.Value }) {
  const w = item.w;
  const hit = item.state !== 'up';
  return (
    <>
      <LinearGradient colors={item.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, styles.cardBg, item.bomb && styles.bombBg]} />
      <View style={styles.cardIcon}>
        <TypeIcon type={item.type} size={w * 0.5} strokeWidth={item.bomb ? 2.2 : 1.8} color={item.bomb ? BOMB_ICON : 'rgba(255,255,255,0.95)'} />
      </View>
      {item.bomb && (
        <View style={styles.badge}>
          <SkullBadge size={Math.max(22, w * 0.26)} />
        </View>
      )}
      {hit && (
        <Animated.View style={[styles.cardIcon, pop ? { transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1.1] }) }] } : null]} pointerEvents="none">
          <Icon name={item.state === 'liked' ? 'heart' : 'skull'} size={w * 0.55} fill={item.state === 'liked' ? '#ff3b5c' : colors.danger} color="#fff" />
        </Animated.View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  card: { position: 'absolute', top: 0 },
  cardBg: { borderRadius: 16, borderWidth: 2, borderColor: 'rgba(255,255,255,0.55)' },
  bombBg: { borderWidth: 3, borderColor: BOMB_RIM },
  badge: { position: 'absolute', top: -8, right: -8 },
  cardIcon: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  hud: { position: 'absolute', top: 54, left: 16, right: 16, gap: 8 },
  bar: { height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.15)', overflow: 'hidden' },
  barFill: { height: 8, borderRadius: 4, backgroundColor: '#ff3b5c' },
  hudRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stat: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  statText: { color: '#fff', fontSize: 20, fontWeight: '900' },
});
