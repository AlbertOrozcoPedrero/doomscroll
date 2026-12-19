/**
 * New run: pick the difficulty, then where you scroll (bed, bathroom, bus): both as small icon tiles, at most
 * 3 per row, with the selected one's text in a box below.
 * The background is the chosen place, live (night, animated), under a violet gradient like the main menu
 * (changing it fades to black and back, so the new scene has time to load),
 * so the options stay readable. A full screen, not a drawer.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RichText } from '../components/Chips';
import { Icon, IconName } from '../components/Icons';
import { LOCATION_ICON, LocationScene } from '../components/scenes/LocationScene';
import { NATIVE } from '../components/scenes/forever';
import { Difficulty, DIFFICULTIES } from '../game/balance';
import { LOCATION_MAP, LOCATIONS, LocationId } from '../game/locations';
import { colors } from '../theme';
import { useHardwareBack } from '../components/useHardwareBack';

const DIFFICULTY_ICON: Record<Difficulty, IconName> = { easy: 'moon', normal: 'phone', hard: 'flame', test: 'gear' };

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
  useHardwareBack(onBack);
  const { width: W, height: H } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [difficulty, setDifficulty] = useState<Difficulty>(d0);
  const [location, setLocation] = useState<LocationId>(l0);
  // Changing the place: fade to black, swap the scene while it's dark (so it has time to load and start
  // its animations), then fade back in. The tile highlight changes right away.
  const [shown, setShown] = useState<LocationId>(l0);
  const dark = useRef(new Animated.Value(0)).current;
  const want = useRef<LocationId>(l0);
  const anim = useRef<Animated.CompositeAnimation | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    anim.current?.stop();
    if (timer.current) clearTimeout(timer.current);
  }, []);
  const pickLocation = (l: LocationId) => {
    if (l === location) return;
    setLocation(l);
    want.current = l;
    anim.current?.stop();
    if (timer.current) clearTimeout(timer.current);
    anim.current = Animated.timing(dark, { toValue: 1, duration: 220, useNativeDriver: NATIVE });
    anim.current.start(({ finished }) => {
      if (!finished) return;
      setShown(want.current);
      // a short beat in the dark for the new scene to render, then fade back in
      timer.current = setTimeout(() => {
        anim.current = Animated.timing(dark, { toValue: 0, duration: 380, useNativeDriver: NATIVE });
        anim.current.start();
      }, 140);
    });
  };

  const loc = LOCATION_MAP[location];
  // bento: at most 3 tiles per row (difficulty and location alike), text in a box below
  const COLS = 3;
  const tileW = Math.floor((W - 40 - (COLS - 1) * 10) / COLS);

  return (
    <View style={StyleSheet.absoluteFill} testID="new-run-screen">
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <LocationScene location={shown} width={W} height={H} weather="clear" animate />
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#000', opacity: dark }]} testID="new-run-fade" />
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
        <View style={styles.grid} testID="difficulty-picker">
          {(Object.keys(DIFFICULTIES) as Difficulty[]).map((d) => (
            <Pressable key={d} onPress={() => setDifficulty(d)} style={[styles.tile, { width: tileW }, d === difficulty && styles.selected, d === 'test' && styles.diffTest]} testID={`new-run-${d}`}>
              <Icon name={DIFFICULTY_ICON[d]} size={28} color="#fff" shadow={false} />
              <Text style={[styles.tileName, tileW < 115 && { fontSize: 13 }]} numberOfLines={1} adjustsFontSizeToFit>
                {DIFFICULTIES[d].label}
              </Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.info} testID="difficulty-info">
          <Text style={styles.infoText}>{DIFFICULTIES[difficulty].description}</Text>
        </View>

        <Text style={styles.section}>Where are you scrolling?</Text>
        <View style={styles.grid}>
          {LOCATIONS.map((l) => (
            <Pressable key={l.id} onPress={() => pickLocation(l.id)} style={[styles.tile, { width: tileW }, l.id === location && styles.selected]} testID={`location-${l.id}`}>
              <Icon name={LOCATION_ICON[l.id]} size={28} color="#fff" shadow={false} />
              <Text style={[styles.tileName, tileW < 115 && { fontSize: 13 }]} numberOfLines={1} adjustsFontSizeToFit>
                {l.name}
              </Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.info} testID="location-info">
          <Text style={styles.infoText}>{loc.blurb}</Text>
          {loc.mutations.length ? (
            loc.mutations.map((m) => (
              <View key={m.id} style={{ flexDirection: 'row', gap: 6 }}>
                <Text style={styles.infoText}>•</Text>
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
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: 20 },
  tile: { alignItems: 'center', gap: 6, backgroundColor: 'rgba(16,14,28,0.86)', borderRadius: 18, paddingVertical: 16, paddingHorizontal: 6, borderWidth: 2, borderColor: 'rgba(255,255,255,0.08)' },
  tileName: { color: colors.text, fontWeight: '900', fontSize: 15 },
  info: { marginHorizontal: 20, marginTop: 10, backgroundColor: 'rgba(16,14,28,0.7)', borderRadius: 14, padding: 12, gap: 4 },
  infoText: { color: '#e4e0f6', fontSize: 14, lineHeight: 19 },
  selected: { borderColor: colors.accent, backgroundColor: 'rgba(32,18,48,0.92)' },
  diffTest: { borderStyle: 'dashed' },
  noRules: { color: '#b7b2cc', fontSize: 13, fontStyle: 'italic' },
  footer: { paddingHorizontal: 20, paddingTop: 10 },
  start: { backgroundColor: colors.accent, borderRadius: 20, paddingVertical: 16, alignItems: 'center', gap: 2 },
  startText: { color: '#fff', fontWeight: '900', fontSize: 20 },
  startSub: { color: 'rgba(255,255,255,0.85)', fontWeight: '700', fontSize: 12 },
});
