/**
 * Swipe Right: a dating app, but for posts. One profile at a time: swipe right (or tap the heart) on
 * good posts, left (or tap the X) on Your ex, Ads and Doom news, before the card's timer runs out.
 * A wrong swipe or a timeout is a strike: `maxStrikes` and you lose. `goal` right calls to win.
 * The timer gets shorter as you go. Bad posts look like bombs everywhere else (dark, red rim, skull).
 */
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import type { Balance } from '../../game/balance';
import { TYPE_MAP } from '../../game/content';
import { TypeId } from '../../game/types';
import { colors } from '../../theme';
import { Icon, TypeIcon } from '../Icons';
import { NATIVE } from '../scenes/forever';
import { BOMB_ICON, BOMB_RIM, paletteFor, rollType, SkullBadge } from './look';
import type { MinigameProps } from './registry';

export type SwipeRightConfig = Balance['playables']['swipeRight'];

/** Their dating-profile bio (the joke): two per category */
const BIOS: Partial<Record<TypeId, string[]>> = {
  pets: ['Good boy. Will sit for treats.', 'Looking for someone to throw the ball. Forever.'],
  memes: ['Fluent in sarcasm.', 'Will send you 40 reels at 3 am.'],
  food: ["Swipe right if you'd share your fries.", 'Brunch is my love language.'],
  travel: ['Passport > personality.', "I'm only in town for two days."],
  friends: ['Just here for the group chat.', 'Plus-one energy.'],
  drama: ['Lives for the tea.', 'No drama. (Lie.)'],
  crypto: ['Down 80%. Still bullish on us.', 'Not financial advice. Just love.'],
  asmr: ["I'll whisper sweet nothings. Literally.", 'Tap tap tap… still there?'],
  fitness: ['Spot me? Emotionally too.', 'Looking for my gym partner in crime.'],
  ex: ['u up?', "I've changed. (I haven't.)"],
  ads: ['Limited time offer. Just for you.', 'Swipe up for 20% off my heart.'],
  news: ['BREAKING: everything is fine.', 'Here to ruin your night.'],
};
interface Banner {
  title: string;
  sub: string;
  glow: string;
}
const MATCH: Banner = { title: "It's a match!", sub: "(with a post. we don't judge)", glow: '#ff3b8a' };
/** a right "nope": one line per bad post */
const NOPES: Partial<Record<TypeId, Banner>> = {
  ex: { title: 'Blocked.', sub: '(you deserve better)', glow: '#e53935' },
  ads: { title: 'Unsubscribed.', sub: '(they will be back)', glow: '#e53935' },
  news: { title: 'Muted.', sub: '(sleep well)', glow: '#e53935' },
};
const NAME: Partial<Record<TypeId, string>> = { ex: 'Your ex', ads: 'Totally Real Person', news: 'Doom News' };

export interface SwipeCard {
  id: number;
  type: TypeId;
  bomb: boolean;
  colors: [string, string];
  age: number;
  km: string;
  bio: string;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * Math.min(1, Math.max(0, t));
const TICK_MS = 40;

export function newSwipeCard(rng: () => number, id: number, bombChance: number): SwipeCard {
  const bomb = rng() < bombChance;
  const type = rollType(rng, bomb);
  const bios = BIOS[type] ?? [''];
  return {
    id,
    type,
    bomb,
    colors: paletteFor(rng, type, bomb),
    age: 19 + Math.floor(rng() * 16),
    // your ex lives way too close
    km: type === 'ex' ? '0.2' : (1 + rng() * 20).toFixed(0),
    bio: bios[Math.floor(rng() * bios.length)],
  };
}

export function SwipeRight({ b, onEnd, config, rng = Math.random }: MinigameProps & { config?: SwipeRightConfig; rng?: () => number }) {
  const cfg = config ?? b.playables.swipeRight;
  const { width: W, height: H } = useWindowDimensions();
  const cardW = Math.min(340, W * 0.8);
  const cardH = Math.min(cardW * 1.38, H * 0.56);
  const nextId = useRef(0);
  const [card, setCard] = useState<SwipeCard>(() => newSwipeCard(rng, nextId.current++, cfg.bombChance));
  const [right, setRight] = useState(0);
  const [strikes, setStrikes] = useState(0);
  // the line after a right call: "It's a match!" on a like, "Blocked." & co. on a nope
  const [banner, setBanner] = useState<Banner | null>(null);
  const [pan] = useState(() => new Animated.Value(0));
  const [timer] = useState(() => new Animated.Value(1));
  const [flash] = useState(() => new Animated.Value(0));
  const done = useRef(false);
  const rightRef = useRef(0);
  const strikesRef = useRef(0);
  // the card on screen can still be answered (not mid swipe-out)
  const live = useRef(true);
  const deadline = useRef(0);
  const cardRef = useRef(card);
  cardRef.current = card;

  const finish = (won: boolean) => {
    if (done.current) return;
    done.current = true;
    onEnd(won);
  };
  const timeFor = () => lerp(cfg.timeStart, cfg.timeEnd, rightRef.current / cfg.goal);

  const startTimer = () => {
    const secs = timeFor();
    deadline.current = Date.now() + secs * 1000;
    timer.setValue(1);
    Animated.timing(timer, { toValue: 0, duration: secs * 1000, easing: Easing.linear, useNativeDriver: false }).start();
  };

  const strike = () => {
    strikesRef.current += 1;
    setStrikes(strikesRef.current);
    flash.setValue(1);
    Animated.timing(flash, { toValue: 0, duration: 350, useNativeDriver: NATIVE }).start();
    if (strikesRef.current >= cfg.maxStrikes) finish(false);
  };

  /** the next profile slides in */
  const next = () => {
    if (done.current) return;
    // stop whatever is still moving the old card first: on device the fly-off runs on the native side and could
    // finish after this and park the new card off screen
    pan.stopAnimation();
    pan.setValue(0);
    setBanner(null);
    setCard(newSwipeCard(rng, nextId.current++, cfg.bombChance));
    live.current = true;
    startTimer();
  };

  /** right = like. Right call: progress; wrong one: a strike. The card flies off that way. */
  const decide = (likeIt: boolean | null) => {
    if (done.current || !live.current) return;
    live.current = false;
    timer.stopAnimation();
    const c = cardRef.current;
    const correct = likeIt !== null && likeIt === !c.bomb;
    if (correct) {
      rightRef.current += 1;
      setRight(rightRef.current);
      setBanner(likeIt ? MATCH : NOPES[c.type] ?? NOPES.ex!);
      if (rightRef.current >= cfg.goal) finish(true);
    } else strike();
    const dir = likeIt === null ? 0 : likeIt ? 1 : -1;
    // the next card comes in once this one has flown off
    Animated.timing(pan, { toValue: dir * W * 1.4, duration: 180, useNativeDriver: NATIVE }).start(() => {
      // the same beat after every swipe, left or right
      setTimeout(next, 140);
    });
  };

  // the clock: running out of time on a card is a strike (it just drops away)
  useEffect(() => {
    startTimer();
    const id = setInterval(() => {
      if (done.current) return clearInterval(id);
      if (live.current && Date.now() >= deadline.current) decide(null);
    }, TICK_MS);
    return () => clearInterval(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /** let go of a dragged card: far enough = that answer, otherwise it springs back */
  const letGoRef = useRef<(dx: number) => void>(() => {});
  letGoRef.current = (dx: number) => {
    if (!live.current) return;
    if (dx > W * 0.2) decide(true);
    else if (dx < -W * 0.2) decide(false);
    else Animated.spring(pan, { toValue: 0, useNativeDriver: NATIVE }).start();
  };
  const letGo = (dx: number) => letGoRef.current(dx);
  const responder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderMove: (_e, g) => live.current && pan.setValue(g.dx),
      // the card keeps the gesture (nothing else may steal it mid-drag)
      onPanResponderTerminationRequest: () => false,
      onPanResponderRelease: (_e, g) => letGo(g.dx),
      onPanResponderTerminate: (_e, g) => letGo(g.dx),
    }),
  ).current;

  const rotate = pan.interpolate({ inputRange: [-W, 0, W], outputRange: ['-18deg', '0deg', '18deg'] });
  const likeStamp = pan.interpolate({ inputRange: [0, W * 0.2], outputRange: [0, 1], extrapolate: 'clamp' });
  const nopeStamp = pan.interpolate({ inputRange: [-W * 0.2, 0], outputRange: [1, 0], extrapolate: 'clamp' });

  return (
    <View style={StyleSheet.absoluteFill} testID="swipe-right">
      <View style={[styles.stage, { top: 130 }]}>
        <Animated.View
          {...responder.panHandlers}
          key={card.id}
          style={{ width: cardW, height: cardH, transform: [{ translateX: pan }, { rotate }] }}
          testID={`swipe-card-${card.bomb ? 'bomb' : 'post'}`}
        >
          <ProfileCard card={card} w={cardW} h={cardH} />
          {/* the card's clock */}
          <View style={styles.timerTrack} pointerEvents="none">
            <Animated.View style={[styles.timerFill, { width: timer.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
          </View>
          <Animated.View style={[styles.stamp, styles.stampLike, { opacity: likeStamp }]} pointerEvents="none">
            <Text style={[styles.stampText, { color: '#3ddc84' }]}>LIKE</Text>
          </Animated.View>
          <Animated.View style={[styles.stamp, styles.stampNope, { opacity: nopeStamp }]} pointerEvents="none">
            <Text style={[styles.stampText, { color: colors.danger }]}>NOPE</Text>
          </Animated.View>
        </Animated.View>
      </View>
      {banner && (
        <View style={styles.match} pointerEvents="none" testID={banner === MATCH ? 'swipe-match' : 'swipe-nope-banner'}>
          <Text style={[styles.matchText, { textShadowColor: banner.glow }]}>{banner.title}</Text>
          <Text style={styles.matchSub}>{banner.sub}</Text>
        </View>
      )}
      <View style={styles.buttons}>
        <Pressable onPress={() => decide(false)} style={({ pressed }) => [styles.btn, styles.btnNope, pressed && styles.pressed]} testID="swipe-nope" hitSlop={8}>
          <Icon name="close" size={34} color={colors.danger} shadow={false} />
        </Pressable>
        <Pressable onPress={() => decide(true)} style={({ pressed }) => [styles.btn, styles.btnLike, pressed && styles.pressed]} testID="swipe-like" hitSlop={8}>
          <Icon name="heart" size={34} fill="#3ddc84" color="#3ddc84" shadow={false} />
        </Pressable>
      </View>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(255,40,60,0.35)', opacity: flash }]} />
      <View style={styles.hud} pointerEvents="none">
        <View style={styles.bar}>
          <View style={[styles.barFill, { width: `${(right / cfg.goal) * 100}%` }]} />
        </View>
        <View style={styles.hudRow}>
          <View style={styles.stat}>
            <Icon name="check" size={22} color="#3ddc84" />
            <Text style={styles.statText} testID="swipe-count">
              {right}/{cfg.goal}
            </Text>
          </View>
          <View style={styles.stat} testID="swipe-strikes">
            {Array.from({ length: cfg.maxStrikes }, (_, i) => (
              <Icon key={i} name="skull" size={22} color={i < strikes ? colors.danger : 'rgba(255,255,255,0.35)'} />
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}

/** A post's dating profile (also drawn still for the minigames screen) */
export function ProfileCard({ card, w, h }: { card: SwipeCard; w: number; h: number }) {
  const name = NAME[card.type] ?? TYPE_MAP[card.type].label;
  return (
    <View style={[styles.card, { width: w, height: h }, card.bomb && styles.bombCard]}>
      <LinearGradient colors={card.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={styles.art}>
        <TypeIcon type={card.type} size={w * 0.42} strokeWidth={card.bomb ? 2.2 : 1.6} color={card.bomb ? BOMB_ICON : 'rgba(255,255,255,0.95)'} />
      </View>
      {card.bomb && (
        <View style={styles.skull}>
          <SkullBadge size={34} />
        </View>
      )}
      <LinearGradient colors={['transparent', 'rgba(0,0,0,0.75)']} style={styles.info}>
        <Text style={styles.name} numberOfLines={1}>
          {name}, <Text style={styles.age}>{card.age}</Text>
        </Text>
        <Text style={styles.km}>{card.km} km away</Text>
        <Text style={styles.bio} numberOfLines={2}>
          {card.bio}
        </Text>
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  card: { borderRadius: 22, overflow: 'hidden', borderWidth: 2, borderColor: 'rgba(255,255,255,0.6)', backgroundColor: '#111' },
  bombCard: { borderWidth: 3, borderColor: BOMB_RIM },
  art: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', paddingBottom: 70 },
  skull: { position: 'absolute', top: 18, right: 14 },
  info: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 40, paddingBottom: 16, gap: 2 },
  name: { color: '#fff', fontSize: 26, fontWeight: '900' },
  age: { fontWeight: '500' },
  km: { color: 'rgba(255,255,255,0.75)', fontSize: 13, fontWeight: '600' },
  bio: { color: '#fff', fontSize: 15, fontWeight: '600', marginTop: 4 },
  timerTrack: { position: 'absolute', top: 10, left: 14, right: 14, height: 6, borderRadius: 3, backgroundColor: 'rgba(0,0,0,0.35)', overflow: 'hidden' },
  timerFill: { height: 6, borderRadius: 3, backgroundColor: '#fff' },
  stamp: { position: 'absolute', top: 36, borderWidth: 4, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 2 },
  stampLike: { left: 18, borderColor: '#3ddc84', transform: [{ rotate: '-16deg' }] },
  stampNope: { right: 18, borderColor: colors.danger, transform: [{ rotate: '16deg' }] },
  stampText: { fontSize: 32, fontWeight: '900', letterSpacing: 2 },
  match: { position: 'absolute', left: 0, right: 0, top: '42%', alignItems: 'center' },
  matchText: { color: '#fff', fontSize: 38, fontWeight: '900', fontStyle: 'italic', textShadowColor: '#ff3b8a', textShadowRadius: 12 },
  matchSub: { color: 'rgba(255,255,255,0.85)', fontSize: 14, fontWeight: '700' },
  buttons: { position: 'absolute', left: 0, right: 0, bottom: 56, flexDirection: 'row', justifyContent: 'center', gap: 48 },
  btn: { width: 74, height: 74, borderRadius: 37, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.45)', borderWidth: 3 },
  btnNope: { borderColor: colors.danger },
  btnLike: { borderColor: '#3ddc84' },
  pressed: { transform: [{ scale: 0.92 }] },
  hud: { position: 'absolute', top: 54, left: 16, right: 16, gap: 8 },
  bar: { height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.15)', overflow: 'hidden' },
  barFill: { height: 8, borderRadius: 4, backgroundColor: '#3ddc84' },
  hudRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stat: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  statText: { color: '#fff', fontSize: 20, fontWeight: '900' },
});
