import { useState } from 'react';
import { Alert, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Difficulty, DIFFICULTIES, getBalance } from '../game/balance';
import { CHANNEL_MAP, TAGS, TYPE_MAP, TYPES } from '../game/content';
import { tagPerkCost, typeBiasStepCost, UPGRADES, upgradeCost, upgradeMaxLevel } from '../game/economy';
import { SaveData, TagId, TypeId, UpgradeId } from '../game/types';
import { colors } from '../theme';

// CHANGEME: public URL of store/privacy-policy.md
export const PRIVACY_URL = 'https://example.com/doomscroll/privacy';

interface Props {
  save: SaveData;
  onBuy: (id: UpgradeId) => void;
  onBias: (type: TypeId, dir: 1 | -1) => void;
  onPerk: (tag: TagId) => void;
  onUnfollow: (channelId: string) => void;
  onDifficulty: (d: Difficulty) => void;
  onStart: () => void;
  onReset: () => void;
}

type Tab = 'phone' | 'feed' | 'perks' | 'settings';
const TABS: { id: Tab; label: string }[] = [
  { id: 'phone', label: '📱 Phone' },
  { id: 'feed', label: '🎯 Feed' },
  { id: 'perks', label: '🏷️ Perks' },
  { id: 'settings', label: '⚙️' },
];

function BuyButton({ label, enabled, onPress, testID }: { label: string; enabled: boolean; onPress: () => void; testID?: string }) {
  return (
    <Pressable disabled={!enabled} onPress={onPress} style={[styles.buyBtn, !enabled && styles.buyBtnDisabled]} testID={testID}>
      <Text style={styles.buyText}>{label}</Text>
    </Pressable>
  );
}

export function HomeScreen(p: Props) {
  const { save } = p;
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>('phone');
  const b = getBalance(save.difficulty);

  const confirmReset = () => {
    if (Platform.OS === 'web') return p.onReset();
    Alert.alert('Reset progress?', 'Deletes dopamine, upgrades, follows and stats.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Reset', style: 'destructive', onPress: p.onReset },
    ]);
  };

  return (
    <View style={styles.root}>
      <View style={[styles.top, { paddingTop: insets.top + 10 }]}>
        <View style={styles.header}>
          <View>
            <Text style={styles.morning}>☀️ Morning · Day {save.day}</Text>
            <Text style={styles.balance} testID="balance">
              🧠 {save.dopamine}
            </Text>
          </View>
          <Text style={styles.balanceSub}>spend it on tonight</Text>
        </View>
        <View style={styles.tabs}>
          {TABS.map((t) => (
            <Pressable key={t.id} onPress={() => setTab(t.id)} style={[styles.tab, tab === t.id && styles.tabActive]} testID={`tab-${t.id}`}>
              <Text style={[styles.tabText, tab === t.id && styles.tabTextActive]}>{t.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 130 }]}>
        {tab === 'phone' &&
          UPGRADES.map((u) => {
            const level = save.upgrades[u.id];
            const maxed = level >= upgradeMaxLevel(u.id, b);
            const cost = upgradeCost(u.id, level, b);
            return (
              <View key={u.id} style={styles.row}>
                <Text style={styles.rowEmoji}>{u.emoji}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowName}>
                    {u.name} <Text style={styles.rowLevel}>Lv {level}</Text>
                  </Text>
                  <Text style={styles.rowDesc}>{u.describe(level, b)}</Text>
                  {!maxed && <Text style={styles.rowNext}>Next: {u.describe(level + 1, b)}</Text>}
                </View>
                <BuyButton label={maxed ? 'MAX' : `🧠 ${cost}`} enabled={!maxed && save.dopamine >= cost} onPress={() => p.onBuy(u.id)} testID={`buy-${u.id}`} />
              </View>
            );
          })}

        {tab === 'feed' && (
          <>
            <Text style={styles.help}>Tune your algorithm. Showing more of one type makes its combos easier to chain. Moving back toward normal is free. To see fewer ads, get 🛡️ Ad Blocker in the Phone tab.</Text>
            {TYPES.filter((t) => t.id !== 'ads').map((t) => {
              const level = save.typeBias[t.id];
              const lessCost = typeBiasStepCost(save, t.id, -1);
              const moreCost = typeBiasStepCost(save, t.id, 1);
              const reported = save.reportWeights[t.id] < 0.95;
              return (
                <View key={t.id} style={styles.row}>
                  <Text style={styles.rowEmoji}>{t.icon}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowName}>{t.label}</Text>
                    <Text style={styles.rowDesc}>
                      {level === 0 ? 'Normal' : level > 0 ? `Show more ×${Math.pow(b.typeBias.step, level).toFixed(2)}` : `Show less ×${Math.pow(b.typeBias.step, level).toFixed(2)}`}
                      {reported ? `  ·  🚩 ${Math.round(save.reportWeights[t.id] * 100)}%` : ''}
                    </Text>
                  </View>
                  <BuyButton
                    label={lessCost === null ? '—' : lessCost === 0 ? '− free' : `− ${lessCost}`}
                    enabled={lessCost !== null && save.dopamine >= lessCost}
                    onPress={() => p.onBias(t.id, -1)}
                    testID={`less-${t.id}`}
                  />
                  <Text style={styles.biasLevel}>{level > 0 ? `+${level}` : level}</Text>
                  <BuyButton
                    label={moreCost === null ? '—' : moreCost === 0 ? '+ free' : `+ ${moreCost}`}
                    enabled={moreCost !== null && save.dopamine >= moreCost}
                    onPress={() => p.onBias(t.id, 1)}
                    testID={`more-${t.id}`}
                  />
                </View>
              );
            })}
            <Text style={styles.section}>Following</Text>
            {save.followed.length === 0 && <Text style={styles.help}>Follow channels at night with ➕. Their posts show up more often.</Text>}
            {save.followed.map((id) => {
              const c = CHANNEL_MAP[id];
              if (!c) return null;
              return (
                <View key={id} style={styles.row}>
                  <Text style={styles.rowEmoji}>{c.avatar}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowName}>{c.handle}</Text>
                    <Text style={styles.rowDesc}>
                      {TYPE_MAP[c.type].icon} {TYPE_MAP[c.type].label} · {c.signatureTags.map((t) => `#${t}`).join(' ')}
                    </Text>
                  </View>
                  <BuyButton label="Unfollow" enabled onPress={() => p.onUnfollow(id)} />
                </View>
              );
            })}
          </>
        )}

        {tab === 'perks' && (
          <>
            <Text style={styles.help}>Each level adds +{b.tagPerk.flatPerLevel} 🧠 every time you see a post with that tag.</Text>
            {TAGS.map((t) => {
              const level = save.tagPerks[t.id];
              const maxed = level >= b.tagPerk.maxLevel;
              const cost = tagPerkCost(level, b);
              return (
                <View key={t.id} style={styles.row}>
                  <Text style={[styles.tagName, { color: t.color }]}>{t.label}</Text>
                  <Text style={[styles.rowDesc, { flex: 1 }]}>
                    Lv {level} · +{level * b.tagPerk.flatPerLevel} 🧠/post
                  </Text>
                  <BuyButton label={maxed ? 'MAX' : `🧠 ${cost}`} enabled={!maxed && save.dopamine >= cost} onPress={() => p.onPerk(t.id)} testID={`perk-${t.id}`} />
                </View>
              );
            })}
          </>
        )}

        {tab === 'settings' && (
          <>
            <Text style={styles.section}>Difficulty</Text>
            {(Object.keys(DIFFICULTIES) as Difficulty[]).map((d) => (
              <Pressable key={d} onPress={() => p.onDifficulty(d)} style={[styles.row, save.difficulty === d && styles.rowSelected]} testID={`difficulty-${d}`}>
                <Text style={styles.rowEmoji}>{save.difficulty === d ? '🔘' : '⚪'}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowName}>{DIFFICULTIES[d].label}</Text>
                  <Text style={styles.rowDesc}>{DIFFICULTIES[d].description}</Text>
                </View>
              </Pressable>
            ))}
            <Text style={styles.section}>Stats</Text>
            <View style={styles.stats}>
              <Text style={styles.stat}>Nights: {save.stats.nights} · best night 🧠 {save.stats.bestNight}</Text>
              <Text style={styles.stat}>Posts seen: {save.stats.postsSeen} · combos hit: {save.stats.combos}</Text>
              <Text style={styles.stat}>
                Likes {save.stats.likes} · reports {save.stats.reports} · follows {save.stats.follows} · saves {save.stats.saves}
              </Text>
              <Text style={styles.stat}>
                Fell asleep {save.stats.fellAsleep}× · phone died {save.stats.phoneDied}× · lifetime 🧠 {save.lifetimeDopamine}
              </Text>
            </View>
            <View style={styles.footer}>
              <Pressable onPress={() => Linking.openURL(PRIVACY_URL)}>
                <Text style={styles.link}>Privacy policy</Text>
              </Pressable>
              <Pressable onPress={confirmReset} testID="reset-button">
                <Text style={[styles.link, { color: colors.danger }]}>Reset progress</Text>
              </Pressable>
            </View>
          </>
        )}
      </ScrollView>

      <View style={[styles.startWrap, { paddingBottom: insets.bottom + 14 }]}>
        <Pressable style={styles.startBtn} onPress={p.onStart} testID="start-night">
          <Text style={styles.startText}>🛏️ Go to bed · Night {save.day}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  top: { paddingHorizontal: 16, backgroundColor: colors.bg, borderBottomWidth: 1, borderBottomColor: colors.border },
  header: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  morning: { color: colors.textDim, fontWeight: '700' },
  balance: { color: colors.dopamine, fontSize: 38, fontWeight: '900', fontVariant: ['tabular-nums'] },
  balanceSub: { color: colors.textDim, marginBottom: 8 },
  tabs: { flexDirection: 'row', gap: 6, marginTop: 10, marginBottom: 10 },
  tab: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, backgroundColor: colors.surface },
  tabActive: { backgroundColor: colors.accent2 },
  tabText: { color: colors.textDim, fontWeight: '800' },
  tabTextActive: { color: '#fff' },
  content: { padding: 16, gap: 10 },
  help: { color: colors.textDim, fontSize: 13, lineHeight: 18 },
  section: { color: colors.text, fontWeight: '800', fontSize: 17, marginTop: 12 },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: 16, padding: 12, gap: 10 },
  rowSelected: { borderWidth: 2, borderColor: colors.accent2 },
  rowEmoji: { fontSize: 26 },
  rowName: { color: colors.text, fontWeight: '800', fontSize: 15 },
  rowLevel: { color: colors.textDim, fontWeight: '600', fontSize: 13 },
  rowDesc: { color: colors.text, fontSize: 13, marginTop: 2 },
  rowNext: { color: colors.textDim, fontSize: 12, marginTop: 1 },
  tagName: { fontWeight: '900', fontSize: 15, width: 110 },
  biasLevel: { color: colors.text, fontWeight: '900', width: 26, textAlign: 'center' },
  buyBtn: { backgroundColor: colors.accent2, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 12, minWidth: 64, alignItems: 'center' },
  buyBtnDisabled: { backgroundColor: colors.surface2 },
  buyText: { color: '#fff', fontWeight: '800', fontVariant: ['tabular-nums'], fontSize: 13 },
  stats: { backgroundColor: colors.surface, borderRadius: 16, padding: 14, gap: 6 },
  stat: { color: colors.textDim },
  footer: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 },
  link: { color: colors.textDim, textDecorationLine: 'underline' },
  startWrap: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 12, backgroundColor: 'rgba(11,11,18,0.96)' },
  startBtn: { backgroundColor: colors.accent, borderRadius: 28, paddingVertical: 16, alignItems: 'center' },
  startText: { color: '#fff', fontWeight: '900', fontSize: 18 },
});
