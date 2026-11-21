import { useEffect, useState } from 'react';
import { ItemTile } from '../components/ItemTile';
import { runBalance } from '../game/locations';
import { Glyph, ICON_COLOR, IconLabel, IconText, UpgradeGlyph } from '../components/Icons';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ActionChip, ChoiceDetail, ChoiceTitle, RichText, TypeChip } from '../components/Chips';
import { FriendAvatar } from '../components/Friends';
import { CARD_RATIO, CardRow, CardTooltip, EmptyCard, MiniCard, OfferSheet } from '../components/OfferCard';
import { PackArt } from '../components/PackArt';
import { AppsSection, FriendsSection } from '../components/PhoneCollection';
import { OpenPack, PackModal } from '../components/PackModal';
import { getBalance } from '../game/balance';
import { CHANNEL_MAP, TYPE_MAP, TYPES } from '../game/content';
import { categoryLevel, UPGRADES, levelLabel, upgradeMaxLevel } from '../game/economy';
import { FollowingList } from '../components/Following';
import { ctxFromSave, followSlots, nightTarget } from '../game/engine';
import { itemInfo, itemStacks } from '../game/items';
import {
  applyChoice,
  buyOffer,
  describeChange,
  describeChoice,
  offerCost,
  openPack,
  parseCategory,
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
import { SaveData, ShopOffer } from '../game/types';
import { colors, short } from '../theme';
import { useRunStore } from '../state/runStore';
import { measureTarget, setTourScene, tourAllows, tourNotify, tourRef } from '../tour/tour';
import { flyItem, ItemFlyLayer } from '../components/ItemFly';

// Settings (difficulty, stats, privacy, abandon run) moved to components/SettingsPanel for the future main screen.

interface Props {
  save: SaveData;
  onStart: () => void;
  /** false while the morning animation still plays (the demo tour waits for it) */
  tourReady?: boolean;
}

type Tab = 'shop' | 'friends' | 'apps' | 'items' | 'algorithm';


export function HomeScreen({ save, onStart, tourReady = true }: Props) {
  const run = useRunStore.getState;
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [tab, setTab] = useState<Tab>('shop');
  // the open pack lives in the save (it survives closing the app)
  const pack = save.openPack ?? null;
  const [dragging, setDragging] = useState(false);
  const [offerOpen, setOfferOpen] = useState<string | null>(null);
  // the guided demo's shop steps
  useEffect(() => {
    setTourScene(tourReady ? 'shop' : 'other');
    return () => setTourScene('other');
  }, [tourReady]);
  const [peek, setPeek] = useState<string | null>(null);
  const [headerH, setHeaderH] = useState(140);
  const cardW = (width - 32 - 4 * 8) / 5; // one card slot (rows are sized for 5)
  const b = runBalance(save);
  const shop = save.shop;

  const buyPack = (offerId: string) => run().openPack(offerId);
  const pick = (choiceKey: string, replaceIndex?: number) => run().pickFromPack(choiceKey, replaceIndex);

  const Offer = ({ o }: { o: ShopOffer }) => {
    const c = describeChoice(o.kind, o.key, save);
    const cost = offerCost(save, o);
    const can = !o.sold && cost !== null && save.dopamine >= cost;
    return (
      <View style={[styles.row, o.sold && { opacity: 0.45 }]}>
        {o.kind === 'friends' ? (
          <FriendAvatar id={o.key} size={40} showName={false} />
        ) : o.kind === 'phone' ? (
          <UpgradeGlyph emoji={c.icon} size={30} />
        ) : o.kind === 'items' ? (
          <ItemTile itemKey={o.key} size={34} />
        ) : null}
        <View style={{ flex: 1 }}>
          <ChoiceTitle kind={o.kind} keyId={o.key} fallback={c.title} level={o.kind === 'category' ? categoryLevel(save, parseCategory(o.key).type, parseCategory(o.key).action) + 1 : undefined} />
          <ChoiceDetail
            kind={o.kind}
            keyId={o.key}
            fallback={c.description}
            stepPct={b.typeBias.stepPct}
            seeAmount={b.categoryPerk.seenPerLevel}
            likeAmount={b.categoryPerk.likePerLevel}
            change={o.sold ? null : describeChange(save, o.kind, o.key)}
          />
        </View>
        <Pressable disabled={!can} onPress={() => run().buyOffer(o.id)} style={[styles.buyBtn, !can && styles.buyBtnDisabled]} testID={`offer-${o.id}`}>
          <IconText style={styles.buyText}>{o.sold ? (o.kind === 'friends' ? 'SENT' : 'SOLD') : cost === null ? 'Full' : cost === 0 ? 'free' : `🧠 ${cost}`}</IconText>
        </Pressable>
      </View>
    );
  };

  return (
    <View style={styles.root}>
      <View style={[styles.top, { paddingTop: insets.top + 10 }]} onLayout={(e) => setHeaderH(e.nativeEvent.layout.height)}>
        <View style={styles.header}>
          <View>
            <IconText style={styles.morning}>☀️ Morning · Day {save.day}</IconText>
            <IconText style={styles.balance} testID="balance">
              🧠 {short(save.dopamine)}
            </IconText>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={styles.targetLabel}>Tonight’s target</Text>
            <IconText style={styles.target}>🧠 {short(nightTarget(save, save.day))}</IconText>
          </View>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs} style={{ flexGrow: 0 }}>
          {(
            [
              ['shop', 'Shop'],
              ['friends', `Friends ${save.friends.length}`],
              ['apps', `Apps ${save.apps.length}`],
              ['items', `Items ${save.items.length}`],
              ['algorithm', 'My algorithm'],
            ] as [Tab, string][]
          ).map(([id, label]) => (
            <Pressable key={id} onPress={() => {
              if (!tourAllows(`tab:${id}`)) return;
              setTab(id);
              tourNotify(`tab:${id}`);
            }} style={[styles.tab, tab === id && styles.tabActive]} ref={tourRef(`tab-${id}`)} testID={`tab-${id}`}>
              <Text style={[styles.tabText, tab === id && styles.tabTextActive]}>{label}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      <ScrollView scrollEnabled={!dragging} contentContainerStyle={[styles.content, { paddingBottom: 130 }]}>
        {tab === 'shop' && shop && (
          <>
            {/* Offers (refresh re-rolls offers and packs) */}
            <IconText style={styles.section}>🛒 Offers</IconText>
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
                    stamp={o.sold ? (o.kind === 'friends' ? 'SENT' : 'SOLD') : undefined}
                    onPress={() => {
                      setOfferOpen(o.id);
                      tourNotify('offer');
                    }}
                    onLongPress={() => setPeek(o.id)}
                    onPressOut={() => setPeek(null)}
                    testID={`offer-${o.id}`}
                  />
                );
              })}
            </CardRow>
            </View>
            {shop.offers.length === 0 && <Text style={styles.help}>Nothing left to offer.</Text>}

            <IconText style={styles.section}>📦 Packs</IconText>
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

          </>
        )}

        {tab === 'friends' && (
          <FriendsSection
            friends={save.friends}
            slots={b.friends.slots}
            unfriendValue={(id) => unfriendValue(save, id)}
            onUnfriend={(id) => run().unfriend(id)}
            onReorder={(order) => run().reorderFriends(order)}
            onDragStateChange={setDragging}
          />
        )}

        {tab === 'apps' && (
          <AppsSection
            apps={save.apps}
            slots={b.apps.slots}
            sellValue={(id) => sellValue(save, id)}
            onReorder={(order) => run().reorderApps(order)}
            onUninstall={(id) => run().uninstallApp(id)}
            onDragStateChange={setDragging}
          />
        )}

        {tab === 'items' && (
          <View style={{ gap: 8 }} testID="shop-bag">
            <RichText color={colors.textDim} size={13} text="Use items during the night from [icon:bag] on the post. You get them from item offers and packs, shares, likes, location events and skipped nights." />
            {save.items.length === 0 && <Text style={styles.help}>Your bag is empty.</Text>}
            {itemStacks(save.items).map(({ key, count, index }) => {
              const it = itemInfo(key);
              return (
                <View key={key} style={styles.row} testID={`bag-item-${index}`}>
                  <ItemTile itemKey={key} size={38} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.itemName}>
                      {it.name}
                      {count > 1 && <Text style={styles.itemCount}> ×{count}</Text>}
                    </Text>
                    <RichText text={it.description} size={13} />
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {tab === 'algorithm' && (
          <>
            <Text style={styles.help}>Everything you’ve tuned so far. Get more from Algorithm tweaks and packs in the shop.</Text>
            <IconText style={styles.section}>👤 Account</IconText>
            <View style={styles.box}>
              {UPGRADES.map((u) => (
                <View key={u.id} style={styles.perkRow}>
                  <UpgradeGlyph emoji={u.emoji} size={18} />
                  <RichText text={`${u.name} · ${levelLabel(save.upgrades[u.id], upgradeMaxLevel(u.id, b))} · ${u.describe(save.upgrades[u.id], b)}`} size={14} />
                </View>
              ))}
            </View>
            {/* feed tweaks are off for now: only listed if an old run has some */}
            {TYPES.some((t) => save.typeBias[t.id] !== 0) && (<>
            <IconText style={styles.section}>🎯 Feed</IconText>
            <View style={styles.box}>
              {TYPES.filter((t) => t.id !== 'ads' && save.typeBias[t.id] !== 0).map((t) => (
                <RichText key={t.id} size={14} text={`[type:${t.id}] frequency ${save.typeBias[t.id] > 0 ? '+' : '−'}${Math.round(Math.abs(save.typeBias[t.id]) * b.typeBias.stepPct * 100)}%`} />
              ))}
              {TYPES.every((t) => save.typeBias[t.id] === 0) && <Text style={styles.help}>Default feed.</Text>}
            </View>
            </>)}
            {/* category upgrades are off for now: only listed if an old run has some */}
            {TYPES.some((t) => categoryLevel(save, t.id, 'see') > 0 || categoryLevel(save, t.id, 'like') > 0) && (<>
            <IconText style={styles.section}>⬆️ Category upgrades</IconText>
            <View style={styles.box}>
              {TYPES.flatMap((t) =>
                (['see', 'like'] as const)
                  .filter((a) => categoryLevel(save, t.id, a) > 0)
                  .map((a) => (
                    <View key={`${t.id}-${a}`} style={styles.perkRow}>
                      <ActionChip action={a} small />
                      <TypeChip type={t.id} small />
                      <IconText style={styles.owned}>
                        Lvl {categoryLevel(save, t.id, a)} · +{categoryLevel(save, t.id, a) * (a === 'see' ? b.categoryPerk.seenPerLevel : b.categoryPerk.likePerLevel)} 🧠
                      </IconText>
                    </View>
                  )),
              )}
            </View>
            </>)}
            <View style={{ marginTop: 18 }}>
              <FollowingList accounts={save.followed} slots={followSlots(ctxFromSave(save))} />
            </View>
          </>
        )}

      </ScrollView>

      <View style={[styles.startWrap, { paddingBottom: insets.bottom + 14 }]}>
        {/* Refresh re-rolls the whole shop (offers and packs), so it sits with the global actions */}
        {tab === 'shop' && shop && (
          <Pressable
            onPress={() => run().reroll()}
            disabled={save.dopamine < rerollCost(save) || refreshesLeft(save) <= 0}
            style={[styles.refreshBtn, (save.dopamine < rerollCost(save) || refreshesLeft(save) <= 0) && styles.buyBtnDisabled]}
            testID="reroll"
          >
            <IconText style={styles.refreshText}>{refreshesLeft(save) <= 0 ? '🔄 used' : rerollCost(save) === 0 ? '🔄 free' : `🔄 🧠 ${rerollCost(save)}`}</IconText>
          </Pressable>
        )}
        <Pressable style={styles.startBtn} onPress={() => {
          tourNotify('startNight');
          onStart();
        }} ref={tourRef("start-night")} testID="start-night">
          <Text style={styles.startText}>Continue to Night {save.day} ›</Text>
        </Pressable>
      </View>

      {/* Hold-to-peek tooltip: fixed under the header, so your thumb never covers it */}
      {(() => {
        const o = peek && shop ? shop.offers.find((x) => x.id === peek) : null;
        const offer = o ?? null;
        if (!offer) return null;
        return (
          <View style={[styles.peek, { top: headerH + 8 }]} pointerEvents="none">
            <CardTooltip offer={offer} save={save} />
          </View>
        );
      })()}

      {shop && (
        <OfferSheet
          offer={shop.offers.find((o) => o.id === offerOpen) ?? null}
          save={save}
          cost={(() => {
            const o = shop.offers.find((x) => x.id === offerOpen);
            return o ? offerCost(save, o) : null;
          })()}
          onBuy={() => {
            // a bought item flies from its card into the Items tab (once the sheet is down)
            const o = shop.offers.find((x) => x.id === offerOpen);
            if (o?.kind === 'items') measureTarget([`offer-${o.id}`]).then((r) => flyItem(o.key, r, 260));
            run().buyOffer(offerOpen!);
            setOfferOpen(null);
            tourNotify('buy');
          }}
          onClose={() => {
            setOfferOpen(null);
            tourNotify('close');
          }}
        />
      )}

      <PackModal
        open={pack}
        save={save}
        installed={save.friends}
        slots={b.friends.slots}
        onPick={(c, replaceIndex) => pick(c.key, replaceIndex)}
        onDone={() => run().closePack()}
      />
      <ItemFlyLayer />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  itemName: { color: colors.text, fontWeight: '800', fontSize: 15 },
  itemCount: { color: colors.dopamine, fontWeight: '900' },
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
  peek: { position: 'absolute', left: 16, right: 16, zIndex: 50 },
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
  refreshBtn: { backgroundColor: colors.accent2, borderRadius: 28, paddingHorizontal: 16, justifyContent: 'center', alignItems: 'center' },
  refreshText: { color: '#fff', fontWeight: '900', fontSize: 15 },
  startWrap: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 12, backgroundColor: 'rgba(11,11,18,0.96)', flexDirection: 'row', gap: 10 },
  startBtn: { flex: 1, backgroundColor: colors.accent, borderRadius: 28, paddingVertical: 16, alignItems: 'center' },
  startText: { color: '#fff', fontWeight: '900', fontSize: 18 },
});
