/**
 * Practice location events (main menu → Try an event): like New run / Minigames, the events as tiles
 * grouped by place, what happens and what's at stake in a box below, and the event's place behind
 * (live, fading to black and back when it changes). Play starts a throwaway night at that place where
 * the event happens on the first post; your run is kept aside.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RichText } from '../components/Chips';
import { Icon } from '../components/Icons';
import { LocationScene } from '../components/scenes/LocationScene';
import { NATIVE } from '../components/scenes/forever';
import type { Balance } from '../game/balance';
import { describeEventReward, describePlayable, eventRoll } from '../game/engine';
import { LOCATION_EVENT_MAP, LOCATION_EVENTS } from '../game/locationEvents';
import { LOCATION_MAP, LOCATIONS, LocationId } from '../game/locations';
import { colors } from '../theme';

const SCRIM = ['rgba(58,34,168,0.62)', 'rgba(58,34,168,0.30)', 'rgba(58,34,168,0.12)', 'rgba(26,16,72,0.88)'] as const;
const SCRIM_AT = [0, 0.35, 0.62, 0.9] as const;

interface Props {
  b: Balance;
  /** tonight's target in your run, so dopamine rewards / penalties show real numbers */
  target: number;
  onPlay: (id: string) => void;
  onBack: () => void;
  /** event to start on (coming back from its practice night) */
  initial?: string;
}

export function EventsScreen({ b, target, onPlay, onBack, initial }: Props) {
  const { width: W, height: H } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const first = (initial && LOCATION_EVENT_MAP[initial]) || LOCATION_EVENTS[0];
  const [id, setId] = useState(first.id);
  const [shown, setShown] = useState<LocationId>(first.location);
  const dark = useRef(new Animated.Value(0)).current;
  const want = useRef<LocationId>(shown);
  const anim = useRef<Animated.CompositeAnimation | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    anim.current?.stop();
    if (timer.current) clearTimeout(timer.current);
  }, []);
  const pick = (next: string) => {
    setId(next);
    const loc = LOCATION_EVENT_MAP[next].location;
    if (loc === want.current) return;
    want.current = loc;
    anim.current?.stop();
    if (timer.current) clearTimeout(timer.current);
    anim.current = Animated.timing(dark, { toValue: 1, duration: 220, useNativeDriver: NATIVE });
    anim.current.start(({ finished }) => {
      if (!finished) return;
      setShown(want.current);
      timer.current = setTimeout(() => {
        anim.current = Animated.timing(dark, { toValue: 0, duration: 380, useNativeDriver: NATIVE });
        anim.current.start();
      }, 140);
    });
  };

  const def = LOCATION_EVENT_MAP[id];
  const t = b.locationEvents.events[id];
  const COLS = 3;
  const tileW = Math.floor((W - 40 - (COLS - 1) * 10) / COLS);
  const places = LOCATIONS.filter((l) => LOCATION_EVENTS.some((e) => e.location === l.id));

  return (
    <View style={StyleSheet.absoluteFill} testID="events-screen">
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <LocationScene location={shown} width={W} height={H} weather="clear" animate event={def.location === shown ? id : null} />
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#000', opacity: dark }]} />
        <LinearGradient colors={SCRIM} locations={SCRIM_AT} style={StyleSheet.absoluteFill} />
      </View>

      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <Pressable onPress={onBack} hitSlop={12} style={styles.backBtn} testID="events-back">
          <Icon name="back" size={22} color="#fff" shadow={false} />
        </Pressable>
        <Text style={styles.title}>Events</Text>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 24 }}>
        {places.map((l) => (
          <View key={l.id}>
            <Text style={styles.section}>{LOCATION_MAP[l.id].name}</Text>
            <View style={styles.grid}>
              {LOCATION_EVENTS.filter((e) => e.location === l.id).map((e) => (
                <Pressable key={e.id} onPress={() => pick(e.id)} style={[styles.tile, { width: tileW }, e.id === id && styles.selected]} testID={`event-${e.id}`}>
                  <Icon name={e.glyph} size={30} color="#fff" shadow={false} />
                  <Text style={[styles.tileName, tileW < 115 && { fontSize: 13 }]} numberOfLines={1} adjustsFontSizeToFit>
                    {e.name}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        ))}
        <View style={styles.info} testID="event-info">
          <View style={styles.sourceRow}>
            <Icon name={def.source === 'phone' ? 'phone' : 'ear'} size={16} color={colors.dopamine} shadow={false} />
            <Text style={styles.source}>{def.source === 'phone' ? 'A notification on your phone' : 'Something in the room'}</Text>
          </View>
          <Text style={styles.infoText}>{def.text}</Text>
          <Text style={styles.infoText}>
            Then: {def.task} ({t?.seconds ?? '?'} s{t && t.taps > 1 ? `, ${t.taps} taps` : ''}).
          </Text>
          {t && (
            <>
              <View style={styles.row}>
                <Icon name="trophy" size={16} color={colors.gold} shadow={false} />
                <Text style={styles.rowLabel}>Win</Text>
                <RichText text={describeEventReward(b, id, target)} size={14} iconTypes />
              </View>
              <View style={styles.row}>
                <Icon name="skull" size={16} color={colors.danger} shadow={false} />
                <Text style={styles.rowLabel}>Lose</Text>
                <RichText text={describePlayable(eventRoll(t.penalty, target, b))} size={14} iconTypes />
              </View>
            </>
          )}
          <Text style={styles.note}>{b.locationEvents.bossNightsOnly ? 'In a run: Saturday and Sunday nights only.' : `In a run: any night can have one (${Math.round(b.locationEvents.chance * 100)}% of nights).`} Practice: a throwaway Saturday night where it happens on the first post; your run is kept aside.</Text>
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 16 }]}>
        <Pressable onPress={() => onPlay(id)} style={({ pressed }) => [styles.start, pressed && { opacity: 0.85 }]} testID="play-event">
          <Text style={styles.startText}>Play</Text>
          <Text style={styles.startSub}>
            {def.name} · {LOCATION_MAP[def.location].name} · practice
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const shadow = { textShadowColor: 'rgba(10,6,30,0.75)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 6 } as const;

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingBottom: 6 },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.text, fontWeight: '900', fontSize: 26, ...shadow },
  section: { color: '#e4e0f6', fontWeight: '900', fontSize: 13, letterSpacing: 1.5, textTransform: 'uppercase', marginTop: 18, marginBottom: 10, marginHorizontal: 20, ...shadow },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: 20 },
  tile: { alignItems: 'center', gap: 6, backgroundColor: 'rgba(16,14,28,0.86)', borderRadius: 18, paddingVertical: 14, paddingHorizontal: 6, borderWidth: 2, borderColor: 'rgba(255,255,255,0.08)' },
  tileIcon: { fontSize: 28 },
  tileName: { color: colors.text, fontWeight: '900', fontSize: 15 },
  selected: { borderColor: colors.accent, backgroundColor: 'rgba(32,18,48,0.92)' },
  info: { marginHorizontal: 20, marginTop: 14, backgroundColor: 'rgba(16,14,28,0.8)', borderRadius: 14, padding: 12, gap: 6 },
  sourceRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  source: { color: colors.dopamine, fontWeight: '900', fontSize: 13 },
  infoText: { color: '#e4e0f6', fontSize: 14, lineHeight: 19 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowLabel: { color: '#fff', fontWeight: '800', fontSize: 14, width: 38 },
  note: { color: '#b7b2cc', fontSize: 12, fontStyle: 'italic' },
  footer: { paddingHorizontal: 20, paddingTop: 10 },
  start: { backgroundColor: colors.accent, borderRadius: 20, paddingVertical: 16, alignItems: 'center', gap: 2 },
  startText: { color: '#fff', fontWeight: '900', fontSize: 20 },
  startSub: { color: 'rgba(255,255,255,0.85)', fontWeight: '700', fontSize: 12 },
});
