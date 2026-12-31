/**
 * Music games (main menu): a rhythm game for each girl, with her own song, by category, and each category plays its own way:
 * fitness is little scenes (components/minigames/songs.ts, SkipBeat.tsx), pets falling tiles (tileSongs.ts, FallingTiles.tsx). Tap
 * one to play it: how it went at the end, and the best of each is kept (`meta.songs`, also in iCloud). Free or Premium as
 * who you can play as (characters.ts canPlayAs); the ones not made yet say so,
 * the Premium ones have their lock, and the button to get it is always at the bottom. Nothing here touches your run.
 */
import { useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FONT, INK, OutlinedText } from '../components/AnimeText';
import { Chibi, CharacterTile } from '../components/Character';
import { Icon, TypeIcon } from '../components/Icons';
import type { Verdict } from '../components/minigames/beatLogic';
import { FallingTiles } from '../components/minigames/FallingTiles';
import { SkipBeat } from '../components/minigames/SkipBeat';
import { hasSong, SongId } from '../components/minigames/songs';
import { hasTiles, TileSongId } from '../components/minigames/tileSongs';
import { PremiumButton } from '../components/PremiumButton';
import { Pressable } from '../components/Pressable';
import { BackButton, Backdrop, S, ScreenHeader, sticker, StickerButton, stickerSm } from '../components/Sticker';
import { useHardwareBack } from '../components/useHardwareBack';
import type { Balance } from '../game/balance';
import { canPlayAs, CHARACTER_MAP, PLAYABLE } from '../game/characters';
import { TYPE_MAP } from '../game/content';
import type { MetaStats, TypeId } from '../game/types';
import { tr } from '../i18n';
import { usePremium } from '../state/premium';
import { useRunStore } from '../state/runStore';

const GIRLS = PLAYABLE.filter((c) => c.who === 'girl');
const CATEGORIES = [...new Set(GIRLS.map((g) => g.category))];
const GAP = 9;
/** what's kept of each result: only one you'd be proud of */
const WORTH: Record<Verdict, number> = { again: 0, ok: 1, superb: 2 };
const LOOK: Record<Verdict, { label: string; color: string; mood: 'jackpot' | 'win' | 'bust' }> = {
  superb: { label: tr('Superb!'), color: S.gold, mood: 'jackpot' },
  ok: { label: tr('OK'), color: '#7dff9a', mood: 'win' },
  again: { label: tr('Try again'), color: S.soft, mood: 'bust' },
};

/** The best of each song only goes up */
export const withSong = (meta: MetaStats, id: string, how: Verdict): MetaStats => (WORTH[how] > (meta.songs[id] ?? 0) ? { ...meta, songs: { ...meta.songs, [id]: WORTH[how] } } : meta);

/** One song, from its count-in to how it went */
function Playing({ id, b, onBack }: { id: SongId | TileSongId; b: Balance; onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const { width: W } = useWindowDimensions();
  const [how, setHow] = useState<Verdict | null>(null);
  // (a new one plays it again from the start)
  const [round, setRound] = useState(0);
  const done = (v: Verdict) => {
    setHow(v);
    useRunStore.getState().apply((s) => {
      const meta = withSong(s.meta, id, v);
      return meta === s.meta ? s : { ...s, meta };
    });
  };
  const size = Math.min(W * 0.72, 300);
  return (
    <Modal visible animationType="fade" onRequestClose={onBack}>
      <View style={{ flex: 1, backgroundColor: S.box }} testID="song">
        {how === null ? (
          hasTiles(id) ? <FallingTiles key={round} id={id} b={b} onEnd={(_won, v) => done(v)} /> : <SkipBeat key={round} id={id} b={b} onEnd={(_won, v) => done(v)} />
        ) : (
          <>
            <Backdrop />
            <View style={styles.result} testID={`song-${how}`}>
              <Chibi id={id} mood={LOOK[how].mood} height={size} />
              <OutlinedText style={[styles.how, { color: LOOK[how].color }]} stroke={4}>{LOOK[how].label}</OutlinedText>
            </View>
            <View style={[styles.after, { paddingBottom: insets.bottom + 24 }]}>
              <StickerButton label={tr('Play again')} onPress={() => { setHow(null); setRound((n) => n + 1); }} testID="song-again" />
              <StickerButton kind="light" label={tr('Back')} sound="back" onPress={onBack} testID="song-done" />
            </View>
          </>
        )}
        {how === null && (
          <View style={{ position: 'absolute', left: 16, top: insets.top + 12 }}>
            <BackButton close onPress={onBack} testID="song-close" />
          </View>
        )}
      </View>
    </Modal>
  );
}

export function MusicGamesScreen({ b, best, onBack }: { b: Balance; best: Record<string, number>; onBack: () => void }) {
  useHardwareBack(onBack);
  const insets = useSafeAreaInsets();
  const { width: W } = useWindowDimensions();
  const premium = usePremium((s) => s.owned);
  const [playing, setPlaying] = useState<SongId | TileSongId | null>(null);
  const w = Math.floor((Math.min(W, 520) - 32 - GAP * 3) / 4);
  const h = Math.round(w * 1.15);
  return (
    <View style={StyleSheet.absoluteFill} testID="music-games-screen">
      <Backdrop />
      <ScreenHeader title={tr('Music games')} onBack={onBack} backTestID="music-games-back" />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 24 }]}>
        {CATEGORIES.map((type: TypeId) => (
          <View key={type} style={{ gap: 10 }}>
            <View style={styles.category}>
              <TypeIcon type={type} size={20} />
              <Text style={styles.categoryText}>{TYPE_MAP[type].label}</Text>
            </View>
            <View style={styles.row}>
              {GIRLS.filter((g) => g.category === type).map((g) => {
                const made = hasSong(g.id) || hasTiles(g.id);
                const locked = !canPlayAs(g.id, premium);
                const medal = best[g.id] ?? 0;
                const state = locked && made ? tr('Premium') : !made ? tr('Soon') : medal ? LOOK[medal > 1 ? 'superb' : 'ok'].label : tr('Play');
                return (
                  <Pressable
                    key={g.id}
                    disabled={!made}
                    onPress={() => (locked ? void usePremium.getState().buy() : setPlaying(g.id as SongId | TileSongId))}
                    style={[sticker, styles.tile, { width: w }]}
                    accessibilityRole="button"
                    accessibilityLabel={`${CHARACTER_MAP[g.id].name}, ${state}${locked && !made ? `, ${tr('Premium')}` : ''}`}
                    accessibilityState={{ disabled: !made }}
                    testID={`song-tile-${g.id}`}
                  >
                    <View style={!made && { opacity: 0.5 }}>
                      <CharacterTile id={g.id} width={w - 6} height={h} />
                    </View>
                    {locked && (
                      <View style={[styles.lock, { height: h }]}>
                        <Icon name="lock" size={26} color="#fff" strokeWidth={2.6} shadow={false} />
                      </View>
                    )}
                    <View style={styles.under}>
                      <Text style={styles.name} numberOfLines={1} adjustsFontSizeToFit>{g.name}</Text>
                      <Text style={[styles.state, made && !locked && { color: medal > 1 ? S.gold : medal ? LOOK.ok.color : '#fff' }]} numberOfLines={1} adjustsFontSizeToFit>{state}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}
      </ScrollView>
      {/* always there, under the list */}
      {!premium && (
        <View style={[styles.premium, { paddingBottom: insets.bottom + 20 }]}>
          <PremiumButton />
        </View>
      )}
      {playing && <Playing id={playing} b={b} onBack={() => setPlaying(null)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 16, paddingTop: 10, gap: 22 },
  category: { ...stickerSm, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: S.box, borderRadius: 13, paddingHorizontal: 11, paddingVertical: 3 },
  categoryText: { color: '#fff', fontFamily: FONT.black, fontSize: 15, lineHeight: 21 },
  row: { flexDirection: 'row', gap: GAP },
  tile: { borderRadius: 16, overflow: 'hidden', backgroundColor: S.dark },
  under: { alignItems: 'center', paddingVertical: 4, paddingHorizontal: 3, borderTopWidth: 2, borderTopColor: INK },
  name: { color: '#fff', fontFamily: FONT.black, fontSize: 14, lineHeight: 19 },
  state: { color: S.soft, fontFamily: FONT.heavy, fontSize: 11, lineHeight: 15 },
  lock: { position: 'absolute', left: 0, right: 0, top: 0, backgroundColor: 'rgba(20,10,45,0.5)', alignItems: 'center', justifyContent: 'center' },
  premium: { paddingHorizontal: 16, paddingTop: 12 },
  result: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  how: { fontSize: 50, lineHeight: 68 },
  after: { paddingHorizontal: 20, gap: 13 },
});
