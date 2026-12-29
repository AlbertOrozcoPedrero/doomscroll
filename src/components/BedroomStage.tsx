import { FONT } from './AnimeText';
import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, ImageSourcePropType, Platform, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RichText } from './Chips';
import { Icon } from './Icons';
import { BossPic } from './BossPic';
import { BOSS_TIER_COLOR } from '../game/bosses';
import type { BossDef } from '../game/bosses';
import { sceneToScreen, TimeOfDay, Weather } from './BedroomScene';
import { LocationScene, PHONE_RESTS } from './scenes/LocationScene';
import { roomPhoneRest } from './scenes/RoomScene';
import { forever, NATIVE } from './scenes/forever';
import type { LocationId } from '../game/locations';
import { StickerButton } from './Sticker';
import { preloadPics } from './Pic';
import { stagePics } from './preloads';
import { Eyelids } from './SleepEffects';
import { ASLEEP_EYES, ASLEEP_MS, ASLEEP_PACE, AsleepPanels, asleepPhone, Bonk } from './AsleepPanels';
import { Hand, HoldingHand, PHONE_AT, pickupPhone, PICKUP_MS, PickupPanels } from './PickupPanels';
import type { EventResult } from '../state/nightStore';

export type StagePhase = 'intro' | 'playing' | 'outro-asleep';

interface Props {
  width: number;
  height: number;
  phase: StagePhase;
  /** Called when the phone fills the screen */
  onIntroDone: () => void;
  /** Called when the outro animation has finished */
  onOutroDone: () => void;
  children: ReactNode;
  /** Whose hand holds the phone */
  who?: Hand;
  /** The picture of the post on screen: it's on the phone in the falling asleep panels */
  feed?: ImageSourcePropType;
  /** Weather outside the window tonight */
  weather?: Weather;
  /** 'morning': you wake up (eyes open) in a sunny room and grab the phone to go to the shop */
  time?: TimeOfDay;
  /** Boss night: the phone comes up on the boss reveal, which holds a bit longer (skippable) */
  boss?: BossDef | null;
  /** Where the run happens (the scene around the phone). Default: the bed */
  location?: LocationId;
  /** Whose bedroom it is (RoomScene.tsx roomOf) */
  room?: string | null;
  /** Looking around mid-night: the phone drops to a bottom corner (the side you swiped to) and you see the place */
  peek?: 'left' | 'right' | null;
  /** A location event running (its animation plays in the scene) */
  event?: string | null;
  /** Tonight's location event once it's over (the scene shows the aftermath) */
  eventResult?: EventResult | null;
}

/** (web: a hidden overflow can still be scrolled by the browser, to a button say; the phone starts out below the screen) */
const CLIP = Platform.OS === 'web' ? ('clip' as 'hidden') : 'hidden';

/** Extra time the boss reveal gets (it stays up after the phone fills the screen, so it can be read) */
const BOSS_HOLD = 2500;
/** The pick-up waits in the dark until its pictures are there, this long at most (tests: it doesn't) */
const WAIT_MS = process.env.NODE_ENV === 'test' ? 0 : 3000;

/**
 * The phone IS the game screen. In the intro it lies on the nightstand: a hand picks it up in manga panels
 * (PickupPanels) and it comes at you until it fills the real screen. Falling asleep, it
 * sinks back into panels and drops on your face (AsleepPanels).
 */
export function BedroomStage({ width: W, height: H, phase, onIntroDone, onOutroDone, children, who = 'girl', feed, weather, time = 'night', boss, location = 'bed', room = null, peek = null, event = null, eventResult = null }: Props) {
  const morning = time === 'morning';
  const startsInRoom = phase === 'intro';
  // The panels' clocks, ms. The phone always follows both, and in between them they stand where it fills the screen (pick-up over,
  // falling asleep not begun). Never take its animated style away instead: a phone keeps the last values it drew (skipped: invisible).
  const pickup = useRef(new Animated.Value(startsInRoom ? 0 : PICKUP_MS)).current;
  const sleep = useRef(new Animated.Value(0)).current;
  const lock = useRef(new Animated.Value(startsInRoom ? 1 : 0)).current; // the boss reveal, over the game
  const eyes = useRef(new Animated.Value(1)).current; // 1 open → 0 closed
  const fadeIn = useRef(new Animated.Value(startsInRoom ? 1 : 0)).current;
  const loading = useRef(new Animated.Value(0)).current; // the boss reveal's bar 0 → 1
  const running = useRef<Animated.CompositeAnimation | null>(null);
  const doneRef = useRef(false);
  const [over, setOver] = useState(false); // it has played (or was skipped)
  const insets = useSafeAreaInsets();

  const PHONE_REST = PHONE_RESTS[location];
  const inScene = sceneToScreen(W, H, PHONE_REST.x, PHONE_REST.y);
  // (in a room's picture it lies flat on the bedside table, seen from the pillow: smaller, and squashed until it's picked up)
  const onTable = location === 'bed' && !!room;
  const rest = onTable ? { ...inScene, ...roomPhoneRest(room, W, H) } : inScene;
  const restW = (onTable ? 40 : 50) * rest.s;

  const look = useRef(new Animated.Value(0)).current; // 0 phone fills the screen · 1 lowered
  const coming = useMemo(() => pickupPhone(pickup, W, H), [pickup, W, H]);
  const held = useMemo(() => Animated.add(coming.hand, look), [coming, look]); // the hand: picking it up, or looking around
  const leaving = useMemo(() => asleepPhone(sleep, W, H), [sleep, W, H]);
  // Looking around: the phone (still in your hand) drops to the bottom corner on the side you swiped to.
  const lookSide = useRef(1); // -1 left · 1 right
  if (peek) lookSide.current = peek === 'left' ? -1 : 1;
  useEffect(() => {
    Animated.timing(look, { toValue: peek ? 1 : 0, duration: peek ? 420 : 340, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }).start();
  }, [peek, look]);
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!peek) return;
    pulse.setValue(0);
    const l = forever(Animated.sequence([Animated.timing(pulse, { toValue: 1, duration: 650, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE }), Animated.timing(pulse, { toValue: 0, duration: 650, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE })]));
    l.start();
    return () => l.stop();
  }, [peek, pulse]);
  const LOOK_SCALE = 0.42;
  const lookX = look.interpolate({ inputRange: [0, 1], outputRange: [0, lookSide.current * W * 0.3] });
  const lookY = look.interpolate({ inputRange: [0, 1], outputRange: [0, H * 0.37] });
  const lookScale = look.interpolate({ inputRange: [0, 1], outputRange: [1, LOOK_SCALE] });
  const lookRot = look.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${lookSide.current * 9}deg`] });

  const finish = (cb: () => void) => {
    if (doneRef.current) return;
    doneRef.current = true;
    setOver(true);
    cb();
  };

  useEffect(() => {
    doneRef.current = false;
    setOver(false);
    running.current?.stop();
    let anim: Animated.CompositeAnimation | null = null;
    let waiting: ReturnType<typeof setTimeout> | undefined;
    let gone = false;
    const ease = Easing.inOut(Easing.cubic);
    if (phase === 'intro') {
      pickup.setValue(0); sleep.setValue(0); lock.setValue(1); eyes.setValue(morning ? 0 : 1); fadeIn.setValue(morning ? 0 : 1); loading.setValue(0);
      // Timeline: the room fades in (or you wake up) → the panels, with the phone coming out of the last one until it's the screen
      anim = Animated.sequence([
        morning
          ? // waking up: sleepy blinks, then the eyes open on a sunny room
            Animated.sequence([
              Animated.timing(eyes, { toValue: 0.4, duration: 450, easing: ease, useNativeDriver: false }),
              Animated.timing(eyes, { toValue: 0.1, duration: 250, easing: ease, useNativeDriver: false }),
              Animated.timing(eyes, { toValue: 1, duration: 600, easing: ease, useNativeDriver: false }),
            ])
          : Animated.timing(fadeIn, { toValue: 0, duration: 500, useNativeDriver: true }),
        Animated.parallel([
          Animated.timing(pickup, { toValue: PICKUP_MS, duration: PICKUP_MS, easing: Easing.linear, useNativeDriver: true }),
          ...(boss
            ? [Animated.sequence([
                Animated.delay(PHONE_AT),
                Animated.timing(loading, { toValue: 1, duration: PICKUP_MS - PHONE_AT + BOSS_HOLD, easing: Easing.linear, useNativeDriver: false }),
              ])]
            : []),
        ]),
        ...(boss ? [Animated.timing(lock, { toValue: 0, duration: 250, useNativeDriver: true })] : []),
      ]);
      const go = () => {
        clearTimeout(waiting);
        // (skipped or left while it waited, or started already)
        if (gone || doneRef.current || running.current !== anim) return;
        gone = true;
        anim!.start(({ finished }) => finished && finish(onIntroDone));
      };
      running.current = anim;
      if (!WAIT_MS) go();
      else {
        waiting = setTimeout(go, WAIT_MS);
        void preloadPics(stagePics({ room: location === 'bed' ? room : null, who, time, boss: boss?.id })).then(go);
      }
    } else if (phase === 'outro-asleep') {
      pickup.setValue(PICKUP_MS); sleep.setValue(0);
      anim = Animated.parallel([
        Animated.timing(sleep, { toValue: ASLEEP_MS, duration: ASLEEP_MS * ASLEEP_PACE, easing: Easing.linear, useNativeDriver: true }),
        Animated.sequence(ASLEEP_EYES.map(([at, open], i) => Animated.timing(eyes, { toValue: open, duration: (at - (ASLEEP_EYES[i - 1]?.[0] ?? 0)) * ASLEEP_PACE, easing: ease, useNativeDriver: false }))),
      ]);
      anim.start(({ finished }) => finished && finish(onOutroDone));
    } else {
      pickup.setValue(PICKUP_MS); sleep.setValue(0); lock.setValue(0); fadeIn.setValue(0);
    }
    running.current = anim;
    return () => {
      gone = true;
      clearTimeout(waiting);
      anim?.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const skip = () => {
    running.current?.stop();
    if (phase === 'intro') {
      pickup.setValue(PICKUP_MS); lock.setValue(0); fadeIn.setValue(0); eyes.setValue(1);
      finish(onIntroDone);
    } else if (phase !== 'playing') {
      eyes.setValue(0);
      finish(onOutroDone);
    }
  };

  const bezel = W * 0.045;
  const radius = W * 0.11;
  const intro = phase === 'intro';
  const asleep = phase === 'outro-asleep';
  const still = () => <LocationScene location={location} room={room} width={W} height={H} weather={weather ?? 'clear'} time={time} />;

  return (
    <View style={{ width: W, height: H, backgroundColor: '#000', overflow: CLIP }}>
      {/* animated only while the place is visible (not while you're scrolling) */}
      {intro ? (
        <PickupPanels t={pickup} W={W} H={H} who={who} rest={{ x: rest.x, y: rest.y, w: restW, flat: onTable }} scene={still} />
      ) : asleep ? (
        <AsleepPanels t={sleep} W={W} H={H} who={who} feed={feed} scene={still} />
      ) : (
        <LocationScene location={location} room={room} width={W} height={H} weather={weather ?? 'clear'} time={time} animate={!!peek} event={event} eventResult={eventResult} />
      )}

      {/* The phone (and the hand holding it); lowered to a corner while looking around */}
      <Animated.View style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, transform: [{ translateX: lookX }, { translateY: lookY }, { rotate: lookRot }, { scale: lookScale }] }}>
      <Animated.View style={[styles.abs, { left: 0, top: 0, width: W, height: H, opacity: leaving.shown, transform: leaving.transform }]}>
      <Animated.View style={[styles.abs, { left: 0, top: 0, width: W, height: H, opacity: coming.shown, transform: coming.transform }]}>
        {/* Device body */}
        <View style={[styles.abs, { left: -bezel, top: -bezel, width: W + bezel * 2, height: H + bezel * 2, borderRadius: radius + bezel, backgroundColor: '#0d0d12', borderWidth: 2, borderColor: '#2b2b38' }]} />

        {/* Screen = the actual game */}
        <View style={{ width: W, height: H, borderRadius: phase === 'playing' && !peek ? 0 : radius * 0.75, overflow: 'hidden', backgroundColor: '#000' }}>
          <View style={StyleSheet.absoluteFill} pointerEvents={peek ? 'none' : 'auto'}>
            {children}
          </View>
          {boss && (
            <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.splash, { opacity: lock }]}>
              <BossReveal boss={boss} width={W} progress={loading} />
            </Animated.View>
          )}
          {/* Looking around: the phone's screen says how to get back */}
          {peek && (
            <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.continue, { opacity: look }]} testID="look-continue">
              <Animated.View style={{ transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) }] }}>
                <View style={[styles.continueRing, { width: W * 0.42, height: W * 0.42, borderRadius: W * 0.21 }]}>
                  <Icon name="tap" size={W * 0.24} color="#fff" strokeWidth={1.6} shadow={false} />
                </View>
              </Animated.View>
              <Text style={[styles.continueText, { fontSize: W * 0.1 }]}>Tap to continue</Text>
            </Animated.View>
          )}
        </View>

        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: held }]}>
          <HoldingHand who={who} W={W} H={H} />
        </Animated.View>
      </Animated.View>
      </Animated.View>
      </Animated.View>

      {/* Eye-shaped eyelids */}
      <Eyelids width={W} height={H} openness={eyes} />

      {asleep && <Bonk t={sleep} W={W} H={H} />}

      {/* Room fade */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#000', opacity: fadeIn }]} testID="stage-dark" />

      {asleep && <View style={StyleSheet.absoluteFill} testID="outro-block" />}
      {/* (the same Skip as while a hand scores: HandScoreLayer) */}
      {(intro || (asleep && !over)) && (
        <StickerButton kind="light" size="s" label="Skip" onPress={skip} style={{ position: 'absolute', bottom: insets.bottom + 10, alignSelf: 'center', minWidth: 110 }} testID="stage-skip" />
      )}
    </View>
  );
}

/**
 * Boss nights' reveal, driven by the loading progress (0 → 1) so it plays while the phone
 * comes to your face: the boss icon pops in, then its name, then its rule. The bar fills in the
 * boss colour (orange minor, red major). Only when a run is picked up in the room on a boss night (practice): in a run the shop says it.
 */
function BossReveal({ boss, width: W, progress }: { boss: BossDef; width: number; progress: Animated.Value }) {
  const color = BOSS_TIER_COLOR[boss.tier];
  const size = W * 0.36;
  const iconIn = progress.interpolate({ inputRange: [0, 0.2, 0.32, 0.4, 1], outputRange: [0.6, 0.6, 1.12, 1, 1] });
  const iconOp = progress.interpolate({ inputRange: [0, 0.2, 0.3, 1], outputRange: [0, 0, 1, 1] });
  const glow = progress.interpolate({ inputRange: [0, 0.25, 0.4, 1], outputRange: [0, 0, 0.32, 0.2] });
  const rise = (from: number) => ({
    opacity: progress.interpolate({ inputRange: [0, from, from + 0.1, 1], outputRange: [0, 0, 1, 1] }),
    transform: [{ translateY: progress.interpolate({ inputRange: [0, from, from + 0.1, 1], outputRange: [14, 14, 0, 0] }) }],
  });
  return (
    <View style={{ alignItems: 'center', gap: 14, paddingHorizontal: 28 }} testID="boss-reveal">
      <Animated.Text style={[styles.bossKicker, { color }, rise(0.02)]}>Boss</Animated.Text>
      <View style={{ width: size * 1.5, height: size * 1.5, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: size, backgroundColor: color, opacity: glow, transform: [{ scale: 0.85 }] }]} />
        <Animated.View style={[styles.bossCard, { width: size, height: size, borderRadius: size * 0.24, borderColor: color, opacity: iconOp, transform: [{ scale: iconIn }] }]}>
          <BossPic id={boss.id} size={size - 6} radius={0} />
        </Animated.View>
      </View>
      <Animated.Text style={[styles.bossName, rise(0.45)]}>{boss.name}</Animated.Text>
      <Animated.View style={rise(0.6)}>
        <RichText text={boss.description} size={15} />
      </Animated.View>
      <View style={[styles.barTrack, { width: W * 0.5 }]}>
        <Animated.View style={[styles.barFill, { backgroundColor: color, width: progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  continue: { backgroundColor: 'rgba(10,8,22,0.78)', alignItems: 'center', justifyContent: 'center', gap: 18 },
  continueRing: { borderWidth: 4, borderColor: 'rgba(255,255,255,0.7)', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,61,127,0.35)' },
  continueText: { color: '#fff', fontFamily: FONT.black, textAlign: 'center' },
  bossKicker: { fontSize: 14, fontFamily: FONT.black, letterSpacing: 2, textTransform: 'uppercase' },
  bossCard: { backgroundColor: '#14101f', borderWidth: 3, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  bossName: { color: '#fff', fontSize: 28, fontFamily: FONT.black, textAlign: 'center', letterSpacing: -0.5 },
  abs: { position: 'absolute' },
  splash: { backgroundColor: '#130c22', alignItems: 'center', justifyContent: 'center', gap: 18 },
  barTrack: { height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.18)', overflow: 'hidden', marginTop: 6 },
  barFill: { height: '100%', borderRadius: 3, backgroundColor: '#fff' },
});
