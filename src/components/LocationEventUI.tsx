/**
 * Location event UI:
 *   - EventCue: the warning while you're on the phone. A 'phone' event looks like a real notification
 *     (dark glass banner, app icon, sender, "now"). A 'world' event is a yellow comic sticker with a big
 *     sound effect and an "IN THE ROOM" tag (ear icon), tilted and shaking: clearly something outside the phone.
 *     Both say how to look up (swipe ← or →) and show the time left.
 *   - EventSpot: once you've looked up, a pulsing ring on the spot to touch, with "Tap!" / "Tap fast! 3/12".
 *   - EventSwipe: a spot you drag from (the ball, your ticket, the mouse), toward a target when there is one.
 *   - EventRub: a spot you scratch: finger down, swipe back and forth fast without lifting (the dog).
 *   - EventCard: replaces the "You are in…" card while an event runs (what to do + time left).
 *   - EventToastView: how it went (won / lost and what it gave or took).
 */
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { LocationEventDef } from '../game/locationEvents';
import type { ActiveEvent, EventToast } from '../state/nightStore';
import { colors } from '../theme';
import { RichText } from './Chips';
import { Icon } from './Icons';
import { NATIVE } from './scenes/forever';

const LOOK_HINT = Platform.OS === 'web' ? 'Look up from your phone: swipe ← or → (or press ← / →)' : 'Look up from your phone: swipe ← or →';

/** Time left, as a bar that empties (updates itself 10×/s) */
export function TimerBar({ event, color, track }: { event: Pick<ActiveEvent, 'startedAt' | 'endsAt'>; color: string; track: string }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(id);
  }, []);
  const left = Math.max(0, Math.min(1, (event.endsAt - now) / (event.endsAt - event.startedAt)));
  return (
    <View style={[styles.bar, { backgroundColor: track }]} testID="event-timer">
      <View style={[styles.barFill, { width: `${left * 100}%`, backgroundColor: left < 0.3 ? colors.danger : color }]} />
    </View>
  );
}

export function EventCue({ def, event, top }: { def: LocationEventDef; event: ActiveEvent; top: number }) {
  const drop = useRef(new Animated.Value(0)).current;
  const shake = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(drop, { toValue: 1, friction: 7, tension: 70, useNativeDriver: NATIVE }).start();
    if (def.source !== 'world') return;
    // the sticker jolts like the thing it's about (two knocks, a pause…)
    const jolt = Animated.sequence([
      Animated.timing(shake, { toValue: 1, duration: 60, useNativeDriver: NATIVE }),
      Animated.timing(shake, { toValue: -1, duration: 60, useNativeDriver: NATIVE }),
      Animated.timing(shake, { toValue: 0, duration: 60, useNativeDriver: NATIVE }),
    ]);
    const loop = Animated.loop(Animated.sequence([jolt, Animated.delay(120), jolt, Animated.delay(900)]));
    loop.start();
    return () => loop.stop();
  }, [def.source, drop, shake]);
  const enter = { opacity: drop, transform: [{ translateY: drop.interpolate({ inputRange: [0, 1], outputRange: [-40, 0] }) }] };

  if (def.source === 'phone') {
    return (
      <Animated.View style={[styles.phoneCue, { top }, enter]} testID="event-cue-phone" pointerEvents="none">
        <View style={styles.phoneRow}>
          <View style={styles.appIcon}>
            <Icon name="people" size={18} color="#fff" shadow={false} />
          </View>
          <Text style={styles.phoneApp}>WORK CHAT</Text>
          <Text style={styles.phoneNow}>now</Text>
        </View>
        <Text style={styles.phoneFrom}>{def.title}</Text>
        <Text style={styles.phoneText}>{def.text}</Text>
        <Text style={styles.phoneHint}>{LOOK_HINT}</Text>
        <TimerBar event={event} color="#5ec8ff" track="rgba(255,255,255,0.15)" />
      </Animated.View>
    );
  }
  return (
    <Animated.View
      style={[styles.worldCue, { top }, enter, { transform: [...enter.transform, { rotate: '-2deg' }, { translateX: shake.interpolate({ inputRange: [-1, 1], outputRange: [-5, 5] }) }] }]}
      testID="event-cue-world"
      pointerEvents="none"
    >
      <View style={styles.irl}>
        <Icon name="ear" size={14} color="#ffd23f" shadow={false} />
        <Text style={styles.irlText}>IN THE ROOM</Text>
      </View>
      <Text style={styles.worldTitle}>{def.title}</Text>
      <Text style={styles.worldText}>{def.text}</Text>
      <View style={styles.worldHintRow}>
        <Text style={styles.worldHint}>{LOOK_HINT}</Text>
      </View>
      <TimerBar event={event} color="#111" track="rgba(0,0,0,0.15)" />
    </Animated.View>
  );
}

/** The look-around card while an event runs */
export function EventCard({ def, event }: { def: LocationEventDef; event: ActiveEvent }) {
  return (
    <View style={styles.card} testID="event-card">
      <Text style={styles.kicker}>{def.source === 'phone' ? 'FROM YOUR PHONE' : 'IN THE ROOM'}</Text>
      <Text style={styles.task}>{def.task}</Text>
      {event.need > 1 && (
        <Text style={styles.count} testID="event-count">
          {event.taps}/{event.need}
        </Text>
      )}
      <TimerBar event={event} color={colors.dopamine} track="rgba(255,255,255,0.15)" />
    </View>
  );
}

/** The spot to touch in the room: a pulsing ring with a tap icon and a label */
export function EventSpot({ x, y, label, event, onTap }: { x: number; y: number; label: string; event: ActiveEvent; onTap: () => void }) {
  const pulse = useRef(new Animated.Value(0)).current;
  const hit = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const l = Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 900, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }));
    l.start();
    return () => l.stop();
  }, [pulse]);
  const R = 46;
  return (
    <View style={[styles.spot, { left: x - R, top: y - R, width: R * 2, height: R * 2 }]} testID="event-spot">
      <Animated.View pointerEvents="none" style={[styles.ring, { width: R * 2, height: R * 2, borderRadius: R, opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.9, 0] }), transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.4] }) }] }]} />
      {/* a touch counts the moment it lands (fast tapping must never be swallowed by a press delay) */}
      <View
        onStartShouldSetResponder={() => true}
        onResponderGrant={() => {
          hit.setValue(1);
          Animated.timing(hit, { toValue: 0, duration: 160, useNativeDriver: NATIVE }).start();
          onTap();
        }}
        hitSlop={{ top: 14, bottom: 14, left: 14, right: 14 }}
        style={styles.spotBtn}
        testID="event-spot-button"
      >
        <Animated.View style={[styles.core, { transform: [{ scale: hit.interpolate({ inputRange: [0, 1], outputRange: [1, 0.82] }) }] }]}>
          <Icon name="tap" size={30} color="#111" shadow={false} />
        </Animated.View>
      </View>
      <View style={styles.label} pointerEvents="none">
        <Text style={styles.labelText}>
          {label}
          {event.need > 1 ? ` ${event.taps}/${event.need}` : ''}
        </Text>
      </View>
    </View>
  );
}

/** What you drag on a swipe spot */
function Prop({ prop }: { prop: 'ball' | 'ticket' }) {
  if (prop === 'ball')
    return (
      <Svg width={44} height={44} viewBox="0 0 44 44">
        <Circle cx="22" cy="22" r="18" fill="#7ee081" stroke="#111" strokeWidth="2.5" />
        <Path d="M8 17 Q22 27 36 17" stroke="#ffffff" strokeWidth="3" fill="none" opacity={0.85} />
        <Circle cx="15" cy="30" r="2" fill="#3c8f4a" />
        <Circle cx="29" cy="31" r="1.6" fill="#3c8f4a" />
      </Svg>
    );
  return (
    <Svg width={52} height={36} viewBox="0 0 52 36">
      <Rect x="2" y="2" width="48" height="32" rx="5" fill="#fff6d6" stroke="#111" strokeWidth="2.5" />
      <Rect x="2" y="2" width="12" height="32" rx="4" fill="#ff7a3d" />
      <Line x1="20" y1="12" x2="42" y2="12" stroke="#111" strokeWidth="2.5" />
      <Line x1="20" y1="20" x2="36" y2="20" stroke="#111" strokeWidth="2" opacity={0.6} />
      <Line x1="20" y1="27" x2="40" y2="27" stroke="#111" strokeWidth="2" opacity={0.6} />
    </Svg>
  );
}

/**
 * A spot you swipe from: drag the prop (or just your finger) far enough, toward the target when there is one
 * (a dashed arrow shows the way). Let go short or the wrong way and it springs back; get it right and it counts.
 */
export function EventSwipe({ x, y, to, prop, label, onDone }: { x: number; y: number; to?: { x: number; y: number }; prop?: 'ball' | 'ticket'; label: string; onDone: () => void }) {
  const pulse = useRef(new Animated.Value(0)).current;
  const drag = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const doneRef = useRef(false);
  useEffect(() => {
    const l = Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 900, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }));
    l.start();
    return () => l.stop();
  }, [pulse]);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => !doneRef.current,
      onMoveShouldSetPanResponder: () => !doneRef.current,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_e, g) => drag.setValue({ x: g.dx, y: g.dy }),
      onPanResponderRelease: (_e, g) => release(g.dx, g.dy),
      onPanResponderTerminate: (_e, g) => release(g.dx, g.dy),
    }),
  ).current;
  function release(dx: number, dy: number) {
    if (doneRef.current) return;
    let ok: boolean;
    if (to) {
      // most of the way toward the target
      const tx = to.x - x;
      const ty = to.y - y;
      const len = Math.hypot(tx, ty) || 1;
      ok = (dx * tx + dy * ty) / len >= len * 0.55;
    } else ok = Math.hypot(dx, dy) >= 60;
    if (!ok) {
      Animated.spring(drag, { toValue: { x: 0, y: 0 }, friction: 6, useNativeDriver: NATIVE }).start();
      return;
    }
    doneRef.current = true;
    // it lands on the target (or keeps flying the way you threw it)
    const k = to ? 1 : 3;
    Animated.timing(drag, { toValue: to ? { x: to.x - x, y: to.y - y } : { x: dx * k, y: dy * k }, duration: 220, useNativeDriver: NATIVE }).start();
    onDoneRef.current();
  }
  const R = 46;
  return (
    <>
      {to && (
        <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
          <Line x1={x} y1={y} x2={to.x} y2={to.y} stroke={colors.dopamine} strokeWidth={4} strokeDasharray="10 9" strokeLinecap="round" opacity={0.9} />
          <Circle cx={to.x} cy={to.y} r={20} stroke={colors.dopamine} strokeWidth={4} fill="rgba(0,0,0,0.25)" />
        </Svg>
      )}
      {to && <View pointerEvents="none" style={{ position: 'absolute', left: to.x - 1, top: to.y - 1, width: 2, height: 2 }} testID="event-swipe-target" />}
      <View style={[styles.spot, { left: x - R, top: y - R, width: R * 2, height: R * 2 }]} testID="event-spot">
        <Animated.View pointerEvents="none" style={[styles.ring, { width: R * 2, height: R * 2, borderRadius: R, opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.9, 0] }), transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.4] }) }] }]} />
        <Animated.View {...pan.panHandlers} style={[styles.spotBtn, { transform: drag.getTranslateTransform() }]} testID="event-swipe">
          {prop ? (
            <Prop prop={prop} />
          ) : (
            <View style={styles.core}>
              <Icon name="arrow" size={30} color="#111" shadow={false} />
            </View>
          )}
        </Animated.View>
        <View style={styles.label} pointerEvents="none">
          <Text style={styles.labelText}>{label}</Text>
        </View>
      </View>
    </>
  );
}

/** how far (px) the finger has to travel before turning back for it to count as a scratch */
const RUB_MIN = 14;

/**
 * A spot you scratch: put a finger on it and swipe back and forth fast without lifting. The direction is set by
 * the first move (any direction works); each time the finger turns back after RUB_MIN px it's one stroke. Lifting
 * the finger before the event is over calls onLift (the count starts again) and says so for a moment.
 */
export function EventRub({ x, y, label, event, onStroke, onLift }: { x: number; y: number; label: string; event: ActiveEvent; onStroke: () => void; onLift: () => void }) {
  const pulse = useRef(new Animated.Value(0)).current;
  const drag = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const [lifted, setLifted] = useState(false);
  const [down, setDown] = useState(false);
  useEffect(() => {
    const l = Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 900, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }));
    l.start();
    return () => l.stop();
  }, [pulse]);
  useEffect(() => {
    if (!lifted) return;
    const t = setTimeout(() => setLifted(false), 1100);
    return () => clearTimeout(t);
  }, [lifted]);
  const cb = useRef({ onStroke, onLift });
  cb.current = { onStroke, onLift };
  // the stroke being drawn: its axis (unit vector, set by the first move), where it started and how far it got
  const st = useRef({ ax: 0, ay: 0, dir: 0, anchor: 0, peak: 0, strokes: 0 });
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        st.current = { ax: 0, ay: 0, dir: 0, anchor: 0, peak: 0, strokes: 0 };
        setDown(true);
        setLifted(false);
      },
      onPanResponderMove: (_e, g) => {
        drag.setValue({ x: Math.max(-40, Math.min(40, g.dx)), y: Math.max(-40, Math.min(40, g.dy)) });
        const s = st.current;
        if (!s.ax && !s.ay) {
          const d = Math.hypot(g.dx, g.dy);
          if (d < RUB_MIN) return;
          s.ax = g.dx / d;
          s.ay = g.dy / d;
          s.dir = 1;
          s.peak = d;
          return;
        }
        const p = g.dx * s.ax + g.dy * s.ay;
        if (s.dir > 0 ? p > s.peak : p < s.peak) s.peak = p;
        else if (Math.abs(s.peak - p) >= RUB_MIN) {
          // turned back: one scratch
          s.dir = -s.dir;
          s.anchor = s.peak;
          s.peak = p;
          s.strokes++;
          cb.current.onStroke();
        }
      },
      onPanResponderRelease: () => end(),
      onPanResponderTerminate: () => end(),
    }),
  ).current;
  function end() {
    setDown(false);
    Animated.spring(drag, { toValue: { x: 0, y: 0 }, friction: 6, useNativeDriver: NATIVE }).start();
    if (st.current.strokes > 0) {
      setLifted(true);
      cb.current.onLift();
    }
  }
  const R = 58;
  return (
    <View style={[styles.spot, { left: x - R, top: y - R, width: R * 2, height: R * 2 }]} testID="event-spot">
      <Animated.View pointerEvents="none" style={[styles.ring, { width: R * 2, height: R * 2, borderRadius: R, opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.9, 0] }), transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.3] }) }] }]} />
      {/* the whole ring is the scratching area; the finger badge follows the finger a bit */}
      <View {...pan.panHandlers} style={{ width: R * 2, height: R * 2, alignItems: 'center', justifyContent: 'center' }} testID="event-rub">
        <Animated.View pointerEvents="none" style={[styles.core, styles.rubCore, down && { backgroundColor: 'rgba(255,255,255,0.55)' }, { transform: drag.getTranslateTransform() }]}>
          <Svg width={34} height={22} viewBox="0 0 34 22">
            <Path d="M3 11 L31 11 M3 11 L10 4 M3 11 L10 18 M31 11 L24 4 M31 11 L24 18" stroke="#111" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </Svg>
        </Animated.View>
      </View>
      <View style={[styles.label, { bottom: -10 }, lifted && { borderColor: colors.danger }]} pointerEvents="none">
        <Text style={[styles.labelText, lifted && { color: colors.danger }]} testID="event-rub-label">
          {lifted ? 'Don’t lift! Start again' : `${label} ${event.taps}/${event.need}`}
        </Text>
      </View>
    </View>
  );
}

export function EventToastView({ toast, top }: { toast: EventToast; top: number }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(a, { toValue: 1, friction: 6, useNativeDriver: NATIVE }).start();
  }, [a]);
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.toast, { top, borderColor: toast.won ? colors.success : colors.danger, opacity: a, transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }] }]}
      testID={toast.won ? 'event-won' : 'event-lost'}
    >
      <View style={styles.toastRow}>
        <Icon name={toast.won ? 'check' : 'close'} size={20} color={toast.won ? colors.success : colors.danger} shadow={false} />
        <Text style={[styles.toastTitle, { color: toast.won ? colors.success : colors.danger }]}>{toast.won ? 'Handled it!' : 'Too late!'}</Text>
        {!!toast.effect && <RichText text={toast.effect} size={14} iconTypes />}
      </View>
      <Text style={styles.toastText}>{toast.text}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: { height: 6, borderRadius: 3, overflow: 'hidden', marginTop: 8 },
  barFill: { height: 6, borderRadius: 3 },
  // phone notification: dark glass banner, like the OS's
  phoneCue: { position: 'absolute', left: 10, right: 10, backgroundColor: 'rgba(28,28,36,0.94)', borderRadius: 22, padding: 14, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 14, shadowOffset: { width: 0, height: 6 } },
  phoneRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  appIcon: { width: 26, height: 26, borderRadius: 7, backgroundColor: '#3ddc84', alignItems: 'center', justifyContent: 'center' },
  phoneApp: { color: 'rgba(255,255,255,0.6)', fontWeight: '800', fontSize: 12, letterSpacing: 0.5, flex: 1 },
  phoneNow: { color: 'rgba(255,255,255,0.5)', fontSize: 12 },
  phoneFrom: { color: '#fff', fontWeight: '900', fontSize: 15, marginTop: 6 },
  phoneText: { color: '#e6e6ee', fontSize: 14, marginTop: 2 },
  phoneHint: { color: '#5ec8ff', fontWeight: '800', fontSize: 13, marginTop: 8 },
  // something in the room: a comic sticker
  worldCue: { position: 'absolute', left: 16, right: 16, backgroundColor: '#ffd23f', borderRadius: 18, padding: 14, borderWidth: 3, borderColor: '#111', shadowColor: '#000', shadowOpacity: 0.55, shadowRadius: 0, shadowOffset: { width: 5, height: 6 } },
  irl: { position: 'absolute', top: -14, left: 14, flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#111', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 },
  irlText: { color: '#ffd23f', fontWeight: '900', fontSize: 11, letterSpacing: 1.5 },
  worldTitle: { color: '#111', fontWeight: '900', fontSize: 30, letterSpacing: -0.5, marginTop: 4 },
  worldText: { color: '#111', fontSize: 15, fontWeight: '600', marginTop: 2 },
  worldHintRow: { marginTop: 8, backgroundColor: '#111', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6, alignSelf: 'flex-start' },
  worldHint: { color: '#ffd23f', fontWeight: '900', fontSize: 13 },
  card: { marginHorizontal: 20, backgroundColor: 'rgba(14,12,24,0.8)', borderRadius: 20, padding: 16, borderWidth: 2, borderColor: colors.dopamine, gap: 4 },
  kicker: { color: colors.dopamine, fontWeight: '900', fontSize: 11, letterSpacing: 2 },
  task: { color: colors.text, fontWeight: '900', fontSize: 20 },
  count: { color: colors.dopamine, fontWeight: '900', fontSize: 16 },
  spot: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', borderWidth: 4, borderColor: colors.dopamine },
  spotBtn: { width: 64, height: 64, alignItems: 'center', justifyContent: 'center' },
  // see-through, so the dog's head shows under your finger
  rubCore: { width: 46, height: 46, borderRadius: 23, backgroundColor: 'rgba(255,210,63,0.4)' },
  core: { width: 58, height: 58, borderRadius: 29, backgroundColor: colors.dopamine, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#fff' },
  label: { position: 'absolute', bottom: -18, backgroundColor: '#111', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 3, borderWidth: 1.5, borderColor: colors.dopamine },
  labelText: { color: colors.dopamine, fontWeight: '900', fontSize: 13 },
  toast: { position: 'absolute', left: 20, right: 20, backgroundColor: 'rgba(14,12,24,0.94)', borderRadius: 18, padding: 14, borderWidth: 2, gap: 4 },
  toastRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  toastTitle: { fontWeight: '900', fontSize: 17 },
  toastText: { color: '#e4e0f6', fontSize: 14 },
  doneBg: { backgroundColor: 'rgba(8,6,18,0.72)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  doneCard: { alignSelf: 'stretch', backgroundColor: 'rgba(16,14,28,0.96)', borderRadius: 22, padding: 18, borderWidth: 2, gap: 8 },
  doneTitle: { fontWeight: '900', fontSize: 26 },
  doneBtn: { marginTop: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.accent, borderRadius: 16, paddingVertical: 14 },
  doneBtn2: { backgroundColor: 'rgba(255,255,255,0.12)', marginTop: 0 },
  doneBtnText: { color: '#fff', fontWeight: '900', fontSize: 17 },
  doneMenu: { position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(14,12,24,0.8)', borderWidth: 1.5, borderColor: colors.danger, borderRadius: 22, paddingHorizontal: 18, paddingVertical: 12 },
  doneMenuText: { color: colors.danger, fontWeight: '900', fontSize: 15 },
});

/**
 * Practice only (main menu → Events): the event is over. Says how it went and offers Play again /
 * Back to events, with the usual red Main menu button in its usual spot (bottom corner).
 */
export function PracticeDone({ won, name, toast, menuSide, onAgain, onEvents, onMenu }: { won: boolean; name: string; toast: EventToast | null; menuSide: 'left' | 'right'; onAgain: () => void; onEvents: () => void; onMenu: () => void }) {
  const insets = useSafeAreaInsets();
  const a = useRef(new Animated.Value(0)).current;
  // the touch that ended the event may still be landing (web turns it into a click under the finger): ignore presses for a moment
  const [ready, setReady] = useState(false);
  useEffect(() => {
    Animated.timing(a, { toValue: 1, duration: 260, useNativeDriver: NATIVE }).start();
    const t = setTimeout(() => setReady(true), 450);
    return () => clearTimeout(t);
  }, [a]);
  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.doneBg, { opacity: a }]} pointerEvents={ready ? 'auto' : 'none'} testID="practice-done">
      <View style={[styles.doneCard, { borderColor: won ? colors.success : colors.danger }]}>
        <Text style={styles.kicker}>PRACTICE · {name.toUpperCase()}</Text>
        <View style={styles.toastRow}>
          <Icon name={won ? 'check' : 'close'} size={26} color={won ? colors.success : colors.danger} shadow={false} />
          <Text style={[styles.doneTitle, { color: won ? colors.success : colors.danger }]}>{won ? 'Handled it!' : 'Too late!'}</Text>
        </View>
        {toast ? (
          <>
            {!!toast.effect && <RichText text={toast.effect} size={16} iconTypes />}
            <Text style={styles.toastText}>{toast.text}</Text>
          </>
        ) : null}
        <Pressable style={({ pressed }) => [styles.doneBtn, pressed && { opacity: 0.85 }]} onPress={onAgain} testID="practice-again">
          <Icon name="repeat" size={20} color="#fff" shadow={false} />
          <Text style={styles.doneBtnText}>Play again</Text>
        </Pressable>
        <Pressable style={({ pressed }) => [styles.doneBtn, styles.doneBtn2, pressed && { opacity: 0.85 }]} onPress={onEvents} testID="practice-events">
          <Icon name="burst" size={20} color="#fff" shadow={false} />
          <Text style={styles.doneBtnText}>Back to events</Text>
        </Pressable>
      </View>
      <Pressable style={({ pressed }) => [styles.doneMenu, { [menuSide]: 20, bottom: insets.bottom + 22 }, pressed && { opacity: 0.8 }]} onPress={onMenu} testID="practice-menu">
        <Icon name="exit" size={18} color={colors.danger} shadow={false} />
        <Text style={styles.doneMenuText}>Main menu</Text>
      </Pressable>
    </Animated.View>
  );
}

