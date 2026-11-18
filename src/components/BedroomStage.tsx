import { LinearGradient } from 'expo-linear-gradient';
import { ReactNode, useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { BedroomScene, PHONE_REST, sceneToScreen } from './BedroomScene';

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
}

const SKIN = '#e1a27c';
const SKIN_DARK = '#c7865f';
const SLEEVE = '#3c4a8f';

/**
 * The phone IS the game screen. In the intro it sits on the nightstand. A hand
 * reaches for it and brings it to your face, then it zooms until its screen
 * fills the real one. Outros play the same move in reverse.
 */
export function BedroomStage({ width: W, height: H, phase, onIntroDone, onOutroDone, children }: Props) {
  const startsInRoom = phase === 'intro';
  const zoom = useRef(new Animated.Value(startsInRoom ? 0 : 2)).current; // 0 nightstand · 1 in hand · 2 full screen
  const reach = useRef(new Animated.Value(startsInRoom ? 0 : 1)).current;
  const screenOn = useRef(new Animated.Value(startsInRoom ? 0 : 1)).current;
  const lock = useRef(new Animated.Value(startsInRoom ? 1 : 0)).current; // lock-screen overlay
  const lids = useRef(new Animated.Value(0)).current;
  const dead = useRef(new Animated.Value(0)).current;
  const fadeIn = useRef(new Animated.Value(startsInRoom ? 1 : 0)).current;
  const running = useRef<Animated.CompositeAnimation | null>(null);
  const doneRef = useRef(false);

  const rest = sceneToScreen(W, H, PHONE_REST.x, PHONE_REST.y);
  const s0 = (42 * rest.s) / W;
  const x1 = W * 0.5;
  const y1 = H * 0.6;

  const tx = zoom.interpolate({ inputRange: [0, 1, 2], outputRange: [rest.x - W / 2, x1 - W / 2, 0] });
  const ty = zoom.interpolate({ inputRange: [0, 1, 2], outputRange: [rest.y - H / 2, y1 - H / 2, 0] });
  const rot = zoom.interpolate({ inputRange: [0, 1, 2], outputRange: ['-78deg', '-5deg', '0deg'] });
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
      zoom.setValue(0); reach.setValue(0); screenOn.setValue(0); lock.setValue(1); lids.setValue(0); dead.setValue(0); fadeIn.setValue(1);
      anim = Animated.sequence([
        Animated.timing(fadeIn, { toValue: 0, duration: 500, useNativeDriver: true }),
        Animated.timing(screenOn, { toValue: 1, duration: 300, useNativeDriver: true }),
        Animated.delay(250),
        Animated.timing(reach, { toValue: 1, duration: 650, easing: ease, useNativeDriver: true }),
        Animated.timing(zoom, { toValue: 1, duration: 850, easing: ease, useNativeDriver: true }),
        Animated.delay(350),
        Animated.parallel([
          Animated.timing(zoom, { toValue: 2, duration: 700, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
          Animated.timing(lock, { toValue: 0, duration: 500, delay: 350, useNativeDriver: true }),
        ]),
      ]);
      anim.start(({ finished }) => finished && finish(onIntroDone));
    } else if (phase === 'outro-asleep') {
      anim = Animated.sequence([
        Animated.timing(zoom, { toValue: 1, duration: 900, easing: ease, useNativeDriver: true }),
        Animated.timing(lids, { toValue: 0.55, duration: 600, useNativeDriver: false }),
        Animated.timing(lids, { toValue: 0.2, duration: 300, useNativeDriver: false }),
        Animated.timing(lids, { toValue: 0.75, duration: 600, useNativeDriver: false }),
        Animated.timing(lids, { toValue: 0.4, duration: 300, useNativeDriver: false }),
        Animated.timing(lids, { toValue: 1, duration: 900, useNativeDriver: false }),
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
      lids.setValue(phase === 'outro-asleep' ? 1 : 0);
      finish(onOutroDone);
    }
  };

  const bezel = W * 0.045;
  const radius = W * 0.11;
  const lidH = lids.interpolate({ inputRange: [0, 1], outputRange: [0, H / 2 + 40] });

  return (
    <View style={{ width: W, height: H, backgroundColor: '#000', overflow: 'hidden' }}>
      <BedroomScene width={W} height={H} />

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
          <View style={[styles.abs, { left: W * 0.18, top: H * 1.05, width: W * 0.7, height: H * 0.9, backgroundColor: SLEEVE, borderRadius: W * 0.2 }]} />
          <View style={[styles.abs, { left: W * 0.1, top: H * 0.78, width: W * 0.86, height: H * 0.45, backgroundColor: SKIN, borderRadius: W * 0.32 }]} />
        </Animated.View>

        {/* Device body */}
        <View style={[styles.abs, { left: -bezel, top: -bezel, width: W + bezel * 2, height: H + bezel * 2, borderRadius: radius + bezel, backgroundColor: '#0d0d12', borderWidth: 2, borderColor: '#2b2b38' }]} />

        {/* Screen = the actual game */}
        <View style={{ width: W, height: H, borderRadius: phase === 'playing' ? 0 : radius * 0.75, overflow: 'hidden', backgroundColor: '#000' }}>
          {children}
          {/* Lock screen shown while the phone is being picked up */}
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: lock }]}>
            <LinearGradient colors={['#2a1650', '#120a26']} style={StyleSheet.absoluteFill} />
            <Animated.View style={[StyleSheet.absoluteFill, styles.lockContent, { opacity: screenOn }]}>
              <Text style={styles.lockTitle}>Doom Scroll</Text>
              <View style={styles.notif}>
                <Text style={styles.notifApp}>🧠 DOOM SCROLL · now</Text>
                <Text style={styles.notifText}>99+ new posts picked just for you</Text>
              </View>
              <View style={[styles.notif, { opacity: 0.8 }]}>
                <Text style={styles.notifApp}>⏰ Alarm · 7:00</Text>
                <Text style={styles.notifText}>You should really sleep</Text>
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
          {[0.62, 0.71, 0.8].map((y) => (
            <View key={y} style={[styles.abs, styles.finger, { left: -W * 0.1, top: H * y, width: W * 0.17, height: H * 0.075, borderRadius: W * 0.06 }]} />
          ))}
          <View style={[styles.abs, styles.finger, { left: W * 0.88, top: H * 0.66, width: W * 0.17, height: H * 0.3, borderRadius: W * 0.09, transform: [{ rotate: '-14deg' }] }]} />
        </Animated.View>
      </Animated.View>

      {/* Eyelids */}
      <Animated.View pointerEvents="none" style={[styles.lid, { top: 0, height: lidH, borderBottomLeftRadius: W, borderBottomRightRadius: W }]} />
      <Animated.View pointerEvents="none" style={[styles.lid, { bottom: 0, height: lidH, borderTopLeftRadius: W, borderTopRightRadius: W }]} />

      {/* Room fade */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#000', opacity: fadeIn }]} />

      {phase !== 'playing' && (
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
  lid: { position: 'absolute', left: -40, right: -40, backgroundColor: '#000' },
  lockContent: { alignItems: 'center', paddingTop: '30%', gap: 14, paddingHorizontal: 24 },
  lockTitle: { color: '#fff', fontSize: 40, fontWeight: '900', marginBottom: 30 },
  notif: { alignSelf: 'stretch', backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: 18, padding: 14 },
  notifApp: { color: 'rgba(255,255,255,0.7)', fontSize: 12, fontWeight: '700' },
  notifText: { color: '#fff', fontSize: 16, fontWeight: '700', marginTop: 2 },
  skip: { position: 'absolute', bottom: 40, alignSelf: 'center', color: 'rgba(255,255,255,0.5)', fontSize: 13 },
});
