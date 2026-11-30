import { Alert, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { IconText } from './Icons';
import { combosOn, Difficulty, DIFFICULTIES, getBalance } from '../game/balance';
import { SaveData } from '../game/types';
import { colors } from '../theme';
import { useRunStore } from '../state/runStore';
import { CalcMode, EffectsLayout, PackLayout, usePrefs } from '../state/prefs';

const EFFECTS_LAYOUTS: { id: EffectsLayout; label: string; desc: string }[] = [
  { id: 'bento', label: 'Bento', desc: 'Seen and Like in tinted boxes, one under the other.' },
  { id: 'box', label: 'Classic box', desc: 'One box with a row each for Seen and Like.' },
];
const CALC_MODES: { id: CalcMode; label: string; desc: string }[] = [
  { id: 'show', label: 'Show the maths', desc: 'What you actually get, and every step behind it (friends, hands, bosses). Tap to see why.' },
  { id: 'hide', label: 'Hide the maths', desc: 'Only what the post itself gives; figure out the total yourself (like Balatro).' },
];

const PACK_LAYOUTS: { id: PackLayout; label: string; desc: string }[] = [
  { id: 'carousel', label: 'Layout 1 · Carousel', desc: 'Big cards: swipe through them and Take the ones you want.' },
  { id: 'floating', label: 'Layout 2 · Floating', desc: 'Small floating cards: tap to select, then Confirm. Long-press to move them around.' },
];

// CHANGEME: public URL of store/privacy-policy.md
export const PRIVACY_URL = 'https://example.com/doomscroll/privacy';

/**
 * Difficulty, stats, privacy policy, abandon run.
 * Shown from the main menu's Settings.
 */
export function SettingsPanel({ save, onNewRun }: { save: SaveData; onNewRun?: () => void }) {
  const packLayout = usePrefs((p) => p.packLayout);
  const effectsLayout = usePrefs((p) => p.effectsLayout);
  const calcMode = usePrefs((p) => p.calcMode);
  const confirmNewRun = () => {
    if (!onNewRun) return;
    if (Platform.OS === 'web') return onNewRun();
    Alert.alert('Start a new run?', 'You lose this run’s clout, friends and upgrades. Best stats are kept.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'New run', style: 'destructive', onPress: onNewRun },
    ]);
  };
  return (
    <View style={{ gap: 10 }}>
      <Text style={styles.section}>Difficulty</Text>
      {(Object.keys(DIFFICULTIES) as Difficulty[]).map((d) => (
        <Pressable key={d} onPress={() => useRunStore.getState().setDifficulty(d)} style={[styles.row, save.difficulty === d && styles.rowSelected]} testID={`difficulty-${d}`}>
          <IconText style={styles.rowEmoji}>{save.difficulty === d ? '🔘' : '⚪'}</IconText>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowName}>{DIFFICULTIES[d].label}</Text>
            <Text style={styles.rowDesc}>{DIFFICULTIES[d].description}</Text>
          </View>
        </Pressable>
      ))}
      <Text style={styles.section}>Post effects</Text>
      {EFFECTS_LAYOUTS.map((l) => (
        <Pressable key={l.id} onPress={() => usePrefs.getState().setEffectsLayout(l.id)} style={[styles.row, effectsLayout === l.id && styles.rowSelected]} testID={`effects-layout-${l.id}`}>
          <IconText style={styles.rowEmoji}>{effectsLayout === l.id ? '🔘' : '⚪'}</IconText>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowName}>{l.label}</Text>
            <Text style={styles.rowDesc}>{l.desc}</Text>
          </View>
        </Pressable>
      ))}
      <Text style={styles.section}>The maths</Text>
      {CALC_MODES.map((l) => (
        <Pressable key={l.id} onPress={() => usePrefs.getState().setCalcMode(l.id)} style={[styles.row, calcMode === l.id && styles.rowSelected]} testID={`calc-${l.id}`}>
          <IconText style={styles.rowEmoji}>{calcMode === l.id ? '🔘' : '⚪'}</IconText>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowName}>{l.label}</Text>
            <Text style={styles.rowDesc}>{l.desc}</Text>
          </View>
        </Pressable>
      ))}
      <Text style={styles.section}>Opening packs</Text>
      {PACK_LAYOUTS.map((l) => (
        <Pressable key={l.id} onPress={() => usePrefs.getState().setPackLayout(l.id)} style={[styles.row, packLayout === l.id && styles.rowSelected]} testID={`pack-layout-${l.id}`}>
          <IconText style={styles.rowEmoji}>{packLayout === l.id ? '🔘' : '⚪'}</IconText>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowName}>{l.label}</Text>
            <Text style={styles.rowDesc}>{l.desc}</Text>
          </View>
        </Pressable>
      ))}
      <Text style={styles.section}>Stats</Text>
      <View style={styles.box}>
        <Text style={styles.owned}>This run: {save.stats.nights} nights · {save.stats.postsSeen} posts · {combosOn(getBalance(save.difficulty)) ? `${save.stats.combos} combos` : `${save.stats.hands ?? 0} hands`}</Text>
        <IconText style={styles.owned}>
          Best run: {save.meta.bestDay} nights · best night 🧠 {save.meta.bestNight} · runs lost {save.meta.runs}
        </IconText>
        <IconText style={styles.owned}>Lifetime 🧠 {save.meta.lifetimeDopamine}</IconText>
      </View>
      <View style={styles.footer}>
        <Pressable onPress={() => Linking.openURL(PRIVACY_URL)}>
          <Text style={styles.link}>Privacy policy</Text>
        </Pressable>
        {onNewRun && (
          <Pressable onPress={confirmNewRun} testID="reset-button">
            <Text style={[styles.link, { color: colors.danger }]}>Abandon run</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { color: colors.text, fontWeight: '900', fontSize: 18, marginTop: 10 },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: 16, padding: 12, gap: 10 },
  rowSelected: { borderWidth: 2, borderColor: colors.accent2 },
  rowEmoji: { fontSize: 26, width: 32, textAlign: 'center' },
  rowName: { color: colors.text, fontWeight: '800', fontSize: 15 },
  rowDesc: { color: colors.text, fontSize: 13, marginTop: 2 },
  box: { backgroundColor: colors.surface, borderRadius: 16, padding: 14, gap: 6 },
  owned: { color: colors.text, fontSize: 13 },
  footer: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 },
  link: { color: colors.textDim, textDecorationLine: 'underline' },
});
