/** Settings (main menu): whose posts your feed shows, music, sound effects and vibration, your stats, Premium and Restore purchases, Test mode (free shop: only while we make the game, never for players), feedback, and Abandon run */
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Pressable } from '../components/Pressable';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FONT, OutlinedText } from '../components/AnimeText';
import { CharacterFace } from '../components/Character';
import { FeedbackBox } from '../components/FeedbackBox';
import { short } from '../theme';
import { Backdrop, S, ScreenHeader, Segment, StatRow, sticker, StickerButton } from '../components/Sticker';
import { VolumeSlider } from '../components/VolumeSlider';
import { useHardwareBack } from '../components/useHardwareBack';
import { PremiumButton } from '../components/PremiumButton';
import { Feed, FEEDS, PLAYABLE } from '../game/characters';
import { SaveData } from '../game/types';
import { checkPremium, usePremium } from '../state/premium';
import { setFeel, useFeel } from '../state/feel';
import { useRunStore } from '../state/runStore';
import { forgetPretend, PRETEND } from '../store/store';
import { TRYING } from '../trying';
import { getLang, tr } from '../i18n';
import { changeLang } from '../i18n/prefs';

/** whose samples the sounds are made of (OtoLogic's licence asks for it) */
const SOUND_CREDITS = 'OtoLogic (CC BY 4.0), Sound Effect Lab, Maoudamashii, Kenney, OpenGameArt';

/** store/privacy-policy.md, published (scripts/privacy-page.ts says how) */
export const PRIVACY_URL = 'https://doomscroll-sillytoast.expo.app';

const FEED_LOOK: Record<Feed, { label: string; faces: string[] }> = {
  girls: { label: tr('Girls'), faces: ['freya', 'hana', 'mei'] },
  boys: { label: tr('Boys'), faces: ['finn', 'haru', 'ming'] },
  both: { label: tr('Both'), faces: ['freya', 'finn'] },
};

// (the music is heard changing; the effects say how loud they are)
const VOLUMES = [
  { id: 'music', label: tr('Music'), says: null },
  { id: 'effects', label: tr('Sound effects'), says: 'tap' },
] as const;

export function SettingsScreen({ save, canAbandon, onAbandon, onBack }: { save: SaveData; canAbandon: boolean; onAbandon: () => void; onBack: () => void }) {
  useHardwareBack(onBack);
  const insets = useSafeAreaInsets();
  const apply = useRunStore.getState().apply;
  const feed = save.feed ?? 'girls';
  const premium = usePremium((s) => s.owned);
  const feel = useFeel();
  return (
    <View style={StyleSheet.absoluteFill} testID="settings">
      <Backdrop />
      <ScreenHeader title={tr('Settings')} onBack={onBack} backTestID="settings-close" />
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        <OutlinedText style={styles.section}>{tr('In my feed')}</OutlinedText>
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

        <View style={styles.sounds}>
          {VOLUMES.map(({ id, label, says }) => (
            <View key={id} style={styles.line}>
              <OutlinedText style={styles.section}>{label}</OutlinedText>
              <VolumeSlider label={label} value={feel[id]} onChange={(level) => setFeel({ [id]: level })} says={says} testID={`${id}-volume`} />
            </View>
          ))}
          <View style={styles.line}>
            <OutlinedText style={styles.section}>{tr('Vibration')}</OutlinedText>
            <Segment options={[{ id: 'off', label: tr('Off') }, { id: 'on', label: tr('On') }]} value={feel.vibration ? 'on' : 'off'} onChange={(v) => setFeel({ vibration: v === 'on' })} testID="vibration-switch" />
          </View>
        </View>

        <OutlinedText style={styles.section}>Premium</OutlinedText>
        {premium ? (
          <Text style={styles.note} testID="premium-owned">{tr`It's yours: all ${PLAYABLE.length} characters. Thank you!`}</Text>
        ) : (
          <>
            <PremiumButton />
            <Pressable onPress={() => void usePremium.getState().restore()} hitSlop={8} accessibilityRole="button" testID="restore-purchases">
              <Text style={styles.link}>{tr('Restore purchases')}</Text>
            </Pressable>
          </>
        )}
        {/* (only where there's no real store, so no player sees it: not in tr) */}
        {PRETEND && premium && (
          <Pressable onPress={() => void forgetPretend().then(checkPremium)} hitSlop={8} testID="forget-premium">
            <Text style={styles.link}>Pretend store: forget the purchase</Text>
          </Pressable>
        )}

        <OutlinedText style={styles.section}>{tr('Stats')}</OutlinedText>
        <View style={[sticker, styles.box]}>
          <StatRow label={tr('This run')} value={tr`${save.stats.nights} targets · ${save.stats.postsSeen} posts · ${save.stats.hands ?? 0} hits`} />
          <StatRow label={tr('Best run')} value={tr`${save.meta.bestDay} targets`} />
          <StatRow label={tr('Best score')} value={`🧠 ${short(save.meta.bestNight)}`} />
          <StatRow label={tr('Runs lost')} value={`${save.meta.runs}`} />
          <StatRow label={tr('Lifetime')} value={`🧠 ${short(save.meta.lifetimeDopamine)}`} />
        </View>

        {TRYING && (
          <View style={styles.line}>
            <OutlinedText style={styles.section}>{tr('Test mode')}</OutlinedText>
            <Segment options={[{ id: 'off', label: tr('Off') }, { id: 'on', label: tr('On') }]} value={save.test ? 'on' : 'off'} onChange={(v) => apply((s) => ({ ...s, test: v === 'on' }))} testID="test-mode" />
          </View>
        )}

        <View style={styles.line}>
          <OutlinedText style={styles.section}>{tr('Language')}</OutlinedText>
          <Segment options={[{ id: 'en', label: 'English' }, { id: 'es', label: 'Español' }]} value={getLang()} onChange={(l) => l !== getLang() && void changeLang(l)} testID="language" />
        </View>

        <OutlinedText style={styles.section}>{tr('Feedback')}</OutlinedText>
        <FeedbackBox />

        <Pressable onPress={() => Linking.openURL(PRIVACY_URL)} hitSlop={8}>
          <Text style={styles.link}>{tr('Privacy policy')}</Text>
        </Pressable>
        <Text style={styles.credit} testID="credits">{tr`Sounds: ${SOUND_CREDITS}`}</Text>
      </ScrollView>
      {canAbandon && (
        <View style={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 20 }}>
          <StickerButton kind="red" label={tr('Abandon run')} sub={tr`Target ${save.day}`} onPress={onAbandon} testID="abandon-run" />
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
  sounds: { gap: 10 },
  credit: { color: S.soft, fontSize: 12, lineHeight: 17 },
  note: { color: '#fff', fontFamily: FONT.heavy, fontSize: 15, lineHeight: 21 },
  link: { color: S.soft, fontFamily: FONT.heavy, fontSize: 13, textDecorationLine: 'underline' },
});
