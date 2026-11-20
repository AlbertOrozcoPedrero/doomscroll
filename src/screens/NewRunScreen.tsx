/**
 * New run: pick the difficulty (a horizontal row of cards), then where you scroll (bed, bathroom, bus).
 * The background is the chosen place, live (night, animated), under a violet gradient like the main menu,
 * so the options stay readable. A full screen, not a drawer.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RichText } from '../components/Chips';
import { Icon, IconName } from '../components/Icons';
import { LocationScene } from '../components/scenes/LocationScene';
import { Difficulty, DIFFICULTIES } from '../game/balance';
import { LOCATION_MAP, LOCATIONS, LocationId } from '../game/locations';
import { colors } from '../theme';

const LOCATION_ICON: Record<LocationId, IconName> = { bed: 'bed', bathroom: 'bath', bus: 'bus' };
// same violet as the main menu, lighter in the middle so the place shows through
const SCRIM = ['rgba(58,34,168,0.62)', 'rgba(58,34,168,0.30)', 'rgba(58,34,168,0.12)', 'rgba(26,16,72,0.88)'] as const;
const SCRIM_AT = [0, 0.35, 0.62, 0.9] as const;

interface Props {
  difficulty: Difficulty;
  location: LocationId;
  onStart: (difficulty: Difficulty, location: LocationId) => void;
  onBack: () => void;
}

export function NewRunScreen({ difficulty: d0, location: l0, onStart, onBack }: Props) {
  const { width: W, height: H } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [difficulty, setDifficulty] = useState<Difficulty>(d0);
  const [location, setLocation] = useState<LocationId>(l0);
  // cross-fade the background when the place changes: the old one stays underneath while the new one fades in
  const [under, setUnder] = useState<LocationId>(l0);
  const fade = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (location === under) return;
    fade.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: 450, useNativeDriver: true }).start(({ finished }) => finished && setUnder(location));
  }, [location, under, fade]);

  const loc = LOCATION_MAP[location];
  const cardW = Math.min(230, W * 0.58);
  // start with the current difficulty in view
  const diffScroll = useRef<{ scrollTo: (o: { x: number; animated?: boolean }) => void } | null>(null);
  useEffect(() => {
    const i = (Object.keys(DIFFICULTIES) as Difficulty[]).indexOf(d0);
    const t = setTimeout(() => diffScroll.current?.scrollTo({ x: Math.max(0, i * (cardW + 10) - 20), animated: false }), 0);
    return () => clearTimeout(t);
  }, [d0, cardW]);

  return (
    <View style={StyleSheet.absoluteFill} testID="new-run-screen">
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <LocationScene location={under} width={W} height={H} weather="clear" animate={location === under} />
        {location !== under && (
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade }]}>
            <LocationScene location={location} width={W} height={H} weather="clear" animate />
          </Animated.View>
        )}
        <LinearGradient colors={SCRIM} locations={SCRIM_AT} style={StyleSheet.absoluteFill} />
      </View>

      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <Pressable onPress={onBack} hitSlop={12} style={styles.backBtn} testID="new-run-back">
          <Icon name="back" size={22} color="#fff" shadow={false} />
        </Pressable>
        <Text style={styles.title}>New run</Text>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 24 }}>
        <Text style={styles.section}>Difficulty</Text>
        <ScrollView ref={diffScroll as never} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.diffRow} snapToInterval={cardW + 10} decelerationRate="fast" testID="difficulty-picker">
          {(Object.keys(DIFFICULTIES) as Difficulty[]).map((d) => (
            <Pressable key={d} onPress={() => setDifficulty(d)} style={[styles.diff, { width: cardW }, d === difficulty && styles.selected, d === 'test' && styles.diffTest]} testID={`new-run-${d}`}>
              <View style={styles.diffHead}>
                <Text style={styles.diffName}>{DIFFICULTIES[d].label}</Text>
                {d === difficulty && <Icon name="check" size={18} color={colors.accent} shadow={false} />}
              </View>
              <Text style={styles.diffDesc}>{DIFFICULTIES[d].description}</Text>
            </Pressable>
          ))}
        </ScrollView>

        <Text style={styles.section}>Where are you scrolling?</Text>
        <View style={styles.locRow}>
          {LOCATIONS.map((l) => (
            <Pressable key={l.id} onPress={() => setLocation(l.id)} style={[styles.loc, l.id === location && styles.selected]} testID={`location-${l.id}`}>
              <Icon name={LOCATION_ICON[l.id]} size={30} color="#fff" shadow={false} />
              <Text style={styles.locName}>{l.name}</Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.locInfo} testID="location-info">
          <Text style={styles.locBlurb}>{loc.blurb}</Text>
          {loc.mutations.length ? (
            loc.mutations.map((m) => (
              <View key={m.id} style={{ flexDirection: 'row', gap: 6 }}>
                <Text style={styles.locBlurb}>•</Text>
                <RichText text={m.description} size={13} />
              </View>
            ))
          ) : (
            <Text style={styles.noRules}>Standard rules, no twists.</Text>
          )}
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 16 }]}>
        <Pressable onPress={() => onStart(difficulty, location)} style={({ pressed }) => [styles.start, pressed && { opacity: 0.85 }]} testID="start-run">
          <Text style={styles.startText}>Start run</Text>
          <Text style={styles.startSub}>
            {DIFFICULTIES[difficulty].label} · {loc.name}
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
  diffRow: { paddingHorizontal: 20, gap: 10 },
  diff: { backgroundColor: 'rgba(16,14,28,0.86)', borderRadius: 18, padding: 14, borderWidth: 2, borderColor: 'rgba(255,255,255,0.08)', gap: 4, minHeight: 112 },
  diffHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  selected: { borderColor: colors.accent, backgroundColor: 'rgba(32,18,48,0.92)' },
  diffTest: { borderStyle: 'dashed' },
  diffName: { color: colors.text, fontWeight: '900', fontSize: 18 },
  diffDesc: { color: '#c9c5dc', fontSize: 13, lineHeight: 18 },
  locRow: { flexDirection: 'row', gap: 10, paddingHorizontal: 20 },
  loc: { flex: 1, alignItems: 'center', gap: 6, backgroundColor: 'rgba(16,14,28,0.86)', borderRadius: 18, paddingVertical: 16, borderWidth: 2, borderColor: 'rgba(255,255,255,0.08)' },
  locName: { color: colors.text, fontWeight: '900', fontSize: 15 },
  locInfo: { marginHorizontal: 20, marginTop: 10, backgroundColor: 'rgba(16,14,28,0.7)', borderRadius: 14, padding: 12, gap: 4 },
  locBlurb: { color: '#e4e0f6', fontSize: 14 },
  noRules: { color: '#b7b2cc', fontSize: 13, fontStyle: 'italic' },
  footer: { paddingHorizontal: 20, paddingTop: 10 },
  start: { backgroundColor: colors.accent, borderRadius: 20, paddingVertical: 16, alignItems: 'center', gap: 2 },
  startText: { color: '#fff', fontWeight: '900', fontSize: 20 },
  startSub: { color: 'rgba(255,255,255,0.85)', fontWeight: '700', fontSize: 12 },
});
