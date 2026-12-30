/**
 * New run: who you play as. The one picked, big on their category's colour, over the roster: all 16 pairs at once, by
 * category; Girl / Boy turns the whole roster (and the one picked) into the other one of each pair. Both have the pair's
 * ability (abilities.ts), said under the roster. A star on whoever you've won a run as, whoever needs Premium is in black and
 * white behind a lock, in the roster and big: you can look at them, and Start is how to get it.
 */
import { useEffect, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Pressable } from '../components/Pressable';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { INK, OutlinedText } from '../components/AnimeText';
import { RichText } from '../components/Chips';
import { CharacterPortrait, CharacterTile } from '../components/Character';
import { preloadCharacter, preloadPortraits } from '../components/preloads';
import { Icon } from '../components/Icons';
import { BackButton, S, Segment, sticker, StickerButton } from '../components/Sticker';
import { useHardwareBack } from '../components/useHardwareBack';
import { abilityOf } from '../game/abilities';
import { PremiumButton } from '../components/PremiumButton';
import { canPlayAs, CHARACTER_MAP, PLAYABLE } from '../game/characters';
import { usePremium } from '../state/premium';
import { FONT } from '../components/AnimeText';
import { tr } from '../i18n';

const COLS = 8;
const GAP = 6;
/** on the same one for this long: how their run starts is loaded (not everyone's as you tap through them) */
const SETTLE_MS = 300;

export function NewRunScreen({ character, wins, onStart, onBack }: { character: string; wins: Record<string, number>; onStart: (character: string) => void; onBack: () => void }) {
  useHardwareBack(onBack);
  const insets = useSafeAreaInsets();
  const { width: W } = useWindowDimensions();
  const [id, setId] = useState(character);
  const c = CHARACTER_MAP[id];
  const premium = usePremium((s) => s.owned);
  useEffect(() => void preloadPortraits(), []);
  useEffect(() => {
    const t = setTimeout(() => preloadCharacter(id), SETTLE_MS);
    return () => clearTimeout(t);
  }, [id]);
  const cell = Math.floor((Math.min(W, 520) - 32 - GAP * (COLS - 1)) / COLS);
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: S.box }]} testID="new-run-screen">
      <View style={{ flex: 1 }}>
        <View style={[StyleSheet.absoluteFill, styles.own]}>
          <CharacterPortrait id={id} style={StyleSheet.absoluteFill} testID={`new-run-portrait-${id}`} />
          {!canPlayAs(id, premium) && <View style={[StyleSheet.absoluteFill, styles.gray]} />}
          {!canPlayAs(id, premium) && (
            <View style={[styles.lock, styles.bigLock]} testID="new-run-locked">
              <Icon name="lock" size={120} color="#fff" strokeWidth={2} shadow={false} />
            </View>
          )}
        </View>
        <View style={[styles.top, { paddingTop: insets.top + 12 }]}>
          <BackButton onPress={onBack} testID="new-run-back" />
          <Segment options={[{ id: 'girl', label: tr('Girl') }, { id: 'boy', label: tr('Boy') }]} value={c.who} onChange={(w) => w !== c.who && setId(c.pair)} testID="new-run-who" />
        </View>
        <OutlinedText style={styles.name} stroke={4} wrapStyle={styles.nameAt} testID="new-run-name">{c.name}</OutlinedText>
      </View>
      <View style={[styles.panel, { paddingBottom: insets.bottom + 20 }]}>
        <View style={styles.roster} testID="new-run-roster">
          {PLAYABLE.filter((x) => x.who === c.who).map((x, slot) => {
            const on = x.id === id;
            const won = !!wins[x.id];
            const locked = !canPlayAs(x.id, premium);
            return (
              <Pressable
                // (by its place: Girl / Boy changes the tile's picture, not the tile)
                key={slot}
                onPress={() => setId(x.id)}
                sound="pick"
                style={[styles.cell, styles.own, { width: cell, height: Math.round(cell * 1.2) }, on && styles.on]}
                accessibilityRole="button"
                accessibilityLabel={locked ? tr`${x.name}, needs Premium` : won ? tr`${x.name}, run won` : x.name}
                accessibilityState={{ selected: on }}
                testID={`character-${x.id}`}
              >
                {/* both of the pair are there and one shows, so Girl / Boy never waits for a picture */}
                {[x.id, x.pair].sort().map((k) => (
                  <View key={k} style={[StyleSheet.absoluteFill, k !== x.id && { opacity: 0 }]}>
                    <CharacterTile id={k} width={cell - 4} height={Math.round(cell * 1.2) - 4} />
                  </View>
                ))}
                {locked && <View style={[StyleSheet.absoluteFill, styles.gray]} />}
                {locked && (
                  <View style={styles.lock} testID={`lock-${x.id}`}>
                    <Icon name="lock" size={20} color="#fff" strokeWidth={2.6} shadow={false} />
                  </View>
                )}
                {won && (
                  <View style={styles.star} testID={`star-${x.id}`}>
                    <Icon name="star" size={18} fill={S.gold} strokeWidth={1.5} outline={INK} />
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>
        <View style={styles.ability} testID="new-run-ability">
          <Text style={styles.abilityName}>{abilityOf(id)!.name}</Text>
          <RichText text={abilityOf(id)!.text} size={16} />
        </View>
        {canPlayAs(id, premium) ? <StickerButton label={tr('Start run')} onPress={() => onStart(id)} sound="start" testID="start-run" /> : <PremiumButton />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16 },
  nameAt: { position: 'absolute', left: 16, bottom: 10 },
  name: { color: '#fff', fontSize: 46, lineHeight: 58 },
  panel: { ...sticker, borderBottomWidth: 0, borderLeftWidth: 0, borderRightWidth: 0, backgroundColor: S.box, paddingHorizontal: 16, paddingTop: 18, gap: 18 },
  roster: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP, justifyContent: 'center' },
  cell: { borderRadius: 11, overflow: 'hidden', borderWidth: 2, borderColor: '#fff', alignItems: 'center', justifyContent: 'center', boxShadow: `0px 0px 0px 1.5px ${INK}` },
  // (the grey only takes the colour of what's in its own box)
  own: { isolation: 'isolate' },
  gray: { backgroundColor: '#808080', mixBlendMode: 'saturation' },
  star: { position: 'absolute', right: 0, bottom: 0 },
  lock: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(20,10,45,0.4)', alignItems: 'center', justifyContent: 'center' },
  bigLock: { backgroundColor: 'rgba(20,10,45,0.25)', opacity: 0.8 },
  // (its name and four lines' room, so the screen doesn't jump from one to another)
  ability: { minHeight: 126, justifyContent: 'center' },
  abilityName: { color: S.gold, fontFamily: FONT.black, fontSize: 16, lineHeight: 22 },
  on: { boxShadow: `0px 0px 0px 3px ${S.pink}`, transform: [{ scale: 1.14 }], zIndex: 2 },
});
