import { useEffect, useMemo, useRef, useState } from 'react';
import { ItemTile } from './ItemTile';
import { Glyph, IconText, UpgradeGlyph } from './Icons';
import { Animated, Easing, Modal, PanResponder, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { G, Path, Polyline } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { FRIEND_MAP, friendText } from '../game/friends';
import { Choice, describeChange, friendLevel, PackDef, parseCategory } from '../game/shop';
import { categoryLevel } from '../game/economy';
import { SaveData } from '../game/types';
import { colors, RARITY as RARITY_SCALE, RarityName } from '../theme';
import { FriendAvatar, FriendButton, FriendRow, RarityBadge } from './Friends';
import { ChoiceDetail, ChoiceTitle, RichText } from './Chips';
import { getBalance } from '../game/balance';
import { Aura, KIND_STYLE, PackArt, packAura } from './PackArt';
import { PackFloating } from './PackFloating';
import { usePrefs } from '../state/prefs';

export type { OpenPack } from '../game/shop';
import type { OpenPack } from '../game/shop';

interface Props {
  open: OpenPack | null;
  save: SaveData;
  installed: string[];
  slots: number;
  onPick: (choice: Choice, replaceIndex?: number) => void;
  onDone: () => void;
}

const ND = Platform.OS !== 'web';
/** height of the Take button row under each card */
const TAKE_H = 58;
const RARITY: Record<string, { edge: [string, string]; label: string; text: string }> = {
  common: { edge: ['#3a3a4d', '#24242f'], label: 'COMMON', text: '#b8b8c8' },
  uncommon: { edge: ['#9bf0bf', '#1f9d57'], label: 'UNCOMMON', text: '#3ddc84' },
  rare: { edge: ['#9cc0ff', '#2f5fe0'], label: 'RARE', text: '#4f8cff' },
  legend: { edge: ['#fff1a8', '#ffb300'], label: 'LEGEND', text: '#ffcc33' },
};
const haptic = (f: () => Promise<void>) => {
  if (Platform.OS !== 'web') f().catch(() => {});
};

export function PackModal(props: Props) {
  if (!props.open) return null;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={props.onDone}>
      <PackFlow key={props.open.id} {...props} open={props.open} />
    </Modal>
  );
}

function PackFlow({ open, save, installed, slots, onPick, onDone }: Props & { open: OpenPack }) {
  const [phase, setPhase] = useState<'reveal' | 'choose'>('reveal');
  const layout = usePrefs((p) => p.packLayout);
  return (
    <View style={styles.backdrop} testID="pack-modal">
      {phase === 'reveal' ? (
        <Reveal pack={open.pack} onDone={() => setPhase('choose')} />
      ) : (
        // Layout 2: every pack (friend suggestions too) is floating cards
        layout === 'floating' ? (
          <PackFloating open={open} save={save} installed={installed} slots={slots} onPick={onPick} onDone={onDone} />
        ) : open.pack.kind === 'friends' ? (
          <FriendSuggestions open={open} save={save} installed={installed} slots={slots} onPick={onPick} onDone={onDone} />
        ) : (
          <Carousel open={open} save={save} installed={installed} slots={slots} onPick={onPick} onDone={onDone} />
        )
      )}
    </View>
  );
}

// ------------------------------------------------------------------
// Phase 1: the pack shines, shakes, cracks and bursts open
// ------------------------------------------------------------------
// The pack tears open just under the top seal, left to right (viewBox 100×160, tear line ≈ y 32–39),
// on the same jagged line the opened pack shows in the shop (PackArt TEAR).
const CRACKS = [
  '4,36 10,33 15,38 22,34 28,39',
  '28,39 35,33 41,37 48,32',
  '48,32 55,38 61,34 68,39',
  '68,39 74,33 81,37 88,34 96,37',
];
const RAYS = Array.from({ length: 14 }, (_, i) => {
  const a = (i / 14) * Math.PI * 2;
  const w = 0.09;
  const p = (ang: number) => `${50 + Math.cos(ang) * 60} ${50 + Math.sin(ang) * 60}`;
  return `M50 50 L${p(a - w)} L${p(a + w)} Z`;
});

function Reveal({ pack, onDone }: { pack: PackDef; onDone: () => void }) {
  const { width, height } = useWindowDimensions();
  const packW = Math.min(width * 0.52, 230);
  const packH = packW * 1.6;
  const k = KIND_STYLE[pack.kind];
  // gold / silver packs light the room in their tier colour
  const aura = packAura(pack);
  const glowColor = aura?.color ?? k.from;
  const rayA = aura ? aura.color : '#fff';
  const rayB = aura ? '#fff' : k.from;

  const intro = useRef(new Animated.Value(0)).current; // zoom in
  const charge = useRef(new Animated.Value(0)).current; // 0..1 build-up (glow / rays)
  const shake = useRef(new Animated.Value(0)).current; // -1..1
  const shine = useRef(new Animated.Value(0)).current; // sweep
  const crack = useRef(new Animated.Value(0)).current; // 0..4 cracks visible
  const burst = useRef(new Animated.Value(0)).current; // split + flash
  const spin = useRef(new Animated.Value(0)).current;
  const done = useRef(false);

  const finish = () => {
    if (done.current) return;
    done.current = true;
    onDone();
  };

  useEffect(() => {
    const shakeStep = (amp: number, ms: number) =>
      Animated.sequence([
        Animated.timing(shake, { toValue: amp, duration: ms, useNativeDriver: ND }),
        Animated.timing(shake, { toValue: -amp, duration: ms, useNativeDriver: ND }),
      ]);
    const rumble = Animated.sequence([0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1, 1].map((a, i) => shakeStep(a, 70 - i * 4)));
    const cracks = Animated.sequence(
      [1, 2, 3, 4].map((n) =>
        Animated.sequence([Animated.delay(150), Animated.timing(crack, { toValue: n, duration: 40, useNativeDriver: ND })]),
      ),
    );
    Animated.loop(Animated.timing(spin, { toValue: 1, duration: 9000, easing: Easing.linear, useNativeDriver: ND })).start();

    const crackHaptics = [600, 750, 900, 1050].map((t) => setTimeout(() => haptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)), t));
    const boom = setTimeout(() => haptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy)), 1250);

    Animated.sequence([
      Animated.spring(intro, { toValue: 1, friction: 6, tension: 70, useNativeDriver: ND }),
      Animated.parallel([
        Animated.timing(charge, { toValue: 1, duration: 1000, easing: Easing.in(Easing.quad), useNativeDriver: ND }),
        Animated.sequence([
          Animated.timing(shine, { toValue: 1, duration: 450, easing: Easing.inOut(Easing.quad), useNativeDriver: ND }),
          Animated.timing(shine, { toValue: 2, duration: 350, easing: Easing.inOut(Easing.quad), useNativeDriver: ND }),
        ]),
        Animated.sequence([Animated.delay(250), rumble]),
        Animated.sequence([Animated.delay(250), cracks]),
      ]),
      Animated.timing(burst, { toValue: 1, duration: 650, easing: Easing.out(Easing.cubic), useNativeDriver: ND }),
    ]).start(({ finished }) => finished && finish());

    return () => {
      crackHaptics.forEach(clearTimeout);
      clearTimeout(boom);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const scale = Animated.multiply(
    intro.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }),
    charge.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }),
  );
  const rotate = shake.interpolate({ inputRange: [-1, 1], outputRange: ['-5deg', '5deg'] });
  const tx = shake.interpolate({ inputRange: [-1, 1], outputRange: [-4, 4] });
  const glow = Animated.add(charge, burst).interpolate({ inputRange: [0, 1, 2], outputRange: [0.15, 0.9, 0] });
  const raysScale = Animated.add(charge, burst).interpolate({ inputRange: [0, 1, 2], outputRange: [0.6, 1.1, 2.4] });
  const spinDeg = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const shineX = shine.interpolate({ inputRange: [0, 1, 2], outputRange: [-packW, packW, -packW] });
  const crackOp = (n: number) => crack.interpolate({ inputRange: [n - 1, n], outputRange: [0, 1], extrapolate: 'clamp' });
  const flash = burst.interpolate({ inputRange: [0, 0.12, 0.5], outputRange: [0, 1, 0], extrapolate: 'clamp' });
  const topY = burst.interpolate({ inputRange: [0, 1], outputRange: [0, -height * 0.6] });
  const topRot = burst.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-35deg'] });
  const botY = burst.interpolate({ inputRange: [0, 1], outputRange: [0, height * 0.25] });
  const partsOp = burst.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 1, 0] });
  // intact pack → torn halves, swapped the instant the burst starts
  const intactOp = burst.interpolate({ inputRange: [0, 0.02], outputRange: [1, 0], extrapolate: 'clamp' });
  const piecesOp = burst.interpolate({ inputRange: [0, 0.02, 0.6, 1], outputRange: [0, 1, 1, 0], extrapolate: 'clamp' });
  const fxOp = burst.interpolate({ inputRange: [0, 0.1], outputRange: [1, 0], extrapolate: 'clamp' });


  return (
    <Pressable style={styles.revealWrap} onPress={finish} testID="pack-reveal">
      {/* light rays */}
      <Animated.View style={{ position: 'absolute', width: width * 1.6, height: width * 1.6, opacity: glow, transform: [{ rotate: spinDeg }, { scale: raysScale }] }} pointerEvents="none">
        <Svg width="100%" height="100%" viewBox="0 0 100 100">
          <G>
            {RAYS.map((d, i) => (
              <Path key={i} d={d} fill={i % 2 ? rayB : rayA} opacity={i % 2 ? 0.35 : aura ? 0.4 : 0.22} />
            ))}
          </G>
        </Svg>
      </Animated.View>
      {/* soft glow: stacked translucent discs fake a radial gradient */}
      {[2.4, 1.9, 1.5, 1.15].map((f, i) => (
        <Animated.View key={f} style={{ position: 'absolute', width: packW * f, height: packW * f, borderRadius: packW * f, backgroundColor: i === 3 ? '#fff' : glowColor, opacity: Animated.multiply(glow, [0.12, 0.16, 0.22, 0.18][i]) }} pointerEvents="none" />
      ))}

      <Animated.View style={{ width: packW, height: packH, transform: [{ translateX: tx }, { rotate }, { scale }] }}>
        {/* tier aura around the whole pack (fades as it bursts) */}
        {aura && (
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: fxOp }]} pointerEvents="none">
            <Aura color={aura.color} width={packW} height={packH} dim={false} />
          </Animated.View>
        )}
        {/* the whole pack until it bursts (no tear line on it before then) */}
        <Animated.View style={{ position: 'absolute', top: 0, width: packW, height: packH, opacity: intactOp }}>
          <PackArt def={pack} price={0} state="buy" width={packW} onPress={() => {}} bare />
        </Animated.View>
        {/* at the burst it splits on the same jagged line the cracks draw: body drops, seal strip flies off */}
        <Animated.View style={{ position: 'absolute', top: 0, width: packW, height: packH, opacity: piecesOp, transform: [{ translateY: botY }] }}>
          <PackArt def={pack} price={0} state="buy" width={packW} onPress={() => {}} bare piece="body" />
        </Animated.View>
        <Animated.View style={{ position: 'absolute', top: 0, width: packW, height: packH, opacity: piecesOp, transformOrigin: '50% 14%', transform: [{ translateY: topY }, { rotate: topRot }] }}>
          <PackArt def={pack} price={0} state="buy" width={packW} onPress={() => {}} bare piece="flap" />
        </Animated.View>
        {/* shine sweep + cracks (only before the burst) */}
        <Animated.View style={[StyleSheet.absoluteFill, { overflow: 'hidden', borderRadius: 6, opacity: fxOp }]} pointerEvents="none">
          <Animated.View style={{ position: 'absolute', top: -packH * 0.2, bottom: -packH * 0.2, width: packW * 0.45, transform: [{ translateX: shineX }, { rotate: '20deg' }] }}>
            <LinearGradient colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.75)', 'rgba(255,255,255,0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
          </Animated.View>
          {CRACKS.map((pts, i) => (
            <Animated.View key={i} style={[StyleSheet.absoluteFill, { opacity: crackOp(i + 1) }]}>
              <Svg width="100%" height="100%" viewBox="0 0 100 160">
                <Polyline points={pts} fill="none" stroke="#fff6c2" strokeWidth={4} strokeOpacity={0.35} strokeLinejoin="round" />
                <Polyline points={pts} fill="none" stroke="#fff" strokeWidth={1.4} strokeLinejoin="round" />
              </Svg>
            </Animated.View>
          ))}
        </Animated.View>
      </Animated.View>

      <Animated.Text style={[styles.skipHint, { opacity: fxOp }]} pointerEvents="none">
        tap to skip
      </Animated.Text>
      <Animated.Text style={[styles.revealHint, { opacity: partsOp }, aura && { color: aura.color }]}>
        {aura ? (aura.tier === 'gold' ? '✦ ' : '✧ ') : ''}
        {pack.name}
      </Animated.Text>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: aura?.tier === 'gold' ? '#fff3c4' : '#fff', opacity: flash }]} pointerEvents="none" />
    </Pressable>
  );
}

// ------------------------------------------------------------------
// Phase 2: swipeable card carousel
// ------------------------------------------------------------------
function Carousel({ open, save, installed, slots, onPick, onDone }: Props & { open: OpenPack }) {
  const { width, height } = useWindowDimensions();
  const [replacing, setReplacing] = useState<Choice | null>(null);
  const [index, setIndex] = useState(0);
  const pos = useRef(new Animated.Value(0)).current; // float index of the centred card
  const posNow = useRef(0);
  const dragStart = useRef(0);
  const lastDrag = useRef(0); // presses right after a swipe are ignored
  const tapOk = () => Date.now() - lastDrag.current > 250;
  const enter = useRef(new Animated.Value(0)).current;
  const b = getBalance();

  const cardW = Math.min(width * 0.7, 300);
  const gap = 14;
  void gap;
  const step = cardW + gap;
  const side = (width - cardW) / 2;
  const cardH = Math.min(cardW * 1.4, height * 0.5);
  const full = installed.length >= slots;
  // picked cards leave the carousel; the pack closes once you've picked all you can
  const choices = open.choices.filter((c) => !open.taken.includes(c.key));
  const n = choices.length;
  const nRef = useRef(n);
  nRef.current = n;
  const done = open.picksLeft <= 0;

  useEffect(() => {
    Animated.spring(enter, { toValue: 1, friction: 7, tension: 50, useNativeDriver: ND }).start();
    const id = pos.addListener(({ value }) => {
      posNow.current = value;
      setIndex(Math.max(0, Math.min(nRef.current - 1, Math.round(value))));
    });
    return () => pos.removeListener(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A card was picked and left the carousel. The cards after it "gather": they start one step to
  // the right (where they were) and slide left to close the gap, so the next card takes focus.
  // If the picked card was the last one, the carousel slides back to the previous card instead.
  // (Detected during render so the very first frame without the card is already shifted.)
  const shift = useRef(new Animated.Value(0)).current;
  const gapAt = useRef<number | null>(null);
  const prevKeys = useRef(choices.map((c) => c.key));
  const keys = choices.map((c) => c.key);
  if (keys.join('|') !== prevKeys.current.join('|')) {
    const removed = prevKeys.current.findIndex((k) => !keys.includes(k));
    prevKeys.current = keys;
    if (removed >= 0 && removed < n) {
      gapAt.current = removed;
      shift.setValue(1);
    } else gapAt.current = null;
  }
  useEffect(() => {
    if (n === 0) return;
    if (gapAt.current !== null) {
      Animated.spring(shift, { toValue: 0, friction: 8, tension: 70, useNativeDriver: ND }).start(() => (gapAt.current = null));
    }
    const to = Math.min(Math.round(targetRef.current), n - 1);
    if (to !== targetRef.current || posNow.current > n - 1) {
      targetRef.current = to;
      Animated.spring(pos, { toValue: to, friction: 8, tension: 60, useNativeDriver: ND }).start();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n]);
  // cards after the gap are driven by (pos − shift) so they also scale/fade as they slide in
  const shifted = useMemo(() => Animated.subtract(pos, shift), [pos, shift]);

  // where the carousel is heading (the live index lags while the spring runs)
  const targetRef = useRef(0);
  const goTo = (i: number, velocity = 0) => {
    const to = Math.max(0, Math.min(n - 1, i));
    targetRef.current = to;
    if (to !== index) haptic(() => Haptics.selectionAsync());
    Animated.spring(pos, { toValue: to, velocity, friction: 8, tension: 60, useNativeDriver: ND }).start();
  };
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy),
        onPanResponderGrant: () => {
          pos.stopAnimation();
          dragStart.current = posNow.current;
          lastDrag.current = Date.now();
        },
        onPanResponderMove: (_, g) => {
          let v = dragStart.current - g.dx / step;
          if (v < 0) v = v / 3; // rubber band at the ends
          if (v > n - 1) v = n - 1 + (v - (n - 1)) / 3;
          pos.setValue(v);
        },
        onPanResponderRelease: (_, g) => {
          lastDrag.current = Date.now();
          const fling = -g.vx * 0.35;
          goTo(Math.round(dragStart.current - g.dx / step + fling), -g.vx / 2);
        },
        onPanResponderTerminate: () => goTo(Math.round(posNow.current)),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [n, step],
  );

  const take = (c: Choice) => {
    if (done || open.taken.includes(c.key)) return;
    haptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
    if (c.kind === 'friends' && full) setReplacing(c);
    else onPick(c);
  };

  if (replacing) {
    return (
      <View style={styles.replaceBox}>
        <Text style={styles.replaceTitle}>
          You already have {slots} friends. Who makes room for {FRIEND_MAP[replacing.key].title}?
        </Text>
        <View style={styles.replaceRow}>
          {installed.map((id, i) => (
            <Pressable key={id} onPress={() => { onPick(replacing, i); setReplacing(null); }} testID={`replace-${id}`}>
              <FriendAvatar id={id} size={46} />
            </Pressable>
          ))}
        </View>
        <Pressable onPress={() => setReplacing(null)}>
          <Text style={styles.skip}>Cancel</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.chooseWrap}>
      <View style={styles.header}>
        <Text style={styles.title}>{open.pack.name}</Text>
      </View>

      <View style={{ width, height: cardH + TAKE_H + 24 }} {...pan.panHandlers} testID="carousel">
        {choices.map((c, i) => {
          const input = [i - 1, i, i + 1];
          const drive = (gapAt.current !== null && i >= gapAt.current ? shifted : pos) as Animated.Value;
          const x = drive.interpolate({ inputRange: [i - 1, i + 1], outputRange: [step, -step] });
          const s = drive.interpolate({ inputRange: input, outputRange: [0.86, 1, 0.86], extrapolate: 'clamp' });
          const o = drive.interpolate({ inputRange: input, outputRange: [0.5, 1, 0.5], extrapolate: 'clamp' });
          const ry = drive.interpolate({ inputRange: input, outputRange: ['12deg', '0deg', '-12deg'], extrapolate: 'clamp' });
          const dealY = enter.interpolate({ inputRange: [0, 1], outputRange: [height * 0.35 + i * 40, 0] });
          const dealR = enter.interpolate({ inputRange: [0, 1], outputRange: [`${(i - index) * 12}deg`, '0deg'] });
          return (
            <Animated.View key={c.key} style={{ position: 'absolute', left: side, top: 12, width: cardW, height: cardH + TAKE_H, opacity: o, zIndex: i === index ? 2 : 1, transform: [{ perspective: 800 }, { translateX: x }, { translateY: dealY }, { rotate: dealR }, { rotateY: ry }, { scale: s }] }}>
              {/* tapping a card only brings it to the centre: picking is the Take button's job */}
              <Pressable style={{ height: cardH }} onPress={() => tapOk() && goTo(i)} testID={`card-${c.key}`}>
                <Card c={c} save={save} taken={false} dim={done} b={b} />
              </Pressable>
              <Pressable
                onPress={() => tapOk() && (i === Math.min(targetRef.current, n - 1) ? take(c) : goTo(i))}
                disabled={done}
                style={[styles.takeBtn, done && styles.takeBtnOff]}
                testID={`pick-${c.key}`}
              >
                <IconText style={styles.takeText}>{done ? '—' : 'Take'}</IconText>
              </Pressable>
            </Animated.View>
          );
        })}
      </View>

      <View style={styles.dots}>
        {choices.map((c, i) => (
          <Pressable key={c.key} onPress={() => goTo(i)} hitSlop={6}>
            <View style={[styles.dot, i === index && styles.dotOn]} />
          </Pressable>
        ))}
      </View>

      <PackFooter open={open} onDone={onDone} />
    </View>
  );
}

/** "Pick 2" → after a pick "1 left", then a clear Skip button. */
function PackFooter({ open, onDone }: { open: OpenPack; onDone: () => void }) {
  const done = open.picksLeft <= 0;
  return (
    <View style={styles.footer}>
      <View style={[styles.pickPill, done && { backgroundColor: '#3ddc84' }]} testID="pack-pick-count">
        <Text style={styles.pickText}>{done ? 'All picked' : open.taken.length ? `${open.picksLeft} left` : `Pick ${open.picksLeft}`}</Text>
      </View>
      <Pressable onPress={onDone} testID="pack-skip" style={styles.skipBtn}>
        <Text style={styles.skipText}>{done ? 'Done' : open.taken.length ? 'Skip the rest' : 'Skip'}</Text>
      </Pressable>
    </View>
  );
}

/** Friend Requests pack: a vertical list of friend suggestions, each with "Add friend". */
function FriendSuggestions({ open, save, installed, slots, onPick, onDone }: { open: OpenPack; save: SaveData; installed: string[]; slots: number; onPick: (c: Choice, replaceIndex?: number) => void; onDone: () => void }) {
  const [replacing, setReplacing] = useState<Choice | null>(null);
  const full = installed.length >= slots;
  const done = open.picksLeft <= 0;
  const people = open.choices.filter((c) => !open.taken.includes(c.key));
  const add = (c: Choice) => {
    if (done) return;
    haptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
    // a friend you already have levels up: no slot needed
    if (full && !installed.includes(c.key)) setReplacing(c);
    else onPick(c);
  };
  if (replacing) {
    return (
      <View style={styles.replaceBox}>
        <Text style={styles.replaceTitle}>
          You already have {slots} friends. Who makes room for {FRIEND_MAP[replacing.key].title}?
        </Text>
        <View style={styles.replaceRow}>
          {installed.map((id, i) => (
            <Pressable key={id} onPress={() => { onPick(replacing, i); setReplacing(null); }} testID={`replace-${id}`}>
              <FriendAvatar id={id} size={46} />
            </Pressable>
          ))}
        </View>
        <Pressable onPress={() => setReplacing(null)}>
          <Text style={styles.skipText}>Cancel</Text>
        </Pressable>
      </View>
    );
  }
  return (
    <View style={styles.chooseWrap} testID="friend-suggestions">
      <View style={styles.header}>
        <Text style={styles.title}>Friend suggestions</Text>
      </View>
      <View style={styles.suggestList}>
        {people.map((c) => (
          <FriendRow
            key={c.key}
            id={c.key}
            level={installed.includes(c.key) ? friendLevel(save, c.key) + 1 : 1}
            action={<FriendButton label={installed.includes(c.key) ? 'Level up' : 'Add'} onPress={() => add(c)} disabled={done} testID={`pick-${c.key}`} />}
          />
        ))}
      </View>
      <PackFooter open={open} onDone={onDone} />
    </View>
  );
}

function Card({ c, save, taken, dim, b }: { c: Choice; save: SaveData; taken: boolean; dim: boolean; b: ReturnType<typeof getBalance> }) {
  const r = RARITY[c.rarity ?? 'common'] ?? RARITY.common;
  const change = useMemo(() => (c.kind === 'friends' ? null : describeChange(save, c.kind, c.key)), [c, save]);
  return (
    <LinearGradient colors={r.edge} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.cardEdge}>
      <View style={[styles.card, dim && { opacity: 0.45 }]}>
        {/* name, then rarity (small) */}
        <View style={styles.cardHead}>
          {c.kind === 'friends' ? (
            <View style={{ alignItems: 'center', gap: 4 }}>
              <Text style={styles.friendName}>{FRIEND_MAP[c.key].title}</Text>
            </View>
          ) : <ChoiceTitle kind={c.kind} keyId={c.key} fallback={c.title} level={c.kind === 'category' ? categoryLevel(save, parseCategory(c.key).type, parseCategory(c.key).action) + 1 : undefined} />}
          <Text style={[styles.rarity, { color: r.text }]}>{r.label}</Text>
        </View>
        <View style={styles.cardArt}>
          {c.kind === 'friends' ? <FriendAvatar id={c.key} size={84} showName={false} /> : c.kind === 'items' ? <ItemTile itemKey={c.key} size={84} /> : (
            <View>
              {c.kind === 'phone' ? <UpgradeGlyph emoji={c.icon} size={72} /> : <Glyph emoji={c.icon} size={72} />}
              {/* anything with a rarity wears its badge top-left */}
              {c.rarity && c.rarity in RARITY_SCALE && (
                <View style={{ position: 'absolute', left: -4, top: -4 }}>
                  <RarityBadge rarity={c.rarity as RarityName} size={22} />
                </View>
              )}
            </View>
          )}
        </View>
        <View style={styles.cardText}>
          <ChoiceDetail kind={c.kind} keyId={c.key} fallback={c.description} stepPct={b.typeBias.stepPct} seeAmount={b.categoryPerk.seenPerLevel} likeAmount={b.categoryPerk.likePerLevel} change={change} />
        </View>
        <View style={{ height: 14 }} />
        {taken && (
          <View style={styles.stamp} pointerEvents="none">
            <IconText style={styles.stampText}>{c.kind === 'friends' ? '✓ SENT' : '✓ TAKEN'}</IconText>
          </View>
        )}
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  skipHint: { position: 'absolute', bottom: 48, alignSelf: 'center', color: 'rgba(255,255,255,0.5)', fontSize: 13 },
  backdrop: { flex: 1, backgroundColor: 'rgba(5,5,12,0.97)', justifyContent: 'center' },
  revealWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  revealHint: { position: 'absolute', bottom: '18%', color: '#fff', fontWeight: '900', fontSize: 18, letterSpacing: 0.5 },

  chooseWrap: { alignItems: 'center', gap: 6 },
  header: { alignItems: 'center', gap: 8, paddingHorizontal: 16 },
  title: { color: colors.text, fontWeight: '900', fontSize: 22, textAlign: 'center' },
  pickPill: { backgroundColor: '#ffd23f', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 4 },
  pickText: { color: '#1a1a1a', fontWeight: '900', fontSize: 13 },

  cardEdge: { flex: 1, borderRadius: 22, padding: 3 },
  card: { flex: 1, backgroundColor: colors.surface, borderRadius: 19, padding: 14, alignItems: 'center', overflow: 'hidden' },
  cardHead: { alignSelf: 'stretch', alignItems: 'center', gap: 2 },
  rarity: { fontSize: 10, fontWeight: '900', letterSpacing: 2 },
  cardArt: { flex: 1, minHeight: 90, alignItems: 'center', justifyContent: 'center' },
  cardIcon: { fontSize: 72 },
  friendName: { color: colors.text, fontWeight: '900', fontSize: 18, textAlign: 'center' },
  cardText: { alignSelf: 'stretch', gap: 4 },
  stamp: { position: 'absolute', top: '38%', borderWidth: 3, borderColor: '#3ddc84', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 4, transform: [{ rotate: '-12deg' }], backgroundColor: 'rgba(0,0,0,0.55)' },
  stampText: { color: '#3ddc84', fontWeight: '900', fontSize: 22, letterSpacing: 2 },

  // full-width button right under the card
  takeBtn: { height: TAKE_H - 10, marginTop: 10, alignSelf: 'stretch', backgroundColor: colors.accent, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  takeBtnOff: { backgroundColor: colors.surface2 },
  takeText: { color: '#fff', fontWeight: '900', fontSize: 15 },

  dots: { flexDirection: 'row', gap: 8, marginTop: 10 },
  footer: { alignItems: 'center', gap: 10, marginTop: 14, alignSelf: 'stretch', paddingHorizontal: 24 },
  skipBtn: { alignSelf: 'stretch', borderWidth: 2, borderColor: 'rgba(255,255,255,0.6)', borderRadius: 16, paddingVertical: 13, alignItems: 'center', backgroundColor: '#1d1c29' },
  skipText: { color: '#fff', fontWeight: '900', fontSize: 16 },
  suggestList: { alignSelf: 'stretch', paddingHorizontal: 16, gap: 10, marginTop: 8 },
  suggestRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderRadius: 16, padding: 12 },
  suggestName: { color: colors.text, fontWeight: '900', fontSize: 15 },
  suggestRarity: { fontSize: 9, fontWeight: '900', letterSpacing: 1.5 },
  addBtn: { backgroundColor: colors.accent, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10 },
  addText: { color: '#fff', fontWeight: '900', fontSize: 13 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.25)' },
  dotOn: { backgroundColor: '#fff', width: 20 },
  dotTaken: { backgroundColor: '#3ddc84' },

  skip: { color: colors.textDim, textAlign: 'center', paddingVertical: 12, textDecorationLine: 'underline' },
  doneBtn: { backgroundColor: colors.accent, borderRadius: 20, paddingHorizontal: 36, paddingVertical: 12, marginTop: 8 },
  doneText: { color: '#fff', fontWeight: '900', fontSize: 16 },

  replaceBox: { margin: 16, backgroundColor: colors.surface, borderRadius: 24, padding: 18, gap: 10 },
  replaceTitle: { color: colors.text, fontWeight: '800', textAlign: 'center' },
  replaceRow: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: 4 },
});
