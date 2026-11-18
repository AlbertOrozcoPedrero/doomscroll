import { useState } from 'react';
import { Alert, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppDetails } from '../components/AppDetails';
import { AppsDock } from '../components/AppsDock';
import { ChoiceTitle } from '../components/Chips';
import { FriendDetails, FriendsRow } from '../components/Friends';
import { OpenPack, PackModal } from '../components/PackModal';
import { Difficulty, DIFFICULTIES, getBalance } from '../game/balance';
import { CHANNEL_MAP, TAGS, TYPE_MAP, TYPES } from '../game/content';
import { unfollow, UPGRADES } from '../game/economy';
import { targetFor } from '../game/engine';
import {
  applyChoice,
  buyOffer,
  describeChoice,
  offerCost,
  openPack,
  PACK_MAP,
  packCost,
  reorderApps,
  reroll,
  rerollCost,
  sellValue,
  unfriend,
  unfriendValue,
  uninstallApp,
} from '../game/shop';
import { SaveData, ShopOffer, TagId } from '../game/types';
import { colors } from '../theme';

// CHANGEME: public URL of store/privacy-policy.md
export const PRIVACY_URL = 'https://example.com/doomscroll/privacy';

interface Props {
  save: SaveData;
  update: (next: SaveData) => void;
  onStart: () => void;
  onNewRun: () => void;
}

type Tab = 'shop' | 'owned' | 'settings';

const SECTION: Record<ShopOffer['kind'], string> = { phone: '📱 Phone', feed: '🎯 Feed', perk: '🏷️ Perks' };

export function HomeScreen({ save, update, onStart, onNewRun }: Props) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [tab, setTab] = useState<Tab>('shop');
  const [selectedApp, setSelectedApp] = useState<string | null>(null);
  const [selectedFriend, setSelectedFriend] = useState<string | null>(null);
  const [pack, setPack] = useState<OpenPack | null>(null);
  const b = getBalance(save.difficulty);
  const shop = save.shop;

  const confirmNewRun = () => {
    if (Platform.OS === 'web') return onNewRun();
    Alert.alert('Start a new run?', 'You lose this run’s dopamine, apps and upgrades. Best stats are kept.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'New run', style: 'destructive', onPress: onNewRun },
    ]);
  };

  const buyPack = (offerId: string) => {
    const res = openPack(save, offerId);
    if (!res) return;
    update(res.save);
    const offer = save.shop!.packs.find((p) => p.id === offerId)!;
    setPack({ pack: PACK_MAP[offer.packId], choices: res.choices, picksLeft: res.picks });
  };

  const pick = (choiceKey: string, replaceIndex?: number) => {
    if (!pack) return;
    const choice = pack.choices.find((c) => c.key === choiceKey)!;
    const next = applyChoice(save, choice, replaceIndex);
    update(next);
    const left = pack.picksLeft - 1;
    setPack(left > 0 ? { ...pack, picksLeft: left, choices: pack.choices.filter((c) => c.key !== choiceKey) } : null);
  };

  const Offer = ({ o }: { o: ShopOffer }) => {
    const c = describeChoice(o.kind, o.key, save);
    const cost = offerCost(save, o);
    const can = !o.sold && cost !== null && save.dopamine >= cost;
    return (
      <View style={[styles.row, o.sold && { opacity: 0.45 }]}>
        <Text style={styles.rowEmoji}>{c.icon}</Text>
        <View style={{ flex: 1 }}>
          <ChoiceTitle kind={o.kind} keyId={o.key} fallback={c.title} level={o.kind === 'perk' ? save.tagPerks[o.key as TagId] + 1 : undefined} />
          <Text style={styles.rowDesc}>{c.description}</Text>
        </View>
        <Pressable disabled={!can} onPress={() => update(buyOffer(save, o.id))} style={[styles.buyBtn, !can && styles.buyBtnDisabled]} testID={`offer-${o.id}`}>
          <Text style={styles.buyText}>{o.sold ? 'SOLD' : cost === 0 ? 'free' : `🧠 ${cost}`}</Text>
        </Pressable>
      </View>
    );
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
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={styles.targetLabel}>Tonight’s target</Text>
            <Text style={styles.target}>🧠 {targetFor(b, save.day)}</Text>
          </View>
        </View>
        <View style={styles.tabs}>
          {(
            [
              ['shop', '🛍️ Shop'],
              ['owned', '📱 My phone'],
              ['settings', '⚙️'],
            ] as [Tab, string][]
          ).map(([id, label]) => (
            <Pressable key={id} onPress={() => setTab(id)} style={[styles.tab, tab === id && styles.tabActive]} testID={`tab-${id}`}>
              <Text style={[styles.tabText, tab === id && styles.tabTextActive]}>{label}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 130 }]}>
        {/* Your phone: apps dock (order matters) + friends */}
        <Text style={styles.label}>📱 Apps · from promoted apps in your feed</Text>
        <AppsDock
          apps={save.apps}
          slots={b.apps.slots}
          width={width - 32}
          onReorder={(order) => update(reorderApps(save, order))}
          onPressApp={(id) => setSelectedApp(id === selectedApp ? null : id)}
          selected={selectedApp}
        />
        {selectedApp && save.apps.includes(selectedApp) && (
          <AppDetails
            id={selectedApp}
            position={save.apps.indexOf(selectedApp)}
            sellValue={sellValue(save, selectedApp)}
            onUninstall={() => {
              update(uninstallApp(save, selectedApp));
              setSelectedApp(null);
            }}
          />
        )}

        <Text style={styles.label}>🫂 Friends</Text>
        <FriendsRow friends={save.friends} slots={b.friends.slots} width={width - 32} selected={selectedFriend} onPress={(id) => setSelectedFriend(id === selectedFriend ? null : id)} />
        {selectedFriend && save.friends.includes(selectedFriend) && (
          <FriendDetails
            id={selectedFriend}
            unfriendValue={unfriendValue(save, selectedFriend)}
            onUnfriend={() => {
              update(unfriend(save, selectedFriend));
              setSelectedFriend(null);
            }}
          />
        )}

        {tab === 'shop' && shop && (
          <>
            <Text style={styles.section}>📦 Packs</Text>
            <View style={styles.packs}>
              {shop.packs.map((p) => {
                const def = PACK_MAP[p.packId];
                const cost = packCost(save, def.id);
                const can = !p.sold && save.dopamine >= cost;
                return (
                  <Pressable key={p.id} disabled={!can} onPress={() => buyPack(p.id)} style={[styles.pack, p.sold && { opacity: 0.4 }, def.kind === 'friends' && styles.packApps]} testID={`pack-${p.id}`}>
                    <Text style={styles.packIcon}>{def.icon}</Text>
                    <Text style={styles.packName}>{def.name}</Text>
                    <Text style={styles.packDesc}>
                      Pick {def.picks} of {def.size}
                    </Text>
                    <View style={[styles.packPrice, !can && styles.buyBtnDisabled]}>
                      <Text style={styles.buyText}>{p.sold ? 'OPENED' : `🧠 ${cost}`}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.offersHeader}>
              <Text style={styles.section}>Today’s offers</Text>
              <Pressable onPress={() => update(reroll(save))} disabled={save.dopamine < rerollCost(save)} style={[styles.reroll, save.dopamine < rerollCost(save) && styles.buyBtnDisabled]} testID="reroll">
                <Text style={styles.buyText}>🔄 Reroll · 🧠 {rerollCost(save)}</Text>
              </Pressable>
            </View>
            {(['phone', 'feed', 'perk'] as const).map((kind) => (
              <View key={kind} style={{ gap: 8 }}>
                <Text style={styles.subSection}>{SECTION[kind]}</Text>
                {shop.offers.filter((o) => o.kind === kind).map((o) => (
                  <Offer key={o.id} o={o} />
                ))}
                {shop.offers.filter((o) => o.kind === kind).length === 0 && <Text style={styles.help}>Nothing left to offer.</Text>}
              </View>
            ))}
          </>
        )}

        {tab === 'owned' && (
          <>
            <Text style={styles.section}>📱 Phone</Text>
            <View style={styles.box}>
              {UPGRADES.map((u) => (
                <Text key={u.id} style={styles.owned}>
                  {u.emoji} {u.name} Lv {save.upgrades[u.id]} · {u.describe(save.upgrades[u.id], b)}
                </Text>
              ))}
            </View>
            <Text style={styles.section}>🎯 Feed</Text>
            <View style={styles.box}>
              {TYPES.filter((t) => t.id !== 'ads' && save.typeBias[t.id] !== 0).map((t) => (
                <Text key={t.id} style={styles.owned}>
                  {t.icon} {t.label}: {save.typeBias[t.id] > 0 ? 'more' : 'less'} ×{Math.pow(b.typeBias.step, save.typeBias[t.id]).toFixed(2)}
                </Text>
              ))}
              {TYPES.every((t) => save.typeBias[t.id] === 0) && <Text style={styles.help}>Default feed.</Text>}
            </View>
            <Text style={styles.section}>🏷️ Perks</Text>
            <View style={styles.box}>
              {TAGS.filter((t) => save.tagPerks[t.id] > 0).map((t) => (
                <Text key={t.id} style={[styles.owned, { color: t.color }]}>
                  {t.label} Lv {save.tagPerks[t.id]} · +{save.tagPerks[t.id] * b.tagPerk.flatPerLevel} 🧠/post
                </Text>
              ))}
              {TAGS.every((t) => save.tagPerks[t.id] === 0) && <Text style={styles.help}>No perks yet.</Text>}
            </View>
            <Text style={styles.section}>➕ Following</Text>
            {save.followed.length === 0 && <Text style={styles.help}>Nobody yet. Follows come from upgrades.</Text>}
            {save.followed.map((id) => {
              const c = CHANNEL_MAP[id];
              if (!c) return null;
              return (
                <View key={id} style={styles.row}>
                  <Text style={styles.rowEmoji}>{c.avatar}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowName}>{c.handle}</Text>
                    <Text style={styles.rowDesc}>{TYPE_MAP[c.type].label}</Text>
                  </View>
                  <Pressable onPress={() => update(unfollow(save, id))} style={styles.buyBtn}>
                    <Text style={styles.buyText}>Unfollow</Text>
                  </Pressable>
                </View>
              );
            })}
          </>
        )}

        {tab === 'settings' && (
          <>
            <Text style={styles.section}>Difficulty</Text>
            {(Object.keys(DIFFICULTIES) as Difficulty[]).map((d) => (
              <Pressable key={d} onPress={() => update({ ...save, difficulty: d })} style={[styles.row, save.difficulty === d && styles.rowSelected]} testID={`difficulty-${d}`}>
                <Text style={styles.rowEmoji}>{save.difficulty === d ? '🔘' : '⚪'}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowName}>{DIFFICULTIES[d].label}</Text>
                  <Text style={styles.rowDesc}>{DIFFICULTIES[d].description}</Text>
                </View>
              </Pressable>
            ))}
            <Text style={styles.section}>Stats</Text>
            <View style={styles.box}>
              <Text style={styles.owned}>This run: {save.stats.nights} nights · {save.stats.postsSeen} posts · {save.stats.combos} combos</Text>
              <Text style={styles.owned}>
                Best run: {save.meta.bestDay} nights · best night 🧠 {save.meta.bestNight} · runs lost {save.meta.runs}
              </Text>
              <Text style={styles.owned}>Lifetime 🧠 {save.meta.lifetimeDopamine}</Text>
            </View>
            <View style={styles.footer}>
              <Pressable onPress={() => Linking.openURL(PRIVACY_URL)}>
                <Text style={styles.link}>Privacy policy</Text>
              </Pressable>
              <Pressable onPress={confirmNewRun} testID="reset-button">
                <Text style={[styles.link, { color: colors.danger }]}>Abandon run</Text>
              </Pressable>
            </View>
          </>
        )}
      </ScrollView>

      <View style={[styles.startWrap, { paddingBottom: insets.bottom + 14 }]}>
        <Pressable style={styles.startBtn} onPress={onStart} testID="start-night">
          <Text style={styles.startText}>🛏️ Go to bed · Night {save.day}</Text>
        </Pressable>
      </View>

      <PackModal
        open={pack}
        installed={save.friends}
        slots={b.friends.slots}
        onPick={(c, replaceIndex) => pick(c.key, replaceIndex)}
        onDone={() => setPack(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  top: { paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: colors.border },
  header: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  morning: { color: colors.textDim, fontWeight: '700' },
  balance: { color: colors.dopamine, fontSize: 36, fontWeight: '900', fontVariant: ['tabular-nums'] },
  targetLabel: { color: colors.textDim, fontSize: 12, fontWeight: '700' },
  target: { color: colors.text, fontSize: 22, fontWeight: '900', marginBottom: 4 },
  tabs: { flexDirection: 'row', gap: 6, marginTop: 10, marginBottom: 10 },
  tab: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, backgroundColor: colors.surface },
  tabActive: { backgroundColor: colors.accent2 },
  tabText: { color: colors.textDim, fontWeight: '800' },
  tabTextActive: { color: '#fff' },
  content: { padding: 16, gap: 10 },
  label: { color: colors.textDim, fontWeight: '800', fontSize: 12, marginTop: 4 },
  help: { color: colors.textDim, fontSize: 13, lineHeight: 18 },
  section: { color: colors.text, fontWeight: '900', fontSize: 18, marginTop: 10 },
  subSection: { color: colors.textDim, fontWeight: '800', fontSize: 13, marginTop: 6 },
  offersHeader: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  reroll: { backgroundColor: colors.accent2, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12 },
  packs: { flexDirection: 'row', gap: 8 },
  pack: { flex: 1, backgroundColor: colors.surface, borderRadius: 16, padding: 10, alignItems: 'center', gap: 4, borderWidth: 1.5, borderColor: colors.border },
  packApps: { borderColor: colors.accent },
  packIcon: { fontSize: 32 },
  packName: { color: colors.text, fontWeight: '900', fontSize: 13, textAlign: 'center' },
  packDesc: { color: colors.textDim, fontSize: 11 },
  packPrice: { backgroundColor: colors.accent, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4, marginTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: 16, padding: 12, gap: 10 },
  rowSelected: { borderWidth: 2, borderColor: colors.accent2 },
  rowEmoji: { fontSize: 26, width: 32, textAlign: 'center' },
  rowName: { color: colors.text, fontWeight: '800', fontSize: 15 },
  rowDesc: { color: colors.text, fontSize: 13, marginTop: 2 },
  buyBtn: { backgroundColor: colors.accent2, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 12, minWidth: 70, alignItems: 'center' },
  buyBtnDisabled: { backgroundColor: colors.surface2 },
  buyText: { color: '#fff', fontWeight: '800', fontVariant: ['tabular-nums'], fontSize: 13 },
  box: { backgroundColor: colors.surface, borderRadius: 16, padding: 14, gap: 6 },
  owned: { color: colors.text, fontSize: 13 },
  footer: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 },
  link: { color: colors.textDim, textDecorationLine: 'underline' },
  startWrap: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 12, backgroundColor: 'rgba(11,11,18,0.96)' },
  startBtn: { backgroundColor: colors.accent, borderRadius: 28, paddingVertical: 16, alignItems: 'center' },
  startText: { color: '#fff', fontWeight: '900', fontSize: 18 },
});
