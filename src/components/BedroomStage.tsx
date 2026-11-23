import { LinearGradient } from 'expo-linear-gradient';
import { ReactNode, useEffect, useRef } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { RichText } from './Chips';
import { Glyph, Icon } from './Icons';
import { BOSS_TIER_COLOR } from '../game/bosses';
import type { BossDef } from '../game/bosses';
import { sceneToScreen, TimeOfDay, Weather } from './BedroomScene';
import { LocationScene, PHONE_RESTS } from './scenes/LocationScene';
import { forever, NATIVE } from './scenes/forever';
import type { LocationId } from '../game/locations';
import { Eyelids } from './SleepEffects';
import type { EventResult } from '../state/nightStore';

export type StagePhase = 'intro' | 'playing' | 'outro-asleep' | 'outro-battery';

interface Props {
  width: number;
  height: number;
  phase: StagePhase;
  /** Called when the phone fills the screen */
  onIntroDone: () => void;
  /** Called when the outro animation has finished */
  onOutroDone: () => void;
  children: ReactNode;
  /** Weather outside the window tonight */
  weather?: Weather;
  /** 'morning': you wake up (eyes open) in a sunny room and grab the phone to go to the shop */
  time?: TimeOfDay;
  /** Boss night: the app splash becomes the boss reveal (same timing, skippable, holds a bit longer) */
  boss?: BossDef | null;
  /** Where the run happens (the scene around the phone). Default: the bed */
  location?: LocationId;
  /** Looking around mid-night: the phone drops to a bottom corner (the side you swiped to) and you see the place */
  peek?: 'left' | 'right' | null;
  /** A location event running (its animation plays in the scene) */
  event?: string | null;
  /** Tonight's location event once it's over (the scene shows the aftermath) */
  eventResult?: EventResult | null;
}

/** Extra time the boss reveal gets (it stays up after the phone fills the screen, so it can be read) */
const BOSS_HOLD = 2000;

const SKIN = '#e1a27c';
const SKIN_DARK = '#c7865f';
const SLEEVE = '#3c4a8f';

/**
 * The phone IS the game screen. In the intro it sits on the nightstand. A hand
 * reaches for it and brings it to your face, then it zooms until its screen
 * fills the real one. Outros play the same move in reverse.
 */
export function BedroomStage({ width: W, height: H, phase, onIntroDone, onOutroDone, children, weather, time = 'night', boss, location = 'bed', peek = null, event = null, eventResult = null }: Props) {
  const morning = time === 'morning';
  const startsInRoom = phase === 'intro';
  const zoom = useRef(new Animated.Value(startsInRoom ? 0 : 2)).current; // 0 nightstand · 1 in hand · 2 full screen
  const reach = useRef(new Animated.Value(startsInRoom ? 0 : 1)).current;
  const screenOn = useRef(new Animated.Value(startsInRoom ? 0 : 1)).current;
  const lock = useRef(new Animated.Value(startsInRoom ? 1 : 0)).current; // lock-screen overlay
  const eyes = useRef(new Animated.Value(1)).current; // 1 open → 0 closed
  const dead = useRef(new Animated.Value(0)).current;
  const deadIcon = useRef(new Animated.Value(0)).current; // the empty-battery screen
  const fadeIn = useRef(new Animated.Value(startsInRoom ? 1 : 0)).current;
  const loading = useRef(new Animated.Value(0)).current; // splash loading bar 0 → 1
  const running = useRef<Animated.CompositeAnimation | null>(null);
  const doneRef = useRef(false);

  const PHONE_REST = PHONE_RESTS[location];
  const rest = sceneToScreen(W, H, PHONE_REST.x, PHONE_REST.y);
  const s0 = (50 * rest.s) / W;
  const x1 = W * 0.5;
  const y1 = H * 0.6;

  const tx = zoom.interpolate({ inputRange: [0, 1, 2], outputRange: [rest.x - W / 2, x1 - W / 2, 0] });
  const ty = zoom.interpolate({ inputRange: [0, 1, 2], outputRange: [rest.y - H / 2, y1 - H / 2, 0] });
  const rot = zoom.interpolate({ inputRange: [0, 1, 2], outputRange: ['-24deg', '-5deg', '0deg'] });
  const scale = zoom.interpolate({ inputRange: [0, 1, 2], outputRange: [s0, 0.5, 1] });
  const handX = reach.interpolate({ inputRange: [0, 1], outputRange: [W * 1.4, 0] });
  const handY = reach.interpolate({ inputRange: [0, 1], outputRange: [H * 1.1, 0] });
  // Hand shows while reaching/holding, and slips out of view as the phone fills the screen.
  // Looking around: the phone (still in your hand) drops to the bottom corner on the side you swiped to.
  const look = useRef(new Animated.Value(0)).current; // 0 phone fills the screen · 1 lowered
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

  const handOpacity = Animated.add(
    Animated.multiply(
      reach.interpolate({ inputRange: [0, 0.1, 1], outputRange: [0, 1, 1] }),
      zoom.interpolate({ inputRange: [0, 1.3, 1.8, 2], outputRange: [1, 1, 0, 0] }),
    ),
    look,
  ).interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' });

  const finish = (cb: () => void) => {
    if (doneRef.current) return;
    doneRef.current = true;
    cb();
  };

  useEffect(() => {
    doneRef.current = false;
    running.current?.stop();
    let anim: Animated.CompositeAnimation | null = null;
    const ease = Easing.inOut(Easing.cubic);
    if (phase === 'intro') {
      zoom.setValue(0); reach.setValue(0); screenOn.setValue(0); lock.setValue(1); eyes.setValue(morning ? 0 : 1); dead.setValue(0); deadIcon.setValue(0); fadeIn.setValue(morning ? 0 : 1); loading.setValue(0);
      // Timeline: room fades in → hand grabs the phone (screen still off) → the app opens:
      // the splash + loading bar run while the phone comes to your face and merges with the
      // real screen, and the bar finishes MERGE_HOLD ms after the merge. Then the splash fades.
      const LIFT = 850; // phone to face
      const HOLD = 350; // pause in front of your face
      const MERGE = 700; // zoom until it fills the screen
      const MERGE_HOLD = 500; // keep the loading screen up a bit after the merge
      anim = Animated.sequence([
        morning
          ? // waking up: sleepy blinks, then the eyes open on a sunny room
            Animated.sequence([
              Animated.timing(eyes, { toValue: 0.4, duration: 450, easing: ease, useNativeDriver: false }),
              Animated.timing(eyes, { toValue: 0.1, duration: 250, easing: ease, useNativeDriver: false }),
              Animated.timing(eyes, { toValue: 1, duration: 600, easing: ease, useNativeDriver: false }),
            ])
          : Animated.timing(fadeIn, { toValue: 0, duration: 500, useNativeDriver: true }),
        Animated.timing(reach, { toValue: 1, duration: 650, easing: ease, useNativeDriver: true }),
        Animated.parallel([
          Animated.timing(screenOn, { toValue: 1, duration: 250, useNativeDriver: true }),
          // on boss nights the bar (and the reveal it drives) runs longer, so the flip lands as the phone fills the screen
          Animated.timing(loading, { toValue: 1, duration: LIFT + HOLD + MERGE + MERGE_HOLD + (boss ? BOSS_HOLD : 0), easing: boss ? Easing.linear : Easing.bezier(0.3, 0.1, 0.4, 1), useNativeDriver: false }),
          Animated.sequence([
            Animated.timing(zoom, { toValue: 1, duration: LIFT, easing: ease, useNativeDriver: true }),
            Animated.delay(HOLD),
            Animated.timing(zoom, { toValue: 2, duration: MERGE, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
          ]),
        ]),
        Animated.timing(lock, { toValue: 0, duration: 250, useNativeDriver: true }),
      ]);
      anim.start(({ finished }) => finished && finish(onIntroDone));
    } else if (phase === 'outro-asleep') {
      anim = Animated.sequence([
        Animated.timing(zoom, { toValue: 1, duration: 900, easing: ease, useNativeDriver: true }),
        // heavy blinks, then the eyes close for good
        Animated.timing(eyes, { toValue: 0.35, duration: 600, easing: ease, useNativeDriver: false }),
        Animated.timing(eyes, { toValue: 0.8, duration: 350, easing: ease, useNativeDriver: false }),
        Animated.timing(eyes, { toValue: 0.15, duration: 700, easing: ease, useNativeDriver: false }),
        Animated.timing(eyes, { toValue: 0.45, duration: 400, easing: ease, useNativeDriver: false }),
        Animated.timing(eyes, { toValue: 0, duration: 1000, easing: ease, useNativeDriver: false }),
        Animated.delay(300),
      ]);
      anim.start(({ finished }) => finished && finish(onOutroDone));
    } else if (phase === 'outro-battery') {
      anim = Animated.sequence([
        // the screen goes black and shows the empty battery for a moment, like a real dead phone
        Animated.parallel([
          Animated.timing(dead, { toValue: 1, duration: 350, useNativeDriver: true }),
          Animated.timing(deadIcon, { toValue: 1, duration: 350, useNativeDriver: true }),
        ]),
        Animated.delay(900),
        // the empty battery stays on the screen while the phone comes down and you fall asleep
        Animated.timing(zoom, { toValue: 1, duration: 900, easing: ease, useNativeDriver: true }),
        Animated.timing(screenOn, { toValue: 0, duration: 300, useNativeDriver: true }),
        // nothing left to look at: a couple of heavy blinks, then the eyes close for good
        Animated.timing(eyes, { toValue: 0.3, duration: 550, easing: ease, useNativeDriver: false }),
        Animated.timing(eyes, { toValue: 0.7, duration: 350, easing: ease, useNativeDriver: false }),
        Animated.timing(eyes, { toValue: 0, duration: 900, easing: ease, useNativeDriver: false }),
        Animated.delay(300),
      ]);
      anim.start(({ finished }) => finished && finish(onOutroDone));
    } else {
      zoom.setValue(2); reach.setValue(1); lock.setValue(0); fadeIn.setValue(0);
    }
    running.current = anim;
    return () => anim?.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const skip = () => {
    running.current?.stop();
    if (phase === 'intro') {
      zoom.setValue(2); reach.setValue(1); lock.setValue(0); screenOn.setValue(1); fadeIn.setValue(0); eyes.setValue(1);
      finish(onIntroDone);
    } else if (phase !== 'playing') {
      eyes.setValue(phase === 'outro-asleep' ? 0 : 1);
      finish(onOutroDone);
    }
  };

  const bezel = W * 0.045;
  const radius = W * 0.11;

  return (
    <View style={{ width: W, height: H, backgroundColor: '#000', overflow: 'hidden' }}>
      {/* animated only while the place is visible (not while you're scrolling) */}
      <LocationScene location={location} width={W} height={H} weather={weather ?? 'clear'} time={time} animate={phase !== 'playing' || !!peek} event={event} eventResult={eventResult} />

      {/* The phone (and the hand holding it); lowered to a corner while looking around */}
      <Animated.View style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, transform: [{ translateX: lookX }, { translateY: lookY }, { rotate: lookRot }, { scale: lookScale }] }}>
      <Animated.View
        style={[
          { position: 'absolute', left: 0, top: 0, width: W, height: H },
          { transform: [{ translateX: tx }, { translateY: ty }, { rotate: rot }, { scale }] },
        ]}
      >
        {/* Sleeve + palm behind the phone */}
        <Animated.View
          pointerEvents="none"
          style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, opacity: handOpacity, transform: [{ translateX: handX }, { translateY: handY }] }}
        >
          <View style={[styles.abs, { left: W * 0.18, top: H * 1.05, width: W * 0.7, height: H * 0.9, backgroundColor: SLEEVE, borderRadius: W * 0.2 }]} />
          <View style={[styles.abs, { left: W * 0.1, top: H * 0.78, width: W * 0.86, height: H * 0.45, backgroundColor: SKIN, borderRadius: W * 0.32 }]} />
        </Animated.View>

        {/* Device body */}
        <View style={[styles.abs, { left: -bezel, top: -bezel, width: W + bezel * 2, height: H + bezel * 2, borderRadius: radius + bezel, backgroundColor: '#0d0d12', borderWidth: 2, borderColor: '#2b2b38' }]} />

        {/* Screen = the actual game */}
        <View style={{ width: W, height: H, borderRadius: phase === 'playing' && !peek ? 0 : radius * 0.75, overflow: 'hidden', backgroundColor: '#000' }}>
          <View style={StyleSheet.absoluteFill} pointerEvents={peek ? 'none' : 'auto'}>
            {children}
          </View>
          {/* Lock screen shown while the phone is being picked up */}
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: lock }]}>
            <LinearGradient colors={['#1a1030', '#0b0b12']} style={StyleSheet.absoluteFill} />
            {/* App launch splash: logo + loading bar — or, on boss nights, the boss reveal */}
            <Animated.View style={[StyleSheet.absoluteFill, styles.splash, { opacity: screenOn }]}>
              {boss ? (
                <BossReveal boss={boss} width={W} progress={loading} />
              ) : (
                <>
                  <Image source={require('../../assets/icon.png')} style={[styles.logo, { width: W * 0.34, height: W * 0.34, borderRadius: W * 0.08 }]} />
                  <Text style={styles.splashTitle}>Doom Scroll</Text>
                  <View style={[styles.barTrack, { width: W * 0.5 }]}>
                    <Animated.View style={[styles.barFill, { width: loading.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
                  </View>
                </>
              )}
            </Animated.View>
          </Animated.View>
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
          {/* Dead battery */}
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#000', opacity: dead }]} />
          {/* empty battery, like a real phone that just died */}
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.deadWrap, { opacity: deadIcon }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View style={[styles.deadBody, { width: W * 0.34, height: W * 0.17, borderRadius: W * 0.035 }]}>
                <View style={[styles.deadFill, { width: W * 0.025, borderRadius: W * 0.015 }]} />
              </View>
              <View style={[styles.deadTip, { width: W * 0.025, height: W * 0.06 }]} />
            </View>
          </Animated.View>
        </View>

        {/* Fingers wrap the left edge, thumb on the right */}
        <Animated.View
          pointerEvents="none"
          style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, opacity: handOpacity, transform: [{ translateX: handX }, { translateY: handY }] }}
        >
          {[0.62, 0.71, 0.8].map((y) => (
            <View key={y} style={[styles.abs, styles.finger, { left: -W * 0.1, top: H * y, width: W * 0.17, height: H * 0.075, borderRadius: W * 0.06 }]} />
          ))}
          <View style={[styles.abs, styles.finger, { left: W * 0.88, top: H * 0.66, width: W * 0.17, height: H * 0.3, borderRadius: W * 0.09, transform: [{ rotate: '-14deg' }] }]} />
        </Animated.View>
      </Animated.View>
      </Animated.View>

      {/* Eye-shaped eyelids */}
      <Eyelids width={W} height={H} openness={eyes} />

      {/* Room fade */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#000', opacity: fadeIn }]} />

      {/* only the intro can be skipped: falling asleep / the phone dying always plays out */}
      {phase !== 'playing' && phase !== 'intro' && <View style={StyleSheet.absoluteFill} testID="outro-block" />}
      {phase === 'intro' && (
        <Pressable style={StyleSheet.absoluteFill} onPress={skip} testID="stage-skip">
          {phase === 'intro' && <Text style={styles.skip}>tap to skip</Text>}
        </Pressable>
      )}
    </View>
  );
}

/**
 * Boss nights' loading screen, driven by the loading progress (0 → 1) so it plays while the phone
 * comes to your face: the boss icon pops in, then its name, then its rule. The bar fills in the
 * boss colour (orange Saturday, red Sunday). Not a secret (the week screen shows it), just a heads-up.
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
      <Animated.Text style={[styles.bossKicker, { color }, rise(0.02)]}>{boss.tier === 'major' ? 'Sunday boss' : 'Saturday boss'}</Animated.Text>
      <View style={{ width: size * 1.5, height: size * 1.5, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: size, backgroundColor: color, opacity: glow, transform: [{ scale: 0.85 }] }]} />
        <Animated.View style={[styles.bossCard, { width: size, height: size, borderRadius: size * 0.24, borderColor: color, opacity: iconOp, transform: [{ scale: iconIn }] }]}>
          <Glyph emoji={boss.icon} size={size * 0.5} mono />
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
  continueText: { color: '#fff', fontWeight: '900', textAlign: 'center' },
  bossKicker: { fontSize: 14, fontWeight: '900', letterSpacing: 2, textTransform: 'uppercase' },
  bossCard: { backgroundColor: '#14101f', borderWidth: 3, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  bossName: { color: '#fff', fontSize: 28, fontWeight: '900', textAlign: 'center', letterSpacing: -0.5 },
  abs: { position: 'absolute' },
  deadWrap: { alignItems: 'center', justifyContent: 'center' },
  deadBody: { borderWidth: 4, borderColor: '#5c5c66', padding: 5, justifyContent: 'center' },
  deadFill: { height: '100%', backgroundColor: '#ff3b30' },
  deadTip: { backgroundColor: '#5c5c66', borderTopRightRadius: 4, borderBottomRightRadius: 4, marginLeft: 3 },
  finger: { backgroundColor: SKIN, borderWidth: 2, borderColor: SKIN_DARK },
  splash: { alignItems: 'center', justifyContent: 'center', gap: 18 },
  logo: { },
  splashTitle: { color: '#fff', fontSize: 30, fontWeight: '900', letterSpacing: -0.5 },
  barTrack: { height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.18)', overflow: 'hidden', marginTop: 6 },
  barFill: { height: '100%', borderRadius: 3, backgroundColor: '#fff' },
  skip: { position: 'absolute', bottom: 40, alignSelf: 'center', color: 'rgba(255,255,255,0.5)', fontSize: 13 },
});
