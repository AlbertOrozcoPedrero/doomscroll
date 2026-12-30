/**
 * Minigames (no button opens it since 2026-12-30: Albert's menu doesn't have it): every game as a small sticker (2 per row), its rules in a box
 * below, and behind it a still frame of the selected game (changing it fades to black and back). Play runs it
 * with the run's exact rules, nothing at stake.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { Animated, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Pressable } from '../components/Pressable';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FONT } from '../components/AnimeText';
import { RichText } from '../components/Chips';
import { Icon } from '../components/Icons';
import { MinigameHost } from '../components/minigames/MinigameHost';
import type { Player } from '../components/minigames/kit';
import { MinigamePreview } from '../components/minigames/previews';
import { S, ScreenHeader, sticker, StickerButton } from '../components/Sticker';
import { useHardwareBack } from '../components/useHardwareBack';
import { NATIVE } from '../components/scenes/forever';
import type { Balance } from '../game/balance';
import { MINIGAME_MAP, MINIGAMES } from '../game/minigames';
import { tr } from '../i18n';

// the New run screen's violet, a bit lighter so the game frame shows
const SCRIM = ['rgba(26,16,72,0.55)', 'rgba(26,16,72,0.18)', 'rgba(26,16,72,0.10)', 'rgba(26,16,72,0.88)'] as const;
const SCRIM_AT = [0, 0.35, 0.62, 0.9] as const;

const GAP = 13;

interface Props {
  /** the run's balance: practice plays exactly like the feed */
  b: Balance;
  /** who you play as and whose posts you see: who's in the games */
  player?: Player;
  onBack: () => void;
}

export function MinigamesScreen({ b, player, onBack }: Props) {
  useHardwareBack(onBack);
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

  return (
    <View style={StyleSheet.absoluteFill} testID="minigames-screen">
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <MinigamePreview id={shown} b={b} />
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#000', opacity: dark }]} />
        <LinearGradient colors={SCRIM} locations={SCRIM_AT} style={StyleSheet.absoluteFill} />
      </View>

      <ScreenHeader title={tr('Minigames')} onBack={onBack} backTestID="minigames-back" />

      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.body}>
        <View style={styles.grid}>
          {MINIGAMES.map((g) => (
            <Pressable key={g.id} onPress={() => pick(g.id)} style={[sticker, styles.tile, g.id === game && { backgroundColor: S.pink }]} accessibilityRole="button" accessibilityState={{ selected: g.id === game }} testID={`minigame-${g.id}`}>
              <Icon name={g.glyph} size={28} color="#fff" shadow={false} />
              <Text style={styles.tileName} numberOfLines={2}>
                {g.name}
              </Text>
            </Pressable>
          ))}
        </View>
        <View style={[sticker, styles.info]} testID="minigame-info">
          <RichText text={def.rules(b)} size={14} iconTypes />
        </View>
      </ScrollView>

      <View style={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 20, paddingTop: 10 }}>
        <StickerButton label={tr('Play')} sub={def.name} onPress={() => setPlaying(true)} testID="play-minigame" />
      </View>

      <MinigameHost visible={playing} gameId={game} b={b} player={player} onDone={() => setPlaying(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 16, paddingTop: 6, paddingBottom: 24, gap: 18 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  tile: { flexBasis: '40%', flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 5, minHeight: 88, borderRadius: 18, backgroundColor: S.dark, paddingVertical: 10, paddingHorizontal: 5 },
  tileName: { color: '#fff', fontFamily: FONT.black, fontSize: 13, lineHeight: 17, textAlign: 'center' },
  info: { backgroundColor: S.box, borderRadius: 18, padding: 14 },
});
