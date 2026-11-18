import { useState } from 'react';
import { Glyph, ICON_COLOR, IconLabel, IconText } from '../components/Icons';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ActionChip, ChoiceDetail, ChoiceTitle, RichText, TagChip } from '../components/Chips';
import { FriendAvatar } from '../components/Friends';
import { MenuButton } from '../components/MenuButton';
import { CARD_RATIO, CardRow, CardTooltip, EmptyCard, MiniCard, OfferSheet } from '../components/OfferCard';
import { PackArt } from '../components/PackArt';
import { AppsSection, FriendsSection } from '../components/PhoneCollection';
import { OpenPack, PackModal } from '../components/PackModal';
import { getBalance } from '../game/balance';
import { CHANNEL_MAP, TAGS, TYPE_MAP, TYPES } from '../game/content';
import { perkLevel, unfollow, UPGRADES } from '../game/economy';
import { targetFor } from '../game/engine';
import { itemInfo } from '../game/items';
import {
  applyChoice,
  buyOffer,
  describeChange,
  describeChoice,
  offerCost,
  openPack,
  parsePerk,
  PACK_MAP,
  packCost,
  reorderApps,
  reorderFriends,
  refreshesLeft,
  reroll,
  rerollCost,
  sellValue,
  unfriend,
  unfriendValue,
  uninstallApp,
} from '../game/shop';
import { SaveData, ShopOffer, TagId } from '../game/types';
import { colors } from '../theme';

// Settings (difficulty, stats, privacy, abandon run) moved to components/SettingsPanel for the future main screen.

interface Props {
  save: SaveData;
  update: (next: SaveData) => void;
  onStart: () => void;
  onNewRun: () => void;
  onExit: () => void;
}

type Tab = 'shop' | 'friends' | 'apps' | 'algorithm';


export function HomeScreen({ save, update, onStart, onNewRun, onExit }: Props) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [tab, setTab] = useState<Tab>('shop');
  const [pack, setPack] = useState<OpenPack | null>(null);
  const [dragging, setDragging] = useState(false);
  const [offerOpen, setOfferOpen] = useState<string | null>(null);
  const [peek, setPeek] = useState<string | null>(null);
  const [itemPeek, setItemPeek] = useState<number | null>(null);
  const cardW = (width - 32 - 4 * 8) / 5; // one card slot (rows are sized for 5)
  const b = getBalance(save.difficulty);
  const shop = save.shop;

  const buyPack = (offerId: string) => {
    const res = openPack(save, offerId);
    if (!res) return;
    update(res.save);
    const offer = save.shop!.packs.find((p) => p.id === offerId)!;
    setPack({ id: offerId, pack: PACK_MAP[offer.packId], choices: res.choices, picksLeft: res.picks, taken: [] });
  };

  const pick = (choiceKey: string, replaceIndex?: number) => {
    if (!pack) return;
    const choice = pack.choices.find((c) => c.key === choiceKey)!;
    const next = applyChoice(save, choice, replaceIndex);
    update(next);
    const left = pack.picksLeft - 1;
    setPack({ ...pack, picksLeft: left, taken: [...pack.taken, choiceKey] });
  };

  const Offer = ({ o }: { o: ShopOffer }) => {
    const c = describeChoice(o.kind, o.key, save);
    const cost = offerCost(save, o);
    const can = !o.sold && cost !== null && save.dopamine >= cost;
    return (
      <View style={[styles.row, o.sold && { opacity: 0.45 }]}>
        {o.kind === 'friends' ? (
          <FriendAvatar id={o.key} size={40} showName={false} />
        ) : o.kind === 'phone' || o.kind === 'items' ? (
          <Glyph emoji={c.icon} size={30} />
        ) : null}
        <View style={{ flex: 1 }}>
          <ChoiceTitle kind={o.kind} keyId={o.key} fallback={c.title} level={o.kind === 'perk' ? perkLevel(save, parsePerk(o.key).tag, parsePerk(o.key).action) + 1 : undefined} />
          <ChoiceDetail
            kind={o.kind}
            keyId={o.key}
            fallback={c.description}
            stepPct={b.typeBias.stepPct}
            seeAmount={b.tagPerk.flatPerLevel}
            likeAmount={b.tagPerk.likeFlatPerLevel}
            change={o.sold ? null : describeChange(save, o.kind, o.key)}
          />
        </View>
        <Pressable disabled={!can} onPress={() => update(buyOffer(save, o.id))} style={[styles.buyBtn, !can && styles.buyBtnDisabled]} testID={`offer-${o.id}`}>
          <IconText style={styles.buyText}>{o.sold ? 'SOLD' : cost === null ? 'Full' : cost === 0 ? 'free' : `🧠 ${cost}`}</IconText>
        </Pressable>
      </View>
    );
  };

  return (
    <View style={styles.root}>
      <View style={[styles.top, { paddingTop: insets.top + 10 }]}>
        <View style={styles.header}>
          <View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <MenuButton onPress={onExit} />
              <Text style={styles.morning}>☀️ Morning · Day {save.day}</Text>
            </View>
            <IconText style={styles.balance} testID="balance">
              🧠 {save.dopamine}
            </IconText>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={styles.targetLabel}>Tonight’s target</Text>
            <IconText style={styles.target}>🧠 {targetFor(b, save.day)}</IconText>
          </View>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs} style={{ flexGrow: 0 }}>
          {(
            [
              ['shop', 'Shop'],
              ['friends', `Friends ${save.friends.length}`],
              ['apps', `Apps ${save.apps.length}`],
              ['algorithm', 'My algorithm'],
            ] as [Tab, string][]
          ).map(([id, label]) => (
            <Pressable key={id} onPress={() => setTab(id)} style={[styles.tab, tab === id && styles.tabActive]} testID={`tab-${id}`}>
              <Text style={[styles.tabText, tab === id && styles.tabTextActive]}>{label}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      <ScrollView scrollEnabled={!dragging} contentContainerStyle={[styles.content, { paddingBottom: 130 }]}>
        {tab === 'shop' && shop && (
          <>
            {/* Offers (refresh re-rolls offers and packs) */}
            <View style={styles.shopHeader}>
              <Text style={styles.section}>🛒 Offers</Text>
              <Pressable
                onPress={() => update(reroll(save))}
                disabled={save.dopamine < rerollCost(save) || refreshesLeft(save) <= 0}
                style={[styles.refreshBtn, (save.dopamine < rerollCost(save) || refreshesLeft(save) <= 0) && styles.buyBtnDisabled]}
                testID="reroll"
              >
                <IconText style={styles.refreshText}>{refreshesLeft(save) > 0 ? `🔄 Refresh · 🧠 ${rerollCost(save)}` : '🔄 Refresh used'}</IconText>
              </Pressable>
            </View>
            <View style={{ zIndex: 10 }}>
            <CardRow count={shop.offers.length}>
              {shop.offers.map((o) => {
                const cost = offerCost(save, o);
                return (
                  <MiniCard
                    key={o.id}
                    kind={o.kind}
                    keyId={o.key}
                    width={cardW}
                    price={o.sold ? undefined : cost === null ? 'Full' : `🧠 ${cost}`}
                    priceState={cost !== null && save.dopamine >= cost ? 'ok' : 'poor'}
                    dim={o.sold}
                    stamp={o.sold ? 'SOLD' : undefined}
                    onPress={() => setOfferOpen(o.id)}
                    onLongPress={() => setPeek(o.id)}
                    onPressOut={() => setPeek(null)}
                    testID={`offer-${o.id}`}
                  />
                );
              })}
            </CardRow>
            {peek && shop.offers.some((o) => o.id === peek) && (
              <CardTooltip
                offer={shop.offers.find((o) => o.id === peek)!}
                save={save}
                index={shop.offers.findIndex((o) => o.id === peek)}
                count={shop.offers.length}
                width={width - 32}
                top={cardW * CARD_RATIO + 18}
              />
            )}
            </View>
            {shop.offers.length === 0 && <Text style={styles.help}>Nothing left to offer.</Text>}

            <Text style={styles.section}>📦 Packs</Text>
            <CardRow count={shop.packs.length}>
              {shop.packs.map((p) => {
                const def = PACK_MAP[p.packId];
                const cost = packCost(save, def.id);
                return (
                  <PackArt
                    key={p.id}
                    def={def}
                    price={cost}
                    width={cardW}
                    state={p.sold ? 'sold' : save.dopamine >= cost ? 'buy' : 'poor'}
                    onPress={() => buyPack(p.id)}
                    testID={`pack-${p.id}`}
                  />
                );
              })}
            </CardRow>

            {/* Items you carry, as cards */}
            <View style={[styles.sectionRow]} testID="shop-bag">
              <IconLabel icon="bag" text="Items" size={18} weight="900" iconColor={ICON_COLOR.bag} />
              <Text style={styles.sectionCount}>
                {save.items.length}/{b.items.slots}
              </Text>
            </View>
            <View style={{ zIndex: 10 }}>
              <CardRow count={b.items.slots}>
                {Array.from({ length: b.items.slots }, (_, i) =>
                  save.items[i] ? (
                    <MiniCard
                      key={`${save.items[i]}-${i}`}
                      kind="items"
                      keyId={save.items[i]}
                      width={cardW}
                      onLongPress={() => setItemPeek(i)}
                      onPressOut={() => setItemPeek(null)}
                      testID={`bag-item-${i}`}
                    />
                  ) : (
                    <EmptyCard key={`empty-${i}`} width={cardW} label="empty" />
                  ),
                )}
              </CardRow>
              {itemPeek !== null && save.items[itemPeek] && (
                <CardTooltip
                  offer={{ id: `bag-${itemPeek}`, kind: 'items', key: save.items[itemPeek], sold: false }}
                  save={save}
                  index={itemPeek}
                  count={b.items.slots}
                  width={width - 32}
                  top={cardW * CARD_RATIO + 18}
                />
              )}
            </View>
            <RichText color={colors.textDim} size={12} text="Use items during the night from [icon:bag] on the post. Item packs and skipped nights fill these slots." />
          </>
        )}

        {tab === 'friends' && (
          <FriendsSection
            friends={save.friends}
            slots={b.friends.slots}
            unfriendValue={(id) => unfriendValue(save, id)}
            onUnfriend={(id) => update(unfriend(save, id))}
            onReorder={(order) => update(reorderFriends(save, order))}
            onDragStateChange={setDragging}
          />
        )}

        {tab === 'apps' && (
          <AppsSection
            apps={save.apps}
            slots={b.apps.slots}
            sellValue={(id) => sellValue(save, id)}
            onReorder={(order) => update(reorderApps(save, order))}
            onUninstall={(id) => update(uninstallApp(save, id))}
            onDragStateChange={setDragging}
          />
        )}

        {tab === 'algorithm' && (
          <>
            <Text style={styles.help}>Everything you’ve tuned so far. Get more from Algorithm tweaks and packs in the shop.</Text>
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
                <RichText key={t.id} size={14} text={`[type:${t.id}] frequency ${save.typeBias[t.id] > 0 ? '+' : '−'}${Math.round(Math.abs(save.typeBias[t.id]) * b.typeBias.stepPct * 100)}%`} />
              ))}
              {TYPES.every((t) => save.typeBias[t.id] === 0) && <Text style={styles.help}>Default feed.</Text>}
            </View>
            <Text style={styles.section}>🏷️ Perks</Text>
            <View style={styles.box}>
              {TAGS.flatMap((t) =>
                (['see', 'like'] as const)
                  .filter((a) => perkLevel(save, t.id, a) > 0)
                  .map((a) => (
                    <View key={`${t.id}-${a}`} style={styles.perkRow}>
                      <ActionChip action={a} small />
                      <TagChip tag={t.id} small />
                      <IconText style={styles.owned}>
                        Lv {perkLevel(save, t.id, a)} · +{perkLevel(save, t.id, a) * (a === 'see' ? b.tagPerk.flatPerLevel : b.tagPerk.likeFlatPerLevel)} 🧠
                      </IconText>
                    </View>
                  )),
              )}
              {TAGS.every((t) => save.tagPerks[t.id] === 0 && save.likePerks[t.id] === 0) && <Text style={styles.help}>No perks yet.</Text>}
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

      </ScrollView>

      <View style={[styles.startWrap, { paddingBottom: insets.bottom + 14 }]}>
        <Pressable style={styles.startBtn} onPress={onStart} testID="start-night">
          <Text style={styles.startText}>Continue to Night {save.day} ›</Text>
        </Pressable>
      </View>

      {shop && (
        <OfferSheet
          offer={shop.offers.find((o) => o.id === offerOpen) ?? null}
          save={save}
          cost={(() => {
            const o = shop.offers.find((x) => x.id === offerOpen);
            return o ? offerCost(save, o) : null;
          })()}
          onBuy={() => {
            update(buyOffer(save, offerOpen!));
            setOfferOpen(null);
          }}
          onClose={() => setOfferOpen(null)}
        />
      )}

      <PackModal
        open={pack}
        save={save}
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
  tabs: { flexDirection: 'row', gap: 5, marginTop: 10, marginBottom: 10 },
  tab: { paddingHorizontal: 9, paddingVertical: 7, borderRadius: 11, backgroundColor: colors.surface },
  tabActive: { backgroundColor: colors.accent2 },
  tabText: { color: colors.textDim, fontWeight: '800', fontSize: 13 },
  tabTextActive: { color: '#fff' },
  content: { padding: 16, gap: 10 },
  label: { color: colors.textDim, fontWeight: '800', fontSize: 12, marginTop: 4 },
  help: { color: colors.textDim, fontSize: 13, lineHeight: 18 },
  section: { color: colors.text, fontWeight: '900', fontSize: 18, marginTop: 10 },
  sectionRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  sectionCount: { color: colors.textDim, fontSize: 15, fontWeight: '700' },
  subSection: { color: colors.textDim, fontWeight: '800', fontSize: 13, marginTop: 6 },
  offersHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  reroll: { backgroundColor: colors.accent2, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12 },
  packs: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  bag: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, backgroundColor: colors.surface, borderRadius: 14, padding: 10 },
  bagTitle: { color: colors.text, fontWeight: '900' },
  bagItem: { color: colors.text, backgroundColor: colors.surface2, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3, fontWeight: '700', fontSize: 12 },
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
  perkRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  owned: { color: colors.text, fontSize: 13 },
  footer: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 },
  link: { color: colors.textDim, textDecorationLine: 'underline' },
  shopHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  refreshBtn: { backgroundColor: colors.accent2, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8 },
  refreshText: { color: '#fff', fontWeight: '900', fontSize: 13 },
  startWrap: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 12, backgroundColor: 'rgba(11,11,18,0.96)', flexDirection: 'row', gap: 10 },
  startBtn: { flex: 1, backgroundColor: colors.accent, borderRadius: 28, paddingVertical: 16, alignItems: 'center' },
  startText: { color: '#fff', fontWeight: '900', fontSize: 18 },
});
