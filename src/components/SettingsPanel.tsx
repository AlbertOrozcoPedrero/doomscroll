import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { IconText } from './Icons';
import { combosOn, getBalance } from '../game/balance';
import { SaveData } from '../game/types';
import { colors } from '../theme';

// CHANGEME: public URL of store/privacy-policy.md
export const PRIVACY_URL = 'https://example.com/doomscroll/privacy';

/**
 * Stats and the privacy policy (the main menu's Settings; Abandon run sits under it there).
 * Difficulty is picked when you start a new run.
 */
export function SettingsPanel({ save }: { save: SaveData }) {
  return (
    <View style={{ gap: 10 }}>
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
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { color: colors.text, fontWeight: '900', fontSize: 18, marginTop: 10 },
  box: { backgroundColor: colors.surface, borderRadius: 16, padding: 14, gap: 6 },
  owned: { color: colors.text, fontSize: 13 },
  footer: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 },
  link: { color: colors.textDim, textDecorationLine: 'underline' },
});
