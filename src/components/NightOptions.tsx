import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BottomSheet } from './BottomSheet';
import { CLOUT_COLOR, Icon, ICON_COLOR, IconName, IconText } from './Icons';
import { boxFill } from './boxFill';
import { CategoryGrid } from './CategoryGrid';
import { DeckView } from './DeckCards';
import { dealtThisPass } from '../game/deck';
import { BOSS_MAP } from '../game/bosses';
import { bossFor, NIGHTS_PER_WEEK, weekOf, weekStartDay } from '../game/run';
import { addRunCounts } from '../game/engine';
import { getBalance } from '../game/balance';
import { NightState, SaveData } from '../game/types';
import { colors, short } from '../theme';

interface Props {
  visible: boolean;
  save: SaveData;
  night: NightState;
  onClose: () => void;
  onClosed?: () => void;
  onMainMenu: () => void;
}

type Tab = 'tonight' | 'run' | 'deck';
// the Feed comes first (and opens first)
const TABS: { id: Tab; label: string; icon: IconName }[] = [
  { id: 'deck', label: 'Feed', icon: 'cards' },
  { id: 'tonight', label: 'Tonight', icon: 'moon' },
  { id: 'run', label: 'This run', icon: 'repeat' },
];

const TINT = { brain: '#ff6fae', eye: ICON_COLOR.eye!, heart: ICON_COLOR.heart!, share: ICON_COLOR.share!, bolt: ICON_COLOR.bolt!, boss: '#ff7a45' };

/** One bento tile: tinted like the post's Seen / Like / Share boxes. */
function Tile({ icon, emoji, label, value, sub, tint, wide, testID }: { icon?: IconName; emoji?: string; label: string; value: string | number; sub?: string; tint: string; wide?: boolean; testID?: string }) {
  return (
    <View style={[styles.tile, wide ? styles.wide : styles.half, { backgroundColor: boxFill(tint), borderColor: `${tint}59` }]} testID={testID}>
      <View style={styles.tileHead}>
        {icon ? <Icon name={icon} size={15} color={tint} strokeWidth={2.4} shadow={false} /> : <IconText style={{ fontSize: 14 }}>{emoji}</IconText>}
        <Text style={[styles.tileLabel, { color: tint }]}>{label}</Text>
      </View>
      <IconText style={styles.tileValue} numberOfLines={1}>{String(value)}</IconText>
      {!!sub && <IconText style={styles.tileSub}>{sub}</IconText>}
    </View>
  );
}

const sum = (r: Record<string, number> = {}) => Object.values(r).reduce((a, v) => a + (v ?? 0), 0);
const bossLine = (id: string | null) => (id ? `${BOSS_MAP[id as keyof typeof BOSS_MAP].icon} ${BOSS_MAP[id as keyof typeof BOSS_MAP].name}` : '—');

/**
 * "⋯" from the post rail: Tonight / This run as tabs over the same bento (only the numbers change),
 * the category grid, a Feed tab first (your deck, called "feed" in the UI, as tonight left it: deck items change it), and Main menu fixed at the bottom.
 */
export function NightOptions({ visible, save, night, onClose, onClosed, onMainMenu }: Props) {
  const [tab, setTab] = useState<Tab>('deck');
  const run = addRunCounts(save.runCounts, night);
  const week = weekOf(save.day);
  const saturday = bossFor(save, weekStartDay(week) + NIGHTS_PER_WEEK - 2);
  const sunday = bossFor(save, weekStartDay(week) + NIGHTS_PER_WEEK - 1);
  // the same tiles on both tabs; tonight's numbers, or the whole run's (tonight included)
  const d =
    tab === 'tonight'
      ? {
          brain: `${short(night.earned)} / ${short(night.target)}`,
          brainSub: 'earned / tonight’s target',
          seen: night.seenCount,
          liked: night.likedCount,
          shared: night.sharedTo.length,
          combos: night.comboHits,
          boss: night.boss ? bossLine(night.boss) : 'No boss tonight',
          bossSub: night.boss ? BOSS_MAP[night.boss].description.replace(/\[[^\]]*\]\s*/g, '') : 'Saturdays and Sundays have one',
          grid: { seen: night.typeSeen, liked: night.typeLiked, shared: night.typeShared },
        }
      : {
          // the run tab: your clout (the shop's money) instead of tonight's dopamine
          brain: short(save.clout),
          brainSub: 'clout for the shop',
          seen: save.stats.postsSeen + night.seenCount,
          liked: save.stats.likes + night.likedCount,
          shared: sum(run.shared),
          combos: save.stats.combos + night.comboHits,
          boss: `Sat ${bossLine(saturday)}`,
          bossSub: `Sun ${bossLine(sunday)} · this week`,
          grid: run,
        };
  const header = (
    <View style={styles.tabs} accessibilityRole="tablist">
      {TABS.map(({ id: t, label, icon }) => (
        <Pressable key={t} onPress={() => setTab(t)} style={[styles.tabBtn, tab === t && styles.tabOn]} accessibilityRole="tab" accessibilityState={{ selected: tab === t }} testID={`opt-tab-${t}`}>
          <Icon name={icon} size={16} color={tab === t ? colors.text : colors.textDim} shadow={false} />
          <Text style={[styles.tabText, tab === t && styles.tabTextOn]}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
  const footer = (
    <Pressable style={styles.menuBtn} onPress={onMainMenu} testID="exit-run">
      <View style={styles.menuRow}>
        <Icon name="exit" size={22} color={colors.danger} />
        <Text style={styles.menuText}>Main menu</Text>
      </View>
      <Text style={styles.menuSub}>Tonight restarts when you continue</Text>
    </Pressable>
  );
  return (
    <BottomSheet visible={visible} onClose={onClose} onClosed={onClosed} header={header} footer={footer} testID="night-options">
      {tab === 'deck' ? (
        <View testID="opt-deck">
          {/* posts already scrolled by this pass are greyed out */}
          <DeckView deck={night.deck ?? save.deck} seen={dealtThisPass(night)} testID="deck-view" />
        </View>
      ) : (
      <View style={{ gap: 14 }} testID={`opt-${tab}`}>
        <View style={styles.bento}>
          <Tile emoji={tab === 'run' ? '👑' : '🧠'} label={tab === 'run' ? 'Clout' : 'Dopamine'} value={d.brain} sub={d.brainSub} tint={tab === 'run' ? CLOUT_COLOR : TINT.brain} wide testID="opt-brain" />
          <Tile icon="eye" label="Seen" value={d.seen} tint={TINT.eye} testID="opt-seen" />
          <Tile icon="heart" label="Liked" value={d.liked} tint={TINT.heart} testID="opt-liked" />
          {getBalance().features.share && <Tile icon="share" label="Shared" value={d.shared} tint={TINT.share} testID="opt-shared" />}
          <Tile icon="bolt" label="Combos hit" value={d.combos} tint={TINT.bolt} testID="opt-combos" />
          <Tile icon="warning" label="Boss" value={d.boss} sub={d.bossSub} tint={TINT.boss} wide testID="opt-boss" />
        </View>
        <View>
          <Text style={styles.sub}>My algorithm {tab === 'tonight' ? 'tonight' : 'this run (tonight included)'}</Text>
          <CategoryGrid seen={d.grid.seen} liked={d.grid.liked} shared={d.grid.shared} testID={tab === 'tonight' ? 'algo-tonight' : 'algo-run'} />
        </View>
      </View>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: 14, padding: 4, marginBottom: 12 },
  tabBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 9, borderRadius: 10 },
  tabOn: { backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border },
  tabText: { color: colors.textDim, fontWeight: '800', fontSize: 14 },
  tabTextOn: { color: colors.text },
  bento: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { borderRadius: 12, borderWidth: 1.5, paddingHorizontal: 12, paddingVertical: 9, gap: 2 },
  half: { flexBasis: '47%', flexGrow: 1 },
  wide: { flexBasis: '100%' },
  tileHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tileLabel: { fontWeight: '800', fontSize: 13 },
  tileValue: { color: colors.text, fontWeight: '900', fontSize: 20 },
  tileSub: { color: colors.textDim, fontSize: 12 },
  sub: { color: colors.text, fontWeight: '900', fontSize: 14, marginBottom: 8 },
  menuBtn: { backgroundColor: 'rgba(229,57,53,0.14)', borderWidth: 1.5, borderColor: colors.danger, borderRadius: 16, paddingVertical: 13, alignItems: 'center' },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  menuText: { color: colors.danger, fontWeight: '900', fontSize: 17 },
  menuSub: { color: colors.textDim, fontSize: 12, marginTop: 2 },
});
