import { Linking, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { MUSIC, nextSong, useMusic, useSoundPrefs, VOLUME_MAX } from '../audio/sound';
import { VOICE_CREDITS } from '../game/girlVoices';
import { IconText } from './Icons';
import { combosOn, getBalance } from '../game/balance';
import { SaveData } from '../game/types';
import { colors } from '../theme';

// CHANGEME: public URL of store/privacy-policy.md
export const PRIVACY_URL = 'https://example.com/doomscroll/privacy';

/**
 * Sound, stats, credits and the privacy policy (the main menu's Settings; Abandon run sits under it there).
 * Difficulty is picked when you start a new run.
 */
export function SettingsPanel({ save }: { save: SaveData }) {
  const sound = useSoundPrefs();
  const music = useMusic();
  return (
    <View style={{ gap: 10 }}>
      <Text style={styles.section}>Sound</Text>
      <View style={styles.box}>
        <View style={styles.row}>
          <Text style={styles.owned}>Sound effects</Text>
          <Switch value={sound.sfx} onValueChange={(v) => sound.set({ sfx: v })} testID="sound-sfx" />
        </View>
        <Volume level={sound.sfxVol} on={sound.sfx} onPick={(v) => sound.set({ sfxVol: v })} testID="volume-sfx" />
        <View style={styles.row}>
          <Text style={styles.owned}>Voices</Text>
          <Switch value={sound.voices} onValueChange={(v) => sound.set({ voices: v })} testID="sound-voices" />
        </View>
        <Volume level={sound.voicesVol} on={sound.voices} onPick={(v) => sound.set({ voicesVol: v })} testID="volume-voices" />
        <View style={styles.row}>
          <Text style={styles.owned}>Music</Text>
          <Switch value={sound.music} onValueChange={(v) => sound.set({ music: v })} testID="sound-music" />
        </View>
        <Volume level={sound.musicVol} on={sound.music} onPick={(v) => sound.set({ musicVol: v })} testID="volume-music" />
        <View style={styles.row}>
          <Text style={[styles.owned, { flex: 1 }]} numberOfLines={1}>
            Song: {MUSIC[Math.max(0, music.track)].title} · {MUSIC[Math.max(0, music.track)].author}
          </Text>
          <Pressable onPress={nextSong} testID="sound-next-song">
            <Text style={styles.link}>Next ▸</Text>
          </Pressable>
        </View>
      </View>
      <Text style={styles.section}>Stats</Text>
      <View style={styles.box}>
        <Text style={styles.owned}>This run: {save.stats.nights} nights · {save.stats.postsSeen} posts · {combosOn(getBalance(save.difficulty)) ? `${save.stats.combos} combos` : `${save.stats.hands ?? 0} hands`}</Text>
        <IconText style={styles.owned}>
          Best run: {save.meta.bestDay} nights · best night 🧠 {save.meta.bestNight} · runs lost {save.meta.runs}
        </IconText>
        <IconText style={styles.owned}>Lifetime 🧠 {save.meta.lifetimeDopamine}</IconText>
      </View>
      <Text style={styles.section}>Credits</Text>
      <View style={styles.box} testID="credits">
        <Text style={styles.credit}>Voices: {VOICE_CREDITS.join(' · ')}</Text>
        <Text style={styles.credit}>Interface sounds: Kenney (kenney.nl)</Text>
      </View>
      <View style={styles.footer}>
        <Pressable onPress={() => Linking.openURL(PRIVACY_URL)}>
          <Text style={styles.link}>Privacy policy</Text>
        </Pressable>
      </View>
    </View>
  );
}

/** A volume from 1 to 10 (off is the switch): one step per number, the picked one lit */
function Volume({ level, on, onPick, testID }: { level: number; on: boolean; onPick: (v: number) => void; testID: string }) {
  return (
    <View style={[styles.volume, !on && { opacity: 0.4 }]} testID={testID}>
      {Array.from({ length: VOLUME_MAX }, (_, i) => i + 1).map((v) => (
        <Pressable key={v} onPress={() => onPick(v)} hitSlop={4} style={[styles.step, v <= level && styles.stepFill, v === level && styles.stepOn]} testID={`${testID}-${v}`}>
          <Text style={[styles.stepText, v === level && styles.stepTextOn]}>{v}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  volume: { flexDirection: 'row', gap: 3, marginBottom: 6 },
  step: { flex: 1, height: 26, borderRadius: 6, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  stepFill: { backgroundColor: colors.accent + '55' },
  stepOn: { backgroundColor: colors.accent },
  stepText: { color: colors.textDim, fontSize: 11, fontWeight: '700' },
  stepTextOn: { color: '#fff', fontWeight: '900' },
  section: { color: colors.text, fontWeight: '900', fontSize: 18, marginTop: 10 },
  box: { backgroundColor: colors.surface, borderRadius: 16, padding: 14, gap: 6 },
  owned: { color: colors.text, fontSize: 13 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  credit: { color: colors.textDim, fontSize: 12, lineHeight: 18 },
  footer: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 },
  link: { color: colors.textDim, textDecorationLine: 'underline' },
});
