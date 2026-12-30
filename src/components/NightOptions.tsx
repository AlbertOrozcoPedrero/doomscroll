import { FONT } from './AnimeText';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Pressable } from './Pressable';
import { BottomSheet } from './BottomSheet';
import { CLOUT_COLOR, Icon, ICON_COLOR, IconName, IconText } from './Icons';
import { boxFill } from './boxFill';
import { CategoryGrid } from './CategoryGrid';
import { BOSS_MAP } from '../game/bosses';
import { bossFor, NIGHTS_PER_ROUND, roundOf } from '../game/run';
import { addRunCounts } from '../game/engine';
import { FILTER_IDS, LayerKind, layerText, SEAL_IDS } from '../game/deck';
import { runBalance } from '../game/runBalance';
import { NightState, SaveData } from '../game/types';
import { colors, short } from '../theme';
import { RichText } from './Chips';
import { keyed } from './keyWords';
import { S } from './Sticker';
import { tr } from '../i18n';

interface Props {
  visible: boolean;
  save: SaveData;
  /** the target you're on (between targets: none) */
  night?: NightState;
  onClose: () => void;
  onClosed?: () => void;
  onMainMenu: () => void;
}

type Tab = 'tonight' | 'run' | 'effects';
// (your feed has its own button on the post rail)
const TABS: { id: Tab; label: string; icon: IconName }[] = [
  { id: 'tonight', label: tr('This target'), icon: 'moon' },
  { id: 'run', label: tr('This run'), icon: 'repeat' },
  { id: 'effects', label: tr('Effects'), icon: 'sparkle' },
];

const TINT = { brain: '#ff6fae', eye: ICON_COLOR.eye!, heart: ICON_COLOR.heart!, bolt: ICON_COLOR.bolt!, boss: '#ff7a45' };

/** One bento tile: tinted like the post's Seen / Like boxes. */
function Tile({ icon, emoji, label, value, sub, tint, wide, testID }: { icon?: IconName; emoji?: string; label: string; value: string | number; sub?: string; tint: string; wide?: boolean; testID?: string }) {
  return (
    <View style={[styles.tile, wide ? styles.wide : styles.half, { backgroundColor: boxFill(tint), borderColor: `${tint}59` }]} testID={testID}>
      <View style={styles.tileHead}>
        {icon ? <Icon name={icon} size={15} color={tint} strokeWidth={2.4} shadow={false} /> : <IconText style={{ fontSize: 14 }}>{emoji}</IconText>}
        <Text style={[styles.tileLabel, { color: tint }]}>{label}</Text>
      </View>
      <IconText style={styles.tileValue} numberOfLines={1}>{String(value)}</IconText>
      {!!sub && <IconText style={styles.tileSub}>{keyed(sub)}</IconText>}
    </View>
  );
}

/** What every rarity, filter and hashtag does on a post */
const EFFECTS: { title: string; kind: LayerKind; ids: string[] }[] = [
  { title: tr('Rarities'), kind: 'post', ids: ['rare', 'trending', 'viral'] },
  { title: tr('Filters'), kind: 'filter', ids: FILTER_IDS },
  { title: tr('Hashtags'), kind: 'tag', ids: SEAL_IDS },
];
function Effects({ save }: { save: SaveData }) {
  const b = runBalance(save);
  return EFFECTS.map((g) => (
    <View key={g.kind} style={styles.effects} testID={`opt-effects-${g.kind}`}>
      <Text style={[styles.sub, { marginBottom: 0, color: S.gold }]}>{g.title}</Text>
      {g.ids.map((id) => <RichText key={id} text={layerText(g.kind, id, b) ?? ''} size={15} />)}
    </View>
  ));
}

const bossLine = (id: string | null) => (id ? `${BOSS_MAP[id as keyof typeof BOSS_MAP].icon} ${BOSS_MAP[id as keyof typeof BOSS_MAP].name}` : '—');

/**
 * "⋯" from the post rail, and from the top of every other screen of a run (RunMenu): Tonight / This run as tabs over the same
 * bento (only the numbers change) and the category grid, and Effects, what every rarity, filter and hashtag does. The tabs sit at the bottom (under your thumb); Main menu, rarely needed and asked again, at the top.
 */
export function NightOptions({ visible, save, night, onClose, onClosed, onMainMenu }: Props) {
  const [tab, setTab] = useState<Tab>(night ? 'tonight' : 'run');
  const run = night ? addRunCounts(save.runCounts, night) : save.runCounts ?? { seen: {}, liked: {} };
  const next = bossFor(save, roundOf(save.day) * NIGHTS_PER_ROUND)!;
  // the same tiles on both tabs; tonight's numbers, or the whole run's (tonight included)
  const d =
    night && tab === 'tonight'
      ? {
          brain: `${short(night.earned)} / ${short(night.target)}`,
          brainSub: tr('Earned / target'),
          seen: night.seenCount,
          liked: night.likedCount,
          hands: night.hands?.length ?? 0,
          boss: night.boss ? bossLine(night.boss) : tr('No boss'),
          bossSub: night.boss ? BOSS_MAP[night.boss].description.replace(/\[[^\]]*\]\s*/g, '') : tr('Every third target has one'),
          grid: { seen: night.typeSeen, liked: night.typeLiked },
        }
      : {
          // the run tab: your clout (the shop's money) instead of tonight's dopamine
          brain: short(save.clout),
          brainSub: tr('Clout for the shop'),
          seen: save.stats.postsSeen + (night?.seenCount ?? 0),
          liked: save.stats.likes + (night?.likedCount ?? 0),
          hands: (save.stats.hands ?? 0) + (night?.hands?.length ?? 0),
          boss: bossLine(next),
          bossSub: BOSS_MAP[next].description.replace(/\[[^\]]*\]\s*/g, ''),
          grid: run,
        };
  const tabs = (
    <View style={styles.tabs} accessibilityRole="tablist">
      {TABS.filter((t) => night || t.id !== 'tonight').map(({ id: t, label, icon }) => (
        <Pressable key={t} onPress={() => setTab(t)} style={[styles.tabBtn, tab === t && styles.tabOn]} accessibilityRole="tab" accessibilityState={{ selected: tab === t }} testID={`opt-tab-${t}`}>
          <Icon name={icon} size={16} color={tab === t ? colors.text : colors.textDim} shadow={false} />
          <Text style={[styles.tabText, tab === t && styles.tabTextOn]} numberOfLines={1}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
  const menu = (
    <Pressable style={styles.menuBtn} onPress={onMainMenu} testID="exit-run">
      <View style={styles.menuRow}>
        <Icon name="exit" size={22} color={colors.danger} />
        <Text style={styles.menuText}>{tr('Main menu')}</Text>
      </View>
      <Text style={styles.menuSub}>{tr('Your run is saved')}</Text>
    </Pressable>
  );
  return (
    <BottomSheet visible={visible} onClose={onClose} onClosed={onClosed} header={menu} footer={tabs} testID="night-options">
      {tab === 'effects' ? <View style={{ gap: 20 }} testID="opt-effects"><Effects save={save} /></View> : (
      <View style={{ gap: 14 }} testID={`opt-${tab}`}>
        <View style={styles.bento}>
          <Tile emoji={tab === 'run' ? '👑' : '🧠'} label={tab === 'run' ? tr('Clout') : tr('Dopamine')} value={d.brain} sub={d.brainSub} tint={tab === 'run' ? CLOUT_COLOR : TINT.brain} wide testID="opt-brain" />
          <Tile icon="eye" label={tr('Seen')} value={d.seen} tint={TINT.eye} testID="opt-seen" />
          <Tile icon="heart" label={tr('Liked')} value={d.liked} tint={TINT.heart} testID="opt-liked" />
          <Tile icon="eye" label={tr('Hits')} value={d.hands} tint={TINT.bolt} testID="opt-hands" />
          <Tile icon="warning" label={tr('Boss')} value={d.boss} sub={d.bossSub} tint={TINT.boss} wide testID="opt-boss" />
        </View>
        <View>
          <Text style={styles.sub}>{tab === 'tonight' ? tr('My algorithm on this target') : night ? tr('My algorithm this run (this target included)') : tr('My algorithm this run')}</Text>
          <CategoryGrid seen={d.grid.seen} liked={d.grid.liked} testID={tab === 'tonight' ? 'algo-tonight' : 'algo-run'} />
        </View>
      </View>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: 14, padding: 4 },
  tabBtn: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, paddingVertical: 7, borderRadius: 10 },
  tabOn: { backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border },
  tabText: { color: colors.textDim, fontFamily: FONT.black, fontSize: 13 },
  tabTextOn: { color: colors.text },
  bento: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { borderRadius: 12, borderWidth: 1.5, paddingHorizontal: 12, paddingVertical: 9, gap: 2 },
  half: { flexBasis: '47%', flexGrow: 1 },
  wide: { flexBasis: '100%' },
  tileHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tileLabel: { fontFamily: FONT.black, fontSize: 13 },
  tileValue: { color: colors.text, fontFamily: FONT.black, fontSize: 20 },
  tileSub: { color: colors.textDim, fontSize: 12 },
  effects: { gap: 9 },
  sub: { color: colors.text, fontFamily: FONT.black, fontSize: 14, marginBottom: 8 },
  menuBtn: { backgroundColor: 'rgba(229,57,53,0.14)', borderWidth: 1.5, borderColor: colors.danger, borderRadius: 16, paddingVertical: 10, alignItems: 'center', marginBottom: 12 },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  menuText: { color: colors.danger, fontFamily: FONT.black, fontSize: 17 },
  menuSub: { color: colors.textDim, fontSize: 12, marginTop: 2 },
});
