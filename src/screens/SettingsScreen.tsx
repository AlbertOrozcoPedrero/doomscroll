/** Settings (main menu): whose posts your feed shows, your stats, Test mode (free shop, for trying things), and Abandon run */
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FONT, OutlinedText } from '../components/AnimeText';
import { CharacterFace } from '../components/Character';
import { Backdrop, S, ScreenHeader, Segment, StatRow, sticker, StickerButton } from '../components/Sticker';
import { useHardwareBack } from '../components/useHardwareBack';
import { combosOn, getBalance } from '../game/balance';
import { Feed, FEEDS } from '../game/characters';
import { weekOf } from '../game/run';
import { SaveData } from '../game/types';
import { useRunStore } from '../state/runStore';

// CHANGEME: public URL of store/privacy-policy.md
export const PRIVACY_URL = 'https://example.com/doomscroll/privacy';

const FEED_LOOK: Record<Feed, { label: string; faces: string[] }> = {
  girls: { label: 'Girls', faces: ['freya', 'hana', 'mei'] },
  boys: { label: 'Boys', faces: ['finn', 'haru', 'ming'] },
  both: { label: 'Both', faces: ['freya', 'finn'] },
};

export function SettingsScreen({ save, canAbandon, onAbandon, onBack }: { save: SaveData; canAbandon: boolean; onAbandon: () => void; onBack: () => void }) {
  useHardwareBack(onBack);
  const insets = useSafeAreaInsets();
  const apply = useRunStore.getState().apply;
  const feed = save.feed ?? 'girls';
  return (
    <View style={StyleSheet.absoluteFill} testID="settings">
      <Backdrop />
      <ScreenHeader title="Settings" onBack={onBack} backTestID="settings-close" />
      <ScrollView contentContainerStyle={styles.body}>
        <OutlinedText style={styles.section}>In my feed</OutlinedText>
        <View style={styles.feeds}>
          {FEEDS.map((f) => (
            <Pressable key={f} onPress={() => apply((s) => ({ ...s, feed: f }))} style={[sticker, styles.feed, f === feed && { backgroundColor: S.pink }]} accessibilityRole="button" accessibilityState={{ selected: f === feed }} accessibilityLabel={FEED_LOOK[f].label} testID={`feed-${f}`}>
              <View style={styles.faces}>
                {FEED_LOOK[f].faces.map((id) => (
                  <View key={id} style={styles.face}>
                    <CharacterFace id={id} size={34} />
                  </View>
                ))}
              </View>
              <Text style={styles.feedText}>{FEED_LOOK[f].label}</Text>
            </Pressable>
          ))}
        </View>

        <OutlinedText style={styles.section}>Stats</OutlinedText>
        <View style={[sticker, styles.box]}>
          <StatRow label="This run" value={`${save.stats.nights} nights · ${save.stats.postsSeen} posts · ${combosOn(getBalance(save.difficulty)) ? `${save.stats.combos} combos` : `${save.stats.hands ?? 0} hands`}`} />
          <StatRow label="Best run" value={`${save.meta.bestDay} nights`} />
          <StatRow label="Best night" value={`🧠 ${save.meta.bestNight}`} />
          <StatRow label="Runs lost" value={`${save.meta.runs}`} />
          <StatRow label="Lifetime" value={`🧠 ${save.meta.lifetimeDopamine}`} />
        </View>

        <View style={styles.line}>
          <OutlinedText style={styles.section}>Test mode</OutlinedText>
          <Segment options={[{ id: 'off', label: 'Off' }, { id: 'on', label: 'On' }]} value={save.difficulty === 'test' ? 'on' : 'off'} onChange={(v) => apply((s) => ({ ...s, difficulty: v === 'on' ? 'test' : 'normal' }))} testID="test-mode" />
        </View>

        <Pressable onPress={() => Linking.openURL(PRIVACY_URL)} hitSlop={8}>
          <Text style={styles.link}>Privacy policy</Text>
        </Pressable>
      </ScrollView>
      {canAbandon && (
        <View style={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 20 }}>
          <StickerButton kind="red" label="Abandon run" sub={`Week ${weekOf(save.day)} · Night ${save.day}`} onPress={onAbandon} testID="abandon-run" />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 16, paddingBottom: 24, gap: 14 },
  section: { color: '#fff', fontSize: 19, lineHeight: 26 },
  feeds: { flexDirection: 'row', gap: 12 },
  feed: { flex: 1, borderRadius: 18, backgroundColor: S.dark, alignItems: 'center', paddingVertical: 10, gap: 6 },
  faces: { flexDirection: 'row', justifyContent: 'center' },
  face: { borderRadius: 20, borderWidth: 2, borderColor: '#fff', marginHorizontal: -5 },
  feedText: { color: '#fff', fontFamily: FONT.black, fontSize: 16, lineHeight: 22 },
  box: { backgroundColor: S.box, borderRadius: 18, padding: 14, gap: 6 },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  link: { color: S.soft, fontFamily: FONT.heavy, fontSize: 13, textDecorationLine: 'underline' },
});
