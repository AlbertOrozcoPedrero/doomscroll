import { LinearGradient } from 'expo-linear-gradient';
import { ReactNode, useEffect, useRef } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { BedroomScene, PHONE_REST, sceneToScreen, Weather, WeatherLayer } from './BedroomScene';
import { Eyelids } from './SleepEffects';
import Svg, { Ellipse, G, LinearGradient as SvgGradient, Path, Rect, Stop, Defs } from 'react-native-svg';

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
}

const SKIN = '#e1a27c';
const SKIN_DARK = '#c7865f';
const SLEEVE = '#3c4a8f';

/**
 * The phone IS the game screen. In the intro it sits on the nightstand. A hand
 * reaches for it and brings it to your face, then it zooms until its screen
 * fills the real one. Outros play the same move in reverse.
 */
export function BedroomStage({ width: W, height: H, phase, onIntroDone, onOutroDone, children, weather }: Props) {
  const startsInRoom = phase === 'intro';
  const zoom = useRef(new Animated.Value(startsInRoom ? 0 : 2)).current; // 0 nightstand · 1 in hand · 2 full screen
  const reach = useRef(new Animated.Value(startsInRoom ? 0 : 1)).current;
  const screenOn = useRef(new Animated.Value(startsInRoom ? 0 : 1)).current;
  const lock = useRef(new Animated.Value(startsInRoom ? 1 : 0)).current; // lock-screen overlay
  const eyes = useRef(new Animated.Value(1)).current; // 1 open → 0 closed
  const dead = useRef(new Animated.Value(0)).current;
  const fadeIn = useRef(new Animated.Value(startsInRoom ? 1 : 0)).current;
  const loading = useRef(new Animated.Value(0)).current; // splash loading bar 0 → 1
  const running = useRef<Animated.CompositeAnimation | null>(null);
  const doneRef = useRef(false);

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
  const handOpacity = Animated.multiply(
    reach.interpolate({ inputRange: [0, 0.1, 1], outputRange: [0, 1, 1] }),
    zoom.interpolate({ inputRange: [0, 1.3, 1.8, 2], outputRange: [1, 1, 0, 0] }),
  );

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
      zoom.setValue(0); reach.setValue(0); screenOn.setValue(0); lock.setValue(1); eyes.setValue(1); dead.setValue(0); fadeIn.setValue(1); loading.setValue(0);
      // Timeline: room fades in → hand grabs the phone (screen still off) → the app opens:
      // the splash + loading bar run while the phone comes to your face and merges with the
      // real screen, and the bar finishes MERGE_HOLD ms after the merge. Then the splash fades.
      const LIFT = 850; // phone to face
      const HOLD = 350; // pause in front of your face
      const MERGE = 700; // zoom until it fills the screen
      const MERGE_HOLD = 500; // keep the loading screen up a bit after the merge
      anim = Animated.sequence([
        Animated.timing(fadeIn, { toValue: 0, duration: 500, useNativeDriver: true }),
        Animated.timing(reach, { toValue: 1, duration: 650, easing: ease, useNativeDriver: true }),
        Animated.parallel([
          Animated.timing(screenOn, { toValue: 1, duration: 250, useNativeDriver: true }),
          Animated.timing(loading, { toValue: 1, duration: LIFT + HOLD + MERGE + MERGE_HOLD, easing: Easing.bezier(0.3, 0.1, 0.4, 1), useNativeDriver: false }),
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
        Animated.timing(dead, { toValue: 1, duration: 350, useNativeDriver: true }),
        Animated.delay(250),
        Animated.timing(zoom, { toValue: 1, duration: 900, easing: ease, useNativeDriver: true }),
        Animated.parallel([
          Animated.timing(screenOn, { toValue: 0, duration: 300, useNativeDriver: true }),
          Animated.timing(fadeIn, { toValue: 0.75, duration: 1400, useNativeDriver: true }),
        ]),
        Animated.delay(400),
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
      zoom.setValue(2); reach.setValue(1); lock.setValue(0); screenOn.setValue(1); fadeIn.setValue(0);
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
      <BedroomScene width={W} height={H} weather={weather} />
      {/* animated only while the room is visible (not while you're scrolling) */}
      <WeatherLayer width={W} height={H} weather={weather ?? 'clear'} animate={phase !== 'playing'} />

      {/* The phone (and the hand holding it) */}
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
          <HandBack W={W} H={H} />
        </Animated.View>

        {/* Device body */}
        <View style={[styles.abs, { left: -bezel, top: -bezel, width: W + bezel * 2, height: H + bezel * 2, borderRadius: radius + bezel, backgroundColor: '#0d0d12', borderWidth: 2, borderColor: '#2b2b38' }]} />

        {/* Screen = the actual game */}
        <View style={{ width: W, height: H, borderRadius: phase === 'playing' ? 0 : radius * 0.75, overflow: 'hidden', backgroundColor: '#000' }}>
          {children}
          {/* Lock screen shown while the phone is being picked up */}
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: lock }]}>
            <LinearGradient colors={['#1a1030', '#0b0b12']} style={StyleSheet.absoluteFill} />
            {/* App launch splash: logo + loading bar */}
            <Animated.View style={[StyleSheet.absoluteFill, styles.splash, { opacity: screenOn }]}>
              <Image source={require('../../assets/icon.png')} style={[styles.logo, { width: W * 0.34, height: W * 0.34, borderRadius: W * 0.08 }]} />
              <Text style={styles.splashTitle}>Doom Scroll</Text>
              <View style={[styles.barTrack, { width: W * 0.5 }]}>
                <Animated.View style={[styles.barFill, { width: loading.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
              </View>
            </Animated.View>
          </Animated.View>
          {/* Dead battery */}
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#000', opacity: dead }]} />
        </View>

        {/* Fingers wrap the left edge, thumb on the right */}
        <Animated.View
          pointerEvents="none"
          style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, opacity: handOpacity, transform: [{ translateX: handX }, { translateY: handY }] }}
        >
          <HandFront W={W} H={H} />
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

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  finger: { backgroundColor: SKIN, borderWidth: 2, borderColor: SKIN_DARK },
  splash: { alignItems: 'center', justifyContent: 'center', gap: 18 },
  logo: { },
  splashTitle: { color: '#fff', fontSize: 30, fontWeight: '900', letterSpacing: -0.5 },
  barTrack: { height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.18)', overflow: 'hidden', marginTop: 6 },
  barFill: { height: '100%', borderRadius: 3, backgroundColor: '#fff' },
  skip: { position: 'absolute', bottom: 40, alignSelf: 'center', color: 'rgba(255,255,255,0.5)', fontSize: 13 },
});

/** Area the hand drawings cover, in phone pixels (they spill past the phone's edges). */
const handBox = (W: number, H: number) => ({ x: -0.3 * W, y: 0.35 * H, w: 1.6 * W, h: 1.2 * H });

/** Palm and sleeve behind the phone (right hand). */
function HandBack({ W, H }: { W: number; H: number }) {
  const b = handBox(W, H);
  return (
    <Svg width={b.w} height={b.h} viewBox={`${b.x} ${b.y} ${b.w} ${b.h}`} style={{ position: 'absolute', left: b.x, top: b.y }}>
      <Defs>
        <SvgGradient id="palm" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#eab08a" />
          <Stop offset="1" stopColor="#c98a63" />
        </SvgGradient>
      </Defs>
      {/* sleeve + cuff */}
      <Path d={`M${0.2 * W} ${1.08 * H} L${0.92 * W} ${1.08 * H} L${1.02 * W} ${1.55 * H} L${0.08 * W} ${1.55 * H} Z`} fill={SLEEVE} />
      <Rect x={0.18 * W} y={1.06 * H} width={0.76 * W} height={0.05 * H} rx={0.02 * W} fill="#33407e" />
      {/* palm cupping the back of the phone */}
      <Path
        d={`M${-0.06 * W} ${0.6 * H} Q${-0.1 * W} ${0.5 * H} ${0.04 * W} ${0.5 * H} L${0.9 * W} ${0.62 * H} Q${1.12 * W} ${0.7 * H} ${1.06 * W} ${0.95 * H} Q${0.98 * W} ${1.1 * H} ${0.6 * W} ${1.12 * H} Q${0.2 * W} ${1.13 * H} ${0.06 * W} ${1.0 * H} Z`}
        fill="url(#palm)"
      />
    </Svg>
  );
}

/** Fingertips curling round the left edge and the thumb resting over the screen (right hand). */
function HandFront({ W, H }: { W: number; H: number }) {
  const b = handBox(W, H);
  // Thumb: from its base at the bottom-right of the palm, reaching up and in over the screen.
  const base = { x: 1.03 * W, y: 1.0 * H };
  const tip = { x: 0.76 * W, y: 0.72 * H };
  const len = Math.hypot(base.x - tip.x, base.y - tip.y);
  const ang = (Math.atan2(base.x - tip.x, base.y - tip.y) * 180) / Math.PI;
  const tw = 0.17 * W; // thumb width
  const fingers = [
    { y: 0.5, h: 0.064, out: 0.07 },
    { y: 0.585, h: 0.068, out: 0.085 },
    { y: 0.675, h: 0.066, out: 0.08 },
    { y: 0.76, h: 0.056, out: 0.06 },
  ];
  return (
    <Svg width={b.w} height={b.h} viewBox={`${b.x} ${b.y} ${b.w} ${b.h}`} style={{ position: 'absolute', left: b.x, top: b.y }}>
      {/* fingertips wrapping the left edge (index on top, pinky at the bottom) */}
      {fingers.map((f, i) => {
        const h = f.h * H;
        const x0 = -0.1 * W;
        const w = (0.1 + f.out) * W;
        return (
          <G key={i}>
            <Rect x={x0} y={f.y * H} width={w} height={h} rx={h / 2} fill={SKIN} stroke={SKIN_DARK} strokeWidth={1.5} />
            {/* knuckle crease just inside the phone edge */}
            <Path d={`M${0.005 * W} ${f.y * H + h * 0.22} q${-0.012 * W} ${h * 0.28} 0 ${h * 0.56}`} stroke={SKIN_DARK} strokeWidth={1.4} fill="none" opacity={0.7} />
          </G>
        );
      })}
      {/* thumb's fleshy base (where it joins the palm) */}
      <Ellipse cx={0.98 * W} cy={1.0 * H} rx={0.16 * W} ry={0.09 * H} fill={SKIN} />
      {/* thumb */}
      <G transform={`translate(${tip.x} ${tip.y}) rotate(${-ang})`}>
        <Rect x={-tw / 2} y={0} width={tw} height={len + 0.1 * H} rx={tw / 2} fill={SKIN} stroke={SKIN_DARK} strokeWidth={1.5} />
        {/* nail */}
        <Rect x={-tw * 0.3} y={tw * 0.12} width={tw * 0.6} height={tw * 0.62} rx={tw * 0.26} fill="#f3c9ae" stroke="#d99b77" strokeWidth={1} />
        {/* joint crease */}
        <Path d={`M${-tw * 0.28} ${len * 0.42} q${tw * 0.28} ${tw * 0.12} ${tw * 0.56} 0`} stroke={SKIN_DARK} strokeWidth={1.4} fill="none" opacity={0.7} />
        {/* soft shade on the outer side */}
        <Ellipse cx={tw * 0.32} cy={len * 0.55} rx={tw * 0.12} ry={len * 0.35} fill={SKIN_DARK} opacity={0.18} />
      </G>
    </Svg>
  );
}
