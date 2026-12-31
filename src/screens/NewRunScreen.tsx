/**
 * New run: who you play as. The one picked, big on their category's colour, over the roster: all 16 pairs at once, by
 * category; Girl / Boy turns the whole roster (and the one picked) into the other one of each pair. Both have the pair's
 * ability (abilities.ts), said by them under their name, over the picture, and each character their own difficulties (difficulty.ts), the highest open
 * one picked. On the roster, the highest difficulty open for each; whoever needs Premium is in black and
 * white behind a lock, in the roster and big: you can look at them, and Start is how to get it. A swipe, anywhere on
 * the screen, goes to the one next to them on the roster, as if you pulled it along (left: the one on the right; up: the row below): one swipe, one character.
 */
import { useEffect, useRef, useState } from 'react';
import { PanResponder, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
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
import { DifficultyPicker } from '../components/DifficultyPicker';
import { beatenAs, openFor } from '../game/difficulty';
import type { MetaStats } from '../game/types';
import { canPlayAs, CHARACTER_MAP, PLAYABLE } from '../game/characters';
import { usePremium } from '../state/premium';
import { FONT } from '../components/AnimeText';
import { sound } from '../sound';
import { tr } from '../i18n';

const COLS = 8;
const GAP = 6;
/** a finger that moves less than this is a tap */
const SWIPE = 20;
/** Who a swipe gets to: the one next to `from` on the roster, against the way the finger goes, as in a feed (none there: the same one) */
export function swipeTo(from: number, dx: number, dy: number, count: number): number {
  const side = Math.abs(dx) >= Math.abs(dy);
  const to = from - (side ? Math.sign(dx) : Math.sign(dy) * COLS);
  return to < 0 || to >= count || (side && Math.floor(to / COLS) !== Math.floor(from / COLS)) ? from : to;
}
/** on the same one for this long: how their run starts is loaded (not everyone's as you tap through them) */
const SETTLE_MS = 300;

export function NewRunScreen({ character, meta, test, onStart, onBack }: { character: string; meta: Pick<MetaStats, 'wins' | 'beaten'>; test?: boolean; onStart: (character: string, difficulty: number) => void; onBack: () => void }) {
  useHardwareBack(onBack);
  const insets = useSafeAreaInsets();
  const { width: W, height: H } = useWindowDimensions();
  // (a short phone: what's under the picture closer together, or there'd be no picture)
  const short = H < 740;
  const [id, setId] = useState(character);
  const c = CHARACTER_MAP[id];
  // (yours to pick, until you look at someone else)
  const [picked, setPicked] = useState<{ id: string; n: number } | null>(null);
  const open = openFor(meta, id, test);
  const difficulty = picked?.id === id ? picked.n : open;
  const premium = usePremium((s) => s.owned);
  useEffect(() => void preloadPortraits(), []);
  useEffect(() => {
    const t = setTimeout(() => preloadCharacter(id), SETTLE_MS);
    return () => clearTimeout(t);
  }, [id]);
  const cell = Math.floor((Math.min(W, 520) - 32 - GAP * (COLS - 1)) / COLS);
  const roster = PLAYABLE.filter((x) => x.who === c.who);
  const now = useRef({ id, roster });
  now.current = { id, roster };
  const [pan] = useState(() => {
    // (how far it had gone when the swipe was taken: it's counted from 0 again from there)
    const went = { dx: 0, dy: 0 };
    const swipes = (_e: unknown, { dx, dy }: { dx: number; dy: number }) => {
      Object.assign(went, { dx, dy });
      return Math.max(Math.abs(dx), Math.abs(dy)) > SWIPE;
    };
    return PanResponder.create({
      // (it's taken from the button it started on: that one isn't pressed)
      onMoveShouldSetPanResponderCapture: swipes,
      onPanResponderTerminationRequest: () => false,
      // (once per swipe, as the finger leaves: changing the picture under it before that loses the next swipe on the web)
      onPanResponderRelease: (_e, g) => {
        const { id: was, roster: all } = now.current;
        const [dx, dy] = [went.dx + g.dx, went.dy + g.dy];
        // (it went back to where it started: no)
        if (Math.max(Math.abs(dx), Math.abs(dy)) <= SWIPE) return;
        const to = all[swipeTo(all.findIndex((x) => x.id === was), dx, dy, all.length)].id;
        if (to === was) return;
        sound('pick');
        setId(to);
      },
    });
  });
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: S.box }]} testID="new-run-screen" {...pan.panHandlers}>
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
        <View style={styles.says} pointerEvents="none">
          <LinearGradient colors={['rgba(31,18,68,0)', 'rgba(31,18,68,0.82)', 'rgba(31,18,68,0.94)']} locations={[0, 0.45, 1]} style={StyleSheet.absoluteFill} />
          <OutlinedText style={styles.name} stroke={4} testID="new-run-name">{c.name}</OutlinedText>
          <View testID="new-run-ability">
            <Text style={styles.abilityName}>{abilityOf(id)!.name}</Text>
            <RichText text={abilityOf(id)!.text} size={16} />
          </View>
        </View>
      </View>
      <View style={[styles.panel, { paddingBottom: insets.bottom + (short ? 12 : 20) }, short && { paddingTop: 14, gap: 8 }]}>
        <View style={styles.roster} testID="new-run-roster">
          {roster.map((x, slot) => {
            const on = x.id === id;
            const level = openFor(meta, x.id, test);
            const locked = !canPlayAs(x.id, premium);
            return (
              <Pressable
                // (by its place: Girl / Boy changes the tile's picture, not the tile)
                key={slot}
                onPress={() => setId(x.id)}
                sound="pick"
                style={[styles.cell, styles.own, { width: cell, height: Math.round(cell * 1.2) }, on && styles.on]}
                accessibilityRole="button"
                accessibilityLabel={locked ? tr`${x.name}, needs Premium` : tr`${x.name}, difficulty ${level}`}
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
                {!locked && (
                  <View style={styles.level} testID={`level-${x.id}`}>
                    <Text style={styles.levelText}>{level}</Text>
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>
        <DifficultyPicker value={difficulty} beaten={beatenAs(meta, id)} open={open} name={c.name} onPick={(n) => setPicked({ id, n })} />
        {canPlayAs(id, premium) ? <StickerButton label={tr('Start run')} onPress={() => onStart(id, difficulty)} disabled={difficulty > open} testID="start-run" /> : <PremiumButton />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16 },
  // (what they say over the picture's lower part, on a shade)
  says: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 28, paddingBottom: 12 },
  name: { color: '#fff', fontSize: 46, lineHeight: 58 },
  panel: { ...sticker, borderBottomWidth: 0, borderLeftWidth: 0, borderRightWidth: 0, backgroundColor: S.box, paddingHorizontal: 16, paddingTop: 18, gap: 18 },
  roster: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP, justifyContent: 'center' },
  cell: { borderRadius: 11, overflow: 'hidden', borderWidth: 2, borderColor: '#fff', alignItems: 'center', justifyContent: 'center', boxShadow: `0px 0px 0px 1.5px ${INK}` },
  // (the grey only takes the colour of what's in its own box)
  own: { isolation: 'isolate' },
  gray: { backgroundColor: '#808080', mixBlendMode: 'saturation' },
  level: { position: 'absolute', right: -1, bottom: -1, minWidth: 18, height: 18, paddingHorizontal: 4, borderTopLeftRadius: 8, borderWidth: 1.5, borderColor: INK, backgroundColor: S.gold, alignItems: 'center', justifyContent: 'center' },
  levelText: { color: INK, fontFamily: FONT.black, fontSize: 12, lineHeight: 15 },
  lock: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(20,10,45,0.4)', alignItems: 'center', justifyContent: 'center' },
  bigLock: { backgroundColor: 'rgba(20,10,45,0.25)', opacity: 0.8 },
  abilityName: { color: S.gold, fontFamily: FONT.black, fontSize: 16, lineHeight: 22 },
  on: { boxShadow: `0px 0px 0px 3px ${S.pink}`, transform: [{ scale: 1.14 }], zIndex: 2 },
});
