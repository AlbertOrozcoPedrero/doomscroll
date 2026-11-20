/**
 * Like Rush: posts fly up the screen, tap them to like them. Your ex, ads and doom news are bombs:
 * touch `maxBombs` of them and you lose. Like `target` posts before the clock runs out to win.
 * Posts come faster, rise faster and are more often bombs as time runs down.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { memo, useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import type { Balance } from '../../game/balance';
import { TYPE_MAP, TYPES } from '../../game/content';
import { TypeId } from '../../game/types';
import { colors } from '../../theme';
import { Icon, TypeIcon } from '../Icons';
import { NATIVE } from '../scenes/forever';
import type { MinigameProps } from './registry';

export type LikeRushConfig = Balance['playables']['likeRush'];

export const BOMB_TYPES: TypeId[] = ['ex', 'ads', 'news'];
const GOOD_TYPES: TypeId[] = TYPES.filter((t) => t.positive).map((t) => t.id);

interface Item {
  id: number;
  type: TypeId;
  bomb: boolean;
  x: number;
  rise: number;
  colors: [string, string];
  state: 'up' | 'liked' | 'boom';
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * Math.min(1, Math.max(0, t));
const TICK_MS = 50;

export function LikeRush({ b, onEnd, config, rng = Math.random }: MinigameProps & { config?: LikeRushConfig; rng?: () => number }) {
  const cfg = config ?? b.playables.likeRush;
  const { width: W, height: H } = useWindowDimensions();
  const cardW = Math.min(130, W * 0.28);
  const cardH = cardW * 1.3;
  const [items, setItems] = useState<Item[]>([]);
  const [likes, setLikes] = useState(0);
  const [bombs, setBombs] = useState(0);
  const [left, setLeft] = useState(cfg.seconds);
  const [flash] = useState(() => new Animated.Value(0));
  const done = useRef(false);
  const likesRef = useRef(0);
  const bombsRef = useRef(0);
  const nextId = useRef(0);
  const lastX = useRef(-1);
  // ids already tapped (a fast double tap arrives before the re-render)
  const hitIds = useRef(new Set<number>());

  const finish = (won: boolean) => {
    if (done.current) return;
    done.current = true;
    onEnd(won);
  };

  // the clock + spawner (one timer: spawns are decided from elapsed time, so a slow frame never bunches them)
  useEffect(() => {
    const start = Date.now();
    let nextSpawn = 0;
    const id = setInterval(() => {
      if (done.current) return;
      const t = (Date.now() - start) / 1000;
      const p = t / cfg.seconds;
      setLeft(Math.max(0, cfg.seconds - t));
      if (t >= cfg.seconds) {
        clearInterval(id);
        finish(likesRef.current >= cfg.target);
        return;
      }
      if (t >= nextSpawn) {
        nextSpawn = t + lerp(cfg.spawnStart, cfg.spawnEnd, p);
        const bomb = rng() < lerp(cfg.bombStart, cfg.bombEnd, p);
        const type = bomb ? BOMB_TYPES[Math.floor(rng() * BOMB_TYPES.length)] : GOOD_TYPES[Math.floor(rng() * GOOD_TYPES.length)];
        // never right on top of the last one
        let x = rng() * (W - cardW - 16) + 8;
        if (lastX.current >= 0 && Math.abs(x - lastX.current) < cardW * 0.7) x = (x + W / 2) % (W - cardW - 16) + 8;
        lastX.current = x;
        const pal = TYPE_MAP[type].colors;
        setItems((list) => [...list, { id: nextId.current++, type, bomb, x, rise: lerp(cfg.riseStart, cfg.riseEnd, p), colors: pal[Math.floor(rng() * pal.length)], state: 'up' }]);
      }
    }, TICK_MS);
    return () => clearInterval(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const tap = (it: Item) => {
    if (done.current || hitIds.current.has(it.id)) return;
    hitIds.current.add(it.id);
    if (it.bomb) {
      bombsRef.current += 1;
      setBombs(bombsRef.current);
      flash.setValue(1);
      Animated.timing(flash, { toValue: 0, duration: 350, useNativeDriver: NATIVE }).start();
      setItems((list) => list.map((x) => (x.id === it.id ? { ...x, state: 'boom' } : x)));
      if (bombsRef.current >= cfg.maxBombs) finish(false);
    } else {
      likesRef.current += 1;
      setLikes(likesRef.current);
      setItems((list) => list.map((x) => (x.id === it.id ? { ...x, state: 'liked' } : x)));
      if (likesRef.current >= cfg.target) finish(true);
    }
  };
  const gone = (id: number) => setItems((list) => list.filter((x) => x.id !== id));

  return (
    <View style={StyleSheet.absoluteFill} testID="like-rush">
      {items.map((it) => (
        <Flyer key={it.id} item={it} w={cardW} h={cardH} from={H} to={-cardH - 20} onPress={tap} onGone={gone} />
      ))}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(255,40,60,0.35)', opacity: flash }]} />
      {/* HUD */}
      <View style={styles.hud} pointerEvents="none">
        <View style={styles.bar}>
          <View style={[styles.barFill, { width: `${(left / cfg.seconds) * 100}%`, backgroundColor: left < 5 ? colors.danger : colors.accent }]} />
        </View>
        <View style={styles.hudRow}>
          <View style={styles.stat}>
            <Icon name="heart" size={22} fill="#ff3b5c" color="#ff3b5c" />
            <Text style={styles.statText} testID="rush-likes">
              {likes}/{cfg.target}
            </Text>
          </View>
          <Text style={styles.clock} testID="rush-clock">
            {left.toFixed(1)}s
          </Text>
          <View style={styles.stat}>
            {Array.from({ length: cfg.maxBombs }, (_, i) => (
              <Icon key={i} name="skull" size={22} color={i < bombs ? colors.danger : 'rgba(255,255,255,0.35)'} />
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}

const Flyer = memo(function Flyer({ item, w, h, from, to, onPress, onGone }: { item: Item; w: number; h: number; from: number; to: number; onPress: (it: Item) => void; onGone: (id: number) => void }) {
  const [y] = useState(() => new Animated.Value(from));
  const [pop] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const a = Animated.timing(y, { toValue: to, duration: item.rise * 1000, easing: Easing.linear, useNativeDriver: NATIVE });
    a.start(({ finished }) => finished && onGone(item.id));
    return () => a.stop();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (item.state === 'up') return;
    Animated.spring(pop, { toValue: 1, friction: 4, useNativeDriver: NATIVE }).start();
  }, [item.state, pop]);
  const hit = item.state !== 'up';
  return (
    <Animated.View style={[styles.card, { width: w, height: h, left: item.x, transform: [{ translateY: y }] }, hit && { opacity: 0.6 }]}>
      {/* a touch counts the moment it lands (no press delay: the card keeps moving) */}
      <View
        onStartShouldSetResponder={() => true}
        onResponderGrant={() => onPress(item)}
        style={StyleSheet.absoluteFill}
        testID={`rush-${item.bomb ? 'bomb' : 'post'}-${item.id}`}
      >
        <LinearGradient colors={item.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, styles.cardBg]} />
        <View style={styles.cardIcon}>
          <TypeIcon type={item.type} size={w * 0.5} strokeWidth={1.8} color="rgba(255,255,255,0.95)" />
        </View>
        {hit && (
          <Animated.View style={[styles.cardIcon, { transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1.1] }) }] }]} pointerEvents="none">
            <Icon name={item.state === 'liked' ? 'heart' : 'skull'} size={w * 0.55} fill={item.state === 'liked' ? '#ff3b5c' : colors.danger} color="#fff" />
          </Animated.View>
        )}
      </View>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  card: { position: 'absolute', top: 0 },
  cardBg: { borderRadius: 16, borderWidth: 2, borderColor: 'rgba(255,255,255,0.5)' },
  cardIcon: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  hud: { position: 'absolute', top: 54, left: 16, right: 16, gap: 8 },
  bar: { height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.15)', overflow: 'hidden' },
  barFill: { height: 8, borderRadius: 4 },
  hudRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stat: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  statText: { color: '#fff', fontSize: 20, fontWeight: '900' },
  clock: { color: '#fff', fontSize: 18, fontWeight: '800', fontVariant: ['tabular-nums'] },
});
