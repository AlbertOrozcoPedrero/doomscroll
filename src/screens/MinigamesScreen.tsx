/**
 * Practice minigames (main menu → Play a minigame): every game as a small tile (at most 3 per row, like
 * New run), its rules in a box below, and behind it a still frame of the selected game (changing it fades
 * to black and back, like the places on New run). Play runs it with the run's exact rules, nothing at stake.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RichText } from '../components/Chips';
import { Icon } from '../components/Icons';
import { MinigameHost } from '../components/minigames/MinigameHost';
import { MinigamePreview } from '../components/minigames/previews';
import { NATIVE } from '../components/scenes/forever';
import type { Balance } from '../game/balance';
import { MINIGAME_MAP, MINIGAMES } from '../game/minigames';
import { colors } from '../theme';

// the New run screen's violet, a bit lighter so the game frame shows
const SCRIM = ['rgba(26,16,72,0.55)', 'rgba(26,16,72,0.18)', 'rgba(26,16,72,0.10)', 'rgba(26,16,72,0.88)'] as const;
const SCRIM_AT = [0, 0.35, 0.62, 0.9] as const;

interface Props {
  /** the run's balance (difficulty + location): practice plays exactly like the feed */
  b: Balance;
  /** e.g. "Normal · Couch" */
  rulesLabel: string;
  onBack: () => void;
}

export function MinigamesScreen({ b, rulesLabel, onBack }: Props) {
  const { width: W, height: H } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [game, setGame] = useState(MINIGAMES[0].id);
  const [shown, setShown] = useState(MINIGAMES[0].id);
  const [playing, setPlaying] = useState(false);
  const dark = useRef(new Animated.Value(0)).current;
  const want = useRef(game);
  const anim = useRef<Animated.CompositeAnimation | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    anim.current?.stop();
    if (timer.current) clearTimeout(timer.current);
  }, []);
  const pick = (id: string) => {
    if (id === game) return;
    setGame(id);
    want.current = id;
    anim.current?.stop();
    if (timer.current) clearTimeout(timer.current);
    anim.current = Animated.timing(dark, { toValue: 1, duration: 200, useNativeDriver: NATIVE });
    anim.current.start(({ finished }) => {
      if (!finished) return;
      setShown(want.current);
      timer.current = setTimeout(() => {
        anim.current = Animated.timing(dark, { toValue: 0, duration: 340, useNativeDriver: NATIVE });
        anim.current.start();
      }, 100);
    });
  };

  const def = MINIGAME_MAP[game];
  const COLS = 3;
  const tileW = Math.floor((W - 40 - (COLS - 1) * 10) / COLS);

  return (
    <View style={StyleSheet.absoluteFill} testID="minigames-screen">
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <MinigamePreview id={shown} W={W} H={H} b={b} />
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#000', opacity: dark }]} />
        <LinearGradient colors={SCRIM} locations={SCRIM_AT} style={StyleSheet.absoluteFill} />
      </View>

      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <Pressable onPress={onBack} hitSlop={12} style={styles.backBtn} testID="minigames-back">
          <Icon name="back" size={22} color="#fff" shadow={false} />
        </Pressable>
        <Text style={styles.title}>Minigames</Text>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 24 }}>
        <Text style={styles.section}>Pick a game</Text>
        <View style={styles.grid}>
          {MINIGAMES.map((g) => (
            <Pressable key={g.id} onPress={() => pick(g.id)} style={[styles.tile, { width: tileW }, g.id === game && styles.selected]} testID={`minigame-${g.id}`}>
              <Icon name={g.glyph} size={30} color="#fff" shadow={false} />
              <Text style={[styles.tileName, tileW < 115 && { fontSize: 13 }]} numberOfLines={1} adjustsFontSizeToFit>
                {g.name}
              </Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.info} testID="minigame-info">
          <RichText text={def.rules(b)} size={14} iconTypes />
          <Text style={styles.note}>Same rules as in playable ads ({rulesLabel}). Nothing at stake here.</Text>
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 16 }]}>
        <Pressable onPress={() => setPlaying(true)} style={({ pressed }) => [styles.start, pressed && { opacity: 0.85 }]} testID="play-minigame">
          <Text style={styles.startText}>Play</Text>
          <Text style={styles.startSub}>{def.name} · practice</Text>
        </Pressable>
      </View>

      <MinigameHost visible={playing} gameId={game} b={b} onDone={() => setPlaying(false)} />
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
  info: { marginHorizontal: 20, marginTop: 10, backgroundColor: 'rgba(16,14,28,0.78)', borderRadius: 14, padding: 12, gap: 8 },
  note: { color: '#b7b2cc', fontSize: 13, fontStyle: 'italic' },
  selected: { borderColor: colors.accent, backgroundColor: 'rgba(32,18,48,0.92)' },
  footer: { paddingHorizontal: 20, paddingTop: 10 },
  start: { backgroundColor: colors.accent, borderRadius: 20, paddingVertical: 16, alignItems: 'center', gap: 2 },
  startText: { color: '#fff', fontWeight: '900', fontSize: 20 },
  startSub: { color: 'rgba(255,255,255,0.85)', fontWeight: '700', fontSize: 12 },
});
