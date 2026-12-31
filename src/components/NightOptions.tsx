import { FONT } from './AnimeText';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Pressable } from './Pressable';
import { BottomSheet } from './BottomSheet';
import { Icon, IconName } from './Icons';
import { BossPic } from './BossPic';
import { BOSS_MAP, bossText } from '../game/bosses';
import { bossFor, NIGHTS_PER_ROUND, roundOf, totalNights } from '../game/run';
import { difficultyOf } from '../game/difficulty';
import { DifficultyRules } from './DifficultyPicker';
import { FILTER_IDS, LayerKind, layerText, SEAL_IDS } from '../game/deck';
import { runBalance } from '../game/runBalance';
import { NightState, SaveData } from '../game/types';
import { colors } from '../theme';
import { RichText } from './Chips';
import { S, stickerSm } from './Sticker';
import { BOSS_COLOR } from './Tip';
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

type Tab = 'bosses' | 'effects';
// (your feed has its own button on the post rail)
const TABS: { id: Tab; label: string; icon: IconName }[] = [
  { id: 'bosses', label: tr('Bosses'), icon: 'skull' },
  { id: 'effects', label: tr('Effects'), icon: 'sparkle' },
];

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

/** The run's bosses: how many you've beaten and which, and the next one */
function Bosses({ save, night }: { save: SaveData; night?: NightState }) {
  const total = totalNights(save) / NIGHTS_PER_ROUND;
  const beaten = Math.min(total, roundOf(save.day) - 1);
  const rounds = Array.from({ length: Math.min(total, beaten + 1) }, (_, i) => i + 1);
  return (
    <View style={{ gap: 10 }} testID="opt-bosses">
      {difficultyOf(save) > 1 && (
        <View style={styles.effects} testID="opt-difficulty">
          <Text style={[styles.sub, { marginBottom: 0, color: S.gold }]}>{tr`Difficulty ${difficultyOf(save)}`}</Text>
          <DifficultyRules n={difficultyOf(save)} size={15} />
        </View>
      )}
      <Text style={styles.count} testID="opt-bosses-beaten">{tr`${beaten} of ${total} bosses beaten`}</Text>
      {rounds.map((round) => {
        const id = bossFor(save, round * NIGHTS_PER_ROUND)!;
        const boss = BOSS_MAP[id];
        const done = round <= beaten;
        const now = night?.boss === id;
        return (
          <View key={round} style={[styles.boss, { backgroundColor: BOSS_COLOR[boss.tier] }]} testID={`opt-boss-${round}`}>
            <View style={styles.bossPic}><BossPic id={id} size={44} /></View>
            <View style={{ flex: 1 }}>
              <View style={styles.bossHead}>
                <Text style={styles.bossName} numberOfLines={2}>{boss.name}</Text>
                <Text style={[styles.bossState, done && styles.bossDone]}>{done ? tr('✓ Beaten') : now ? tr('Now') : tr('Next')}</Text>
              </View>
              <RichText text={bossText(id, now && night ? night : undefined)} size={13} color="#fff" />
            </View>
          </View>
        );
      })}
    </View>
  );
}

/**
 * "⋯" from the post rail, and from the top of every other screen of a run (RunMenu): the run's Bosses, and Effects, what every
 * rarity, filter and hashtag does. The tabs sit at the bottom (under your thumb); Main menu, rarely needed and asked again, at the top.
 */
export function NightOptions({ visible, save, night, onClose, onClosed, onMainMenu }: Props) {
  const [tab, setTab] = useState<Tab>('bosses');
  const tabs = (
    <View style={styles.tabs} accessibilityRole="tablist">
      {TABS.map(({ id: t, label, icon }) => (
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
      {tab === 'effects' ? <View style={{ gap: 20 }} testID="opt-effects"><Effects save={save} /></View> : <Bosses save={save} night={night} />}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: 14, padding: 4 },
  tabBtn: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, paddingVertical: 7, borderRadius: 10 },
  tabOn: { backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border },
  tabText: { color: colors.textDim, fontFamily: FONT.black, fontSize: 13 },
  tabTextOn: { color: colors.text },
  count: { color: colors.text, fontFamily: FONT.black, fontSize: 18 },
  boss: { ...stickerSm, flexDirection: 'row', alignItems: 'center', gap: 11, borderRadius: 16, paddingHorizontal: 11, paddingVertical: 9 },
  bossPic: { borderRadius: 24, borderWidth: 2, borderColor: '#fff' },
  bossHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bossName: { flex: 1, color: '#fff', fontFamily: FONT.black, fontSize: 16 },
  bossState: { color: '#fff', fontFamily: FONT.black, fontSize: 13 },
  bossDone: { color: '#7dffb2' },
  effects: { gap: 9 },
  sub: { color: colors.text, fontFamily: FONT.black, fontSize: 14, marginBottom: 8 },
  menuBtn: { backgroundColor: 'rgba(229,57,53,0.14)', borderWidth: 1.5, borderColor: colors.danger, borderRadius: 16, paddingVertical: 10, alignItems: 'center', marginBottom: 12 },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  menuText: { color: colors.danger, fontFamily: FONT.black, fontSize: 17 },
  menuSub: { color: colors.textDim, fontSize: 12, marginTop: 2 },
});
