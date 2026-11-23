/**
 * Looking around mid-night (swipe left / right on the feed): the phone drops to a bottom corner and you see
 * where you are. Shows the location and its effects. Tapping the phone (its screen says "Tap to continue") or
 * swiping back the opposite way (phone on the right → swipe left) brings the phone back up; "Main menu" leaves the night (with the usual confirm).
 */
import { useEffect, useMemo, useRef } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { LocationDef } from '../game/locations';
import { colors } from '../theme';
import { RichText } from './Chips';
import { Icon } from './Icons';
import { sceneToScreen } from './BedroomScene';
import { EventCard, EventRub, EventSpot, EventSwipe } from './LocationEventUI';
import type { LocationEventDef } from '../game/locationEvents';
import type { ActiveEvent } from '../state/nightStore';

interface Props {
  location: LocationDef;
  /** The side the phone went to */
  side: 'left' | 'right';
  width: number;
  height: number;
  onBack: () => void;
  onMainMenu: () => void;
  /** A location event running: its card replaces the place's, and its spot shows in the room */
  event?: { def: LocationEventDef; state: ActiveEvent; onTap: () => void; onLift?: () => void } | null;
}

export function LookAround({ location, side, width: W, height: H, onBack, onMainMenu, event }: Props) {
  const insets = useSafeAreaInsets();
  const fade = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(fade, { toValue: 1, duration: 320, delay: 150, useNativeDriver: true }).start();
  }, [fade]);
  // swiping back the other way (toward the middle) brings the phone back: phone on the right → swipe left
  const back = side === 'right' ? -1 : 1;
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 18 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
        onPanResponderRelease: (_, g) => {
          if (Math.sign(g.dx) === back && (Math.abs(g.dx) > W * 0.15 || Math.abs(g.vx) > 0.5)) onBack();
        },
      }),
    [W, onBack, back],
  );
  // where the lowered phone sits (BedroomStage: scale 0.42, centre moved 0.3·W sideways and 0.37·H down)
  const phoneW = W * 0.42;
  const phoneH = H * 0.42;
  const phoneCx = W / 2 + (side === 'left' ? -1 : 1) * W * 0.3;
  const phoneCy = H / 2 + H * 0.37;
  const effects = location.mutations;
  // the event's spot: the first one the lowered phone isn't covering
  const spot = event
    ? (() => {
        const all = event.def.spots.map((d) => ({ d, ...sceneToScreen(W, H, d.x, d.y) }));
        const p = all.find((q) => Math.abs(q.x - phoneCx) > phoneW / 2 + 30 || Math.abs(q.y - phoneCy) > phoneH / 2 + 30) ?? all[0];
        return { ...p, to: p.d.to ? sceneToScreen(W, H, p.d.to.x, p.d.to.y) : undefined };
      })()
    : null;

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade }]} {...pan.panHandlers} testID="look-around">
      {event ? (
        <View style={{ marginTop: insets.top + 18 }}>
          <EventCard def={event.def} event={event.state} />
        </View>
      ) : (
      <View style={[styles.card, { marginTop: insets.top + 18 }]}>
        <Text style={styles.kicker}>YOU ARE IN</Text>
        <Text style={styles.name}>{location.name}</Text>
        <Text style={styles.blurb}>{location.blurb}</Text>
        <View style={styles.sep} />
        {effects.length ? (
          effects.map((m) => (
            <View key={m.id} style={styles.effect}>
              <Text style={styles.bullet}>•</Text>
              <RichText text={m.description} size={14} />
            </View>
          ))
        ) : (
          <Text style={styles.none} testID="look-no-effects">
            No effects here: standard rules.
          </Text>
        )}
      </View>
      )}
      {event &&
        spot &&
        (spot.d.action === 'rub' ? (
          <EventRub x={spot.x} y={spot.y} label={spot.d.label ?? event.def.spotLabel} event={event.state} onStroke={event.onTap} onLift={() => event.onLift?.()} />
        ) : spot.d.action === 'swipe' ? (
          <EventSwipe key={`${spot.d.x},${spot.d.y}`} x={spot.x} y={spot.y} to={spot.to} prop={spot.d.prop} label={spot.d.label ?? event.def.spotLabel} onDone={event.onTap} />
        ) : (
          <EventSpot x={spot.x} y={spot.y} label={spot.d.label ?? event.def.spotLabel} event={event.state} onTap={event.onTap} />
        ))}
      {/* tap the phone to pick it back up */}
      <Pressable onPress={onBack} style={{ position: 'absolute', left: phoneCx - phoneW / 2, top: phoneCy - phoneH / 2, width: phoneW, height: phoneH }} testID="look-phone" />
      <Pressable
        onPress={onMainMenu}
        style={({ pressed }) => [styles.menu, { bottom: insets.bottom + 22, [side === 'left' ? 'right' : 'left']: 20, maxWidth: W * 0.5 }, pressed && { opacity: 0.8 }]}
        testID="look-menu"
      >
        <Icon name="exit" size={18} color={colors.danger} shadow={false} />
        <Text style={styles.menuText}>Main menu</Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: 20, backgroundColor: 'rgba(14,12,24,0.72)', borderRadius: 20, padding: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', gap: 4 },
  kicker: { color: colors.textDim, fontWeight: '900', fontSize: 11, letterSpacing: 2 },
  name: { color: colors.text, fontWeight: '900', fontSize: 24 },
  blurb: { color: '#d8d4ee', fontSize: 14 },
  sep: { height: 1, backgroundColor: 'rgba(255,255,255,0.12)', marginVertical: 8 },
  effect: { flexDirection: 'row', gap: 6, alignItems: 'flex-start' },
  bullet: { color: colors.text, fontSize: 14, lineHeight: 20 },
  none: { color: colors.textDim, fontSize: 14, fontStyle: 'italic' },
  menu: { position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(14,12,24,0.8)', borderWidth: 1.5, borderColor: colors.danger, borderRadius: 22, paddingHorizontal: 18, paddingVertical: 12 },
  menuText: { color: colors.danger, fontWeight: '900', fontSize: 15 },
});
