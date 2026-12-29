/**
 * The shop's stage 1: a social app's discover screen, in dark mode (later: the phone's light / dark setting).
 *
 *  - top: your bar (LoadoutBar, the same as at night): the friends you follow and your objects, in one line. Tap one:
 *    what it does. Drag one sideways to sort; drag it onto Sell, under the bar, to sell it for half its price
 *  - "Suggested for you" (Balatro's two card slots): two cards, each a friend (a big face, its border its rarity colour,
 *    the @name, Follow) or an object (a light shop look: the picture, its name, Buy). Tap a card: what it does.
 *    When the next batch of posts has a boss, its card comes first, in its own colour, BOSS where the others have their button.
 *  - "Amazin' offer": one row that scrolls sideways, its cards the size of a suggestion: the voucher (a ticket in its own colour: an
 *    account upgrade and what it does; one a round, a new one after its boss), then two packs (foil packets:
 *    Open buys one and opens it at once, ObjectPackScreen; an opened one leaves the row).
 *  - footer: Refresh (new suggestions and new packs; the voucher stays; pulling the page down past the mark does the same, for the same price), then Continue, full width, with the boss's face if it's next; your clout is top right, as everywhere (with balance
 *    `gift.on`: a new message from the girl of the day, on to the Gift, her chat, and from there to the night)
 *
 * `StageTabs` (① Friends · ② Gift · ③ Shop) sits on top of the old shop grid, to come back here.
 */
import { ComponentProps, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { runBalance } from '../game/locations';
import { FRIEND_MAP, FriendDef, friendHandle, friendIn, friendSellValue, friendOf } from '../game/friends';
import { buyFriendWhy, buyObjectWhy, friendCost, newSetCost, objectCost, suggestions } from '../game/friendShop';
import { friendLines, friendTextNow, morningFacts, withObjectNow } from '../game/currently';
import { UPGRADES } from '../game/economy';
import { currentVoucher, offerCost } from '../game/shop';
import { BOSS_MAP } from '../game/bosses';
import { bossFor } from '../game/run';
import { ctxFromSave } from '../game/engine';
import { BossPic } from './BossPic';
import { OBJECT_MAP, objectLabel, objectSellValue } from '../game/objects';
import { BossId, Buzz, ObjectPackKind, SaveData, ShopStage, UpgradeId } from '../game/types';
import { BarKind, LIFT_MS, playFx, Rect, setAway, Spot, useFx } from '../state/fx';
import { RARITY } from '../theme';
import { FONT, INK, OutlinedText } from './AnimeText';
import { Clout } from './Icons';
import { PackPic, VoucherPic } from './ShopPics';
import { Backdrop, S, sticker, StickerButton } from './Sticker';
import { Anchor, Popover, tapAnchor, ViewRef } from './Popover';
import { BOSS_COLOR, BossTip, ItemTip } from './Tip';
import { Face } from './GirlFace';
import { CloutSpot, EARS_TOP, hasEars, STATUS_H, StatusRow, statusTop } from './CloutSpot';
import { STORE_PIC, StorePic } from './ItemPic';
import { LoadoutBar } from './LoadoutBar';
import { Burnable } from './Burnable';
import { giftGirl, giftUnread } from '../game/giftShop';
import { applyOwned, applyOwnedWhy, buyObjectPackWhy, objectPackCost, PACK_KINDS, packKind, packSize, packText, objectTexts } from '../game/objectPack';

export function StageTabs({ stage, onStage }: { stage: ShopStage; onStage: (s: ShopStage) => void }) {
  const tab = (id: ShopStage, label: string) => (
    <Pressable key={id} onPress={() => onStage(id)} style={[styles.tab, stage === id && styles.tabOn]} testID={`stage-${id}`} accessibilityState={{ selected: stage === id }}>
      <Text style={[styles.tabText, stage === id && styles.tabTextOn]}>{label}</Text>
    </Pressable>
  );
  return <View style={styles.tabs}>{[tab('friends', '① Friends'), tab('gift', '② Gift'), tab('shop', '③ Shop')]}</View>;
}

/** the app's dark palette (one place, for when the light theme comes) */
export const C = {
  bgTop: '#2a1650',
  bg: '#0f0b19',
  card: '#1c1828',
  text: '#ffffff',
  dim: '#a7a0bd',
  line: '#2c2740',
  empty: '#4a4363',
  gold: '#ffd23f',
};
export const GRADIENT = ['#ff3d7f', '#a855f7'] as const;

export const CARD_W = 148;
export const CARD_H = 186;
/** the space over and under a row of cards */
const ROW_TOP = 4;
const ROW_BOTTOM = 9;
const ROW_GAP = 15;

/** The main button, with its own content (Night, Wake up) */
export function GradientButton({ children, onPress, style, disabled, testID, label }: { children: React.ReactNode; onPress: () => void; style?: object; disabled?: boolean; testID?: string; label?: string }) {
  return (
    <StickerButton onPress={onPress} testID={testID} accessibilityLabel={label} style={style} disabled={disabled}>
      {children}
    </StickerButton>
  );
}

const ANIMATE = process.env.NODE_ENV !== 'test';
/** Does `go` with where a card is on screen (for what flies out of it; no animations: at once) */
const from = (ref: React.RefObject<ViewRef | null>, go: (at: Rect | null) => void) => (useFx.getState().on ? tapAnchor(ref, (a) => go(a.w > 0 ? a : null)) : go(null));
/** the picture on a suggestion's card */
const picSpot = (r: Rect | null): Spot | null => r && { x: r.x + r.w / 2, y: r.y + 13 + STORE_PIC / 2, size: STORE_PIC };

/** A friend's card: the face (its border is the rarity), the @name, Follow at the bottom. Tap it: what it does (a tooltip). `gone`: followed, its face has left it */
function FriendTicket({ friend: f, buzz, cost, why, gone, onAdd, onTip }: { friend: FriendDef; buzz?: Buzz; /** (none: it's yours for the pack's price) */ cost?: number; why: string | null; gone?: boolean; onAdd: (at: Rect | null) => void; onTip: (a: Anchor) => void }) {
  const ref = useRef<ViewRef>(null);
  return (
    <Pressable
      ref={ref}
      style={styles.card}
      onPress={() => tapAnchor(ref, onTip)}
      testID={gone ? undefined : `friend-offer-${f.id}`}
      accessibilityLabel={`${friendHandle(f)}, ${RARITY[f.rarity].label}`}
      accessibilityHint="Shows what this friend does"
    >
      <StorePic id={f.id} buzz={buzz} style={[styles.pic, gone && { opacity: 0 }]} />
      <Text style={styles.handle} numberOfLines={1}>{friendHandle(f)}</Text>
      <View style={{ flex: 1 }} />
      <StickerButton size="xs" onPress={() => from(ref, onAdd)} disabled={!!why} style={styles.cardBtn} testID={gone ? undefined : `add-${f.id}`} accessibilityLabel={`Follow ${friendHandle(f)}`}>
        <Text style={styles.cardBtnText}>{why === 'No room: sell a friend' ? 'Full' : 'Follow'}</Text>
        {cost !== undefined && <Clout size={15} />}
        {cost !== undefined && <Text style={styles.cardBtnText}>{cost}</Text>}
      </StickerButton>
    </Pressable>
  );
}

/** A friend suggested in the shop */
function FriendCard({ save, offerId, gone, onAdd, onTip }: { save: SaveData; offerId: string; gone?: boolean; onAdd: (id: string, at: Rect | null) => void; onTip: (a: Anchor) => void }) {
  const o = save.shop!.friends!.find((x) => x.id === offerId)!;
  return <FriendTicket friend={FRIEND_MAP[o.friend]} buzz={o.buzz} cost={friendCost(save, o.friend, o.buzz)} why={buyFriendWhy(save, o.id)} gone={gone} onAdd={(at) => onAdd(o.id, at)} onTip={onTip} />;
}

/** An object on offer, in a light shop look: the picture (border: its tier), its name and Buy. Tap it: what it does. */
function ObjectCard({ save, offerId, gone, onBuy, onTip }: { save: SaveData; offerId: string; gone?: boolean; onBuy: (id: string, at: Rect | null) => void; onTip: (a: Anchor) => void }) {
  const ref = useRef<ViewRef>(null);
  const o = save.shop!.objects!.find((x) => x.id === offerId)!;
  const obj = OBJECT_MAP[o.object];
  const why = buyObjectWhy(save, o.id);
  const cost = objectCost(save, o.object);
  return (
    <Pressable
      ref={ref}
      style={[styles.card, styles.objCard]}
      onPress={() => tapAnchor(ref, onTip)}
      testID={gone ? undefined : `object-offer-${o.object}`}
      accessibilityLabel={`${objectLabel(obj)}, ${RARITY[obj.tier].label}`}
      accessibilityHint="Shows what this object does"
    >
      <StorePic id={obj.id} style={[styles.pic, gone && { opacity: 0 }]} />
      <Text style={[styles.handle, styles.objText]} numberOfLines={1}>{objectLabel(obj)}</Text>
      <View style={{ flex: 1 }} />
      <StickerButton kind="gold" size="xs" onPress={() => from(ref, (at) => onBuy(o.id, at))} disabled={!!why} style={styles.cardBtn} testID={gone ? undefined : `buy-${o.object}`} accessibilityLabel={`Buy ${objectLabel(obj)}`}>
        <Text style={[styles.cardBtnText, styles.objText]}>{why === 'No room: sell an object' ? 'Full' : 'Buy'}</Text>
        <Clout size={15} />
        <Text style={[styles.cardBtnText, styles.objText]}>{cost}</Text>
      </StickerButton>
    </Pressable>
  );
}

/** The boss of the next batch of posts: a card like the others, in its colour, with nothing to buy. Tap it: what it does. */
function BossCard({ id, onTip }: { id: BossId; onTip: (a: Anchor) => void }) {
  const ref = useRef<ViewRef>(null);
  const boss = BOSS_MAP[id];
  return (
    <Pressable ref={ref} style={[styles.card, { backgroundColor: BOSS_COLOR[boss.tier] }]} onPress={() => tapAnchor(ref, onTip)} testID="boss-ahead" accessibilityLabel={`Boss: ${boss.name}`} accessibilityHint="Shows what this boss does">
      <View style={[styles.bossPic, styles.pic]}>
        <BossPic id={id} size={STORE_PIC - 6} />
      </View>
      <Text style={styles.handle} numberOfLines={1}>{boss.name}</Text>
      <View style={{ flex: 1 }} />
      <View style={styles.bossTag}>
        <Text style={styles.bossWord}>BOSS</Text>
      </View>
    </Pressable>
  );
}

/** A card you just bought: it burns where it is as its picture flies off, then the other one slides over */
function Burnt({ onGone, children }: { onGone: () => void; children: React.ReactNode }) {
  const [burning, setBurning] = useState(false);
  const shut = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const t = setTimeout(() => setBurning(true), LIFT_MS);
    return () => {
      clearTimeout(t);
      shut.stopAnimation();
    };
  }, [shut]);
  const close = () => Animated.timing(shut, { toValue: 1, duration: 220, easing: Easing.inOut(Easing.quad), useNativeDriver: false }).start(({ finished }) => finished && onGone());
  return (
    <Animated.View pointerEvents="none" aria-hidden style={{ height: CARD_H, width: shut.interpolate({ inputRange: [0, 1], outputRange: [CARD_W, 0] }), marginRight: shut.interpolate({ inputRange: [0, 1], outputRange: [0, -ROW_GAP] }) }} testID="card-burning">
      <Burnable width={CARD_W} height={CARD_H} burning={burning} onDone={close}>{children}</Burnable>
    </Animated.View>
  );
}

/** each voucher's own colour, its picture's: the one under it never looks the same */
const VOUCHER_COLOR: Record<UpgradeId, string> = { likes: '#ff9dbb', coffee: '#c9b3ff', foresee: '#8fdcff', vip: S.gold, scout: '#9ff0b4' };
const VOUCHER_PIC = 50;
/** A voucher: a ticket the size of a card, in its colour: what it does, and its stub (`children`: the button on it) */
export function VoucherFace({ id, text, children }: { id: string; text: string; children?: React.ReactNode }) {
  const u = UPGRADES.find((x) => x.id === id)!;
  return (
    <View style={[styles.card, { backgroundColor: VOUCHER_COLOR[u.id] }]}>
      <Text style={styles.voucherWord}>VOUCHER</Text>
      <VoucherPic id={u.id} size={VOUCHER_PIC} radius={12} style={styles.voucherPic} />
      <Text style={styles.voucherName} numberOfLines={1}>{u.name}</Text>
      <Text style={styles.voucherText} testID="voucher-text">{text}</Text>
      <View style={{ flex: 1 }} />
      {/* its stub: a dashed line between two notches */}
      <View style={styles.stub}>
        <View style={styles.stubLine} />
        <View style={[styles.notch, { left: -11 }]} />
        <View style={[styles.notch, { right: -11 }]} />
        {children ?? <View style={styles.stubBlank} />}
      </View>
    </View>
  );
}
export const voucherText = (save: SaveData, id: string) => UPGRADES.find((x) => x.id === id)!.describe(save.upgrades[UPGRADES.find((x) => x.id === id)!.id] + 1, runBalance(save));

/** The voucher on offer, with Buy on its stub */
function VoucherTicket({ save, onBuy }: { save: SaveData; onBuy: (id: string, at: Rect | null) => void }) {
  const ref = useRef<ViewRef>(null);
  const o = currentVoucher(save);
  if (!o)
    return (
      <View style={[styles.card, styles.voucherNone]} testID="voucher-none">
        <Text style={styles.voucherNoneText}>New voucher after the boss</Text>
      </View>
    );
  const cost = offerCost(save, o);
  const u = UPGRADES.find((x) => x.id === o.key)!;
  return (
    <View ref={ref} collapsable={false} testID={`voucher-offer-${o.key}`}>
      <VoucherFace id={o.key} text={voucherText(save, o.key)}>
        <StickerButton kind="dark" size="xs" onPress={() => from(ref, (at) => onBuy(o.id, at))} disabled={cost === null || save.clout < cost} style={styles.cardBtn} testID={`buy-voucher-${o.key}`} accessibilityLabel={`Buy ${u.name}`}>
          <Text style={styles.cardBtnText}>Buy</Text>
          <Clout size={15} />
          <Text style={styles.cardBtnText}>{cost ?? ''}</Text>
        </StickerButton>
      </VoucherFace>
    </View>
  );
}

/** A pack: a foil packet with its kind's picture (not an object: it never goes to your bar), "1/3" (`children`: its button) */
export function PackFace({ kind: k, count, children }: { kind: ObjectPackKind; count: string; children?: React.ReactNode }) {
  const kind = PACK_KINDS[k];
  return (
    <View style={[styles.card, styles.packCard]}>
      <View style={StyleSheet.absoluteFill}>
        <PackPic kind={k} width={CARD_W - 6} height={CARD_H - 6} />
      </View>
      <LinearGradient colors={['rgba(16,8,34,0)', 'rgba(16,8,34,0.72)', 'rgba(16,8,34,0.9)']} locations={[0, 0.3, 0.55]} style={styles.packShade} />
      <View style={styles.packTop}>
        <Text style={styles.packWord}>{kind.name.toUpperCase()}</Text>
      </View>
      <View style={{ flex: 1 }} />
      <Text style={styles.packCount}>{count}</Text>
      <Text style={styles.packLine}>{packText(k, count.replace('/', ' of '))}</Text>
      {children}
    </View>
  );
}

/** A pack on offer, with Open */
function PackCard({ save, offerId, onOpen }: { save: SaveData; offerId: string; onOpen: (id: string, at: Rect | null) => void }) {
  const ref = useRef<ViewRef>(null);
  const o = save.shop!.objectPacks!.find((x) => x.id === offerId)!;
  const s = packSize(o.size, runBalance(save));
  const why = buyObjectPackWhy(save, o.id);
  const kind = PACK_KINDS[packKind(o)];
  return (
    <View ref={ref} collapsable={false} testID={`object-pack-offer-${o.size}`}>
      <PackFace kind={packKind(o)} count={`${s.picks}/${s.objects}`}>
      <StickerButton kind="dark" size="xs" onPress={() => from(ref, (at) => onOpen(o.id, at))} disabled={!!why} style={styles.cardBtn} testID={`open-pack-${o.id}`} accessibilityLabel={`Open the ${kind.name}, ${s.picks} of ${s.objects}`}>
        <Text style={styles.cardBtnText}>Open</Text>
        <Clout size={15} />
        <Text style={styles.cardBtnText}>{objectPackCost(save, o.size, o.kind)}</Text>
      </StickerButton>
      </PackFace>
    </View>
  );
}

/** Using your own objects where no post is picked (the shop, a pack of friends or posts): the ones that need none, by a tap or a drag */
export const useOwn = (save: SaveData, use: (index: number) => void) => ({
  objectWhy: (_id: string, i: number) => applyOwnedWhy(save, i, []),
  onUseObject: (i: number) => {
    if (applyOwnedWhy(save, i, [])) return false;
    const after = applyOwned(save, i, []);
    use(i);
    if (after.handLevels !== save.handLevels) playFx({ kind: 'levels', before: save, after });
  },
  dragUsable: true,
});

/** Your bar at the top of the shop and of an open pack, in the same place in both: tap one for what it does, drag to sort or to sell */
export function ShopBar({ save, onSell, onSellObject, ...bar }: { save: SaveData; onSell?: (index: number) => void; onSellObject?: (index: number) => void } & Pick<ComponentProps<typeof LoadoutBar>, 'onMoveFriend' | 'onMoveObject' | 'objectWhy' | 'objectOff' | 'onUseObject' | 'onCarry' | 'onDropOn' | 'useLabel' | 'dragUsable' | 'where'>) {
  const insets = useSafeAreaInsets();
  const b = runBalance(save);
  const objects = (save.objects ?? []).filter((id) => OBJECT_MAP[id]);
  const ears = hasEars(insets.top);
  const labels = (
    <View style={styles.barLabels}>
      <Text style={styles.label}>Following {save.friends.filter(friendOf).length}/{b.friends.slots}</Text>
      <Text style={styles.label}>Objects {objects.length}/{b.objects.slots}</Text>
    </View>
  );
  return (
    <View style={[styles.barWrap, { paddingTop: statusTop(insets.top) }]} testID="friend-shop-bar">
      {/* your clout, top right as on every screen; beside it how full your bar is (beside a notch there's no room: under it) */}
      <StatusRow topInset={insets.top} style={styles.status}>
        {ears ? <View /> : labels}
        <CloutSpot value={save.clout} />
      </StatusRow>
      {ears && <View style={{ marginTop: Math.max(0, insets.top - EARS_TOP - STATUS_H), marginBottom: 7 }}>{labels}</View>}
      <LoadoutBar
        friends={save.friends}
        grown={save.grown}
        save={save}
        objects={objects}
        friendSlots={b.friends.slots}
        objectSlots={b.objects.slots}
        onSellFriend={onSell}
        onSellObject={onSellObject}
        friendSellValue={(id) => friendSellValue(friendIn(save, id)!, b, save.grown)}
        objectSellValue={(id) => objectSellValue(OBJECT_MAP[id], b)}
        {...bar}
      />
    </View>
  );
}

interface Props {
  save: SaveData;
  onAdd: (offerId: string) => void;
  onSell: (index: number) => void;
  onNewSet: () => void;
  onBuyObject?: (offerId: string) => void;
  onSellObject?: (index: number) => void;
  /** one of yours that needs no post */
  onUseObject?: (index: number) => void;
  onMoveFriend?: (from: number, to: number) => void;
  onMoveObject?: (from: number, to: number) => void;
  /** `at`: where its packet is on screen */
  onBuyPack?: (offerId: string, at: Rect | null) => void;
  onBuyVoucher?: (offerId: string) => void;
  onNext: () => void;
}

export function FriendShop({ save, onAdd, onSell, onNewSet, onBuyObject = () => {}, onSellObject = () => {}, onUseObject, onMoveFriend, onMoveObject, onBuyPack = () => {}, onBuyVoucher = () => {}, onNext }: Props) {
  const insets = useSafeAreaInsets();
  const b = runBalance(save);
  // the two suggestions, friends and objects mixed; what you bought leaves the row, as opened packs do
  // (a card you just bought keeps its place while it burns, as it looked before)
  const [burnt, setBurnt] = useState<{ id: string; save: SaveData }[]>([]);
  const offers = suggestions(save.shop, burnt.map((x) => x.id));
  const packOffers = (save.shop?.objectPacks ?? []).filter((o) => !o.sold);
  // a ring (friend i) or a square (object i) you tapped in the bar: Unfollow / Sell
  const [objTip, setObjTip] = useState<{ id: string; anchor: Anchor } | null>(null);
  const tipObject = objTip ? OBJECT_MAP[save.shop?.objects?.find((o) => o.id === objTip.id && !o.sold)?.object ?? ''] : null;
  // a card you tapped: what that friend does, in a tooltip pointing at it
  const [tip, setTip] = useState<{ id: string; anchor: Anchor } | null>(null);
  const tipOffer = tip ? save.shop?.friends?.find((o) => o.id === tip.id && !o.sold && FRIEND_MAP[o.friend]) : undefined;
  const tipFriend = tipOffer ? { ...FRIEND_MAP[tipOffer.friend], buzz: tipOffer.buzz } : null;
  // the next batch of posts has a boss: its card, first in the row
  const boss = bossFor(save, save.day);
  const [bossTip, setBossTip] = useState<Anchor | null>(null);
  const setCost = newSetCost(save);
  const canNewSet = save.clout >= setCost;
  // what you just bought flies from its card into its place in your bar (the voucher: it tears), once it's really yours
  const bought = useRef<{ kind: 'friend' | 'object'; at: Rect | null } | { kind: 'voucher'; id: string; text: string; at: Rect | null } | null>(null);
  const had = useRef(save);
  useLayoutEffect(() => {
    const was = had.current;
    had.current = save;
    const b = bought.current;
    bought.current = null;
    if (!b || was === save) return;
    if (b.kind === 'voucher') {
      if (UPGRADES.some((u) => save.upgrades[u.id] > was.upgrades[u.id])) playFx({ kind: 'voucher', id: b.id, text: b.text, from: b.at });
      return;
    }
    const [now, before] = b.kind === 'friend' ? [save.friends, was.friends] : [save.objects ?? [], was.objects ?? []];
    if (now.length <= before.length) return setAway(b.kind, before.length, false);
    playFx({ kind: 'get', id: now[now.length - 1], from: picSpot(b.at), lift: true, to: { kind: b.kind, i: now.length - 1 } });
  }, [save]);
  // its place in the bar is hidden before it's yours: shown there first, it would flash before it flies in
  const buy = (kind: BarKind, id: string, at: Rect | null) => {
    const now = had.current;
    if ((bought.current && bought.current.kind !== 'voucher') || (kind === 'friend' ? buyFriendWhy(now, id) : buyObjectWhy(now, id))) return;
    bought.current = { kind, at };
    if (ANIMATE && useFx.getState().on && at) setBurnt((l) => [...l, { id, save: now }]);
    if (useFx.getState().on) setAway(kind, (kind === 'friend' ? now.friends : now.objects ?? []).length, true);
    (kind === 'friend' ? onAdd : onBuyObject)(id);
  };
  // both rows slide in from the left when the shop opens; a refresh slides them out and in again (the voucher rides along: it never changes)
  const { width: W } = useWindowDimensions();
  const slide = useRef(new Animated.Value(ANIMATE ? -1 : 0)).current;
  const slideStyle = { transform: [{ translateX: slide.interpolate({ inputRange: [-1, 1], outputRange: [-W, W] }) }] };
  const comeIn = () => Animated.spring(slide, { toValue: 0, speed: 13, bounciness: 7, useNativeDriver: true }).start();
  useEffect(() => {
    if (!ANIMATE) return;
    const t = setTimeout(comeIn, useFx.getState().wiping ? 200 : 0);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const refreshing = useRef(false);
  const refresh = () => {
    if (refreshing.current) return;
    if (!ANIMATE) return onNewSet();
    refreshing.current = true;
    setTip(null);
    setObjTip(null);
    Animated.timing(slide, { toValue: 1, duration: 190, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => {
      refreshing.current = false;
      latest.current.onNewSet();
      slide.setValue(-1);
      comeIn();
    });
  };
  // pull down to refresh: for the button's price, shown as you pull; only past the mark. The phone vibrates as the button
  // turns red, and again when you let go there or go back up
  const latest = useRef({ refresh, canNewSet, onNewSet });
  latest.current = { refresh, canNewSet, onNewSet };
  const scrolled = useRef(0);
  const pull = useRef(new Animated.Value(0)).current;
  const [past, setPast] = useState(false);
  const pan = useMemo(() => {
    let red = false;
    const turn = (on: boolean) => {
      red = on;
      setPast(on);
    };
    const buzz = (how: Haptics.ImpactFeedbackStyle) => {
      if (Platform.OS !== 'web') Haptics.impactAsync(how).catch(() => {});
    };
    const back = () => {
      turn(false);
      Animated.spring(pull, { toValue: 0, speed: 20, bounciness: 4, useNativeDriver: false }).start();
    };
    const at = (dy: number) => PULL_MAX * (1 - Math.exp(-Math.max(0, dy) / 130));
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) => scrolled.current <= 0 && g.dy > 12 && g.dy > Math.abs(g.dx) * 1.8,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => {
        pull.setValue(at(g.dy));
        const now = latest.current.canNewSet && at(g.dy) >= PULL_MARK;
        if (now === red) return;
        buzz(now ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
        turn(now);
      },
      onPanResponderRelease: (_, g) => {
        if (latest.current.canNewSet && at(g.dy) >= PULL_MARK) {
          buzz(Haptics.ImpactFeedbackStyle.Medium);
          latest.current.refresh();
        }
        back();
      },
      onPanResponderTerminate: back,
    });
  }, [pull]);
  const girl = giftGirl(save);
  const unread = giftUnread(save);

  return (
    <View style={{ flex: 1 }} testID="friend-shop">
      <Backdrop />
      <ShopBar save={save} onSell={onSell} onSellObject={onSellObject} onMoveFriend={onMoveFriend} onMoveObject={onMoveObject} {...(onUseObject ? useOwn(save, onUseObject) : {})} />

      <View style={styles.pullArea} {...pan.panHandlers} testID="shop-pull">
      {/* what a pull does, and for how much */}
      <Animated.View pointerEvents="none" style={[styles.pull, past && { backgroundColor: S.pink }, !canNewSet && { opacity: 0.45 }, { transform: [{ translateY: pull.interpolate({ inputRange: [0, PULL_MAX], outputRange: [-46, PULL_MAX - 46] }) }] }]} testID="pull-refresh">
        <Text style={styles.footText}>↻</Text>
        <Clout size={15} />
        <Text style={styles.footText}>{setCost === 0 ? 'free' : setCost}</Text>
      </Animated.View>
      <Animated.View style={{ flex: 1, transform: [{ translateY: pull }] }}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 12 }} showsVerticalScrollIndicator={false} bounces={false} overScrollMode="never" scrollEventThrottle={16} onScroll={(e) => (scrolled.current = e.nativeEvent.contentOffset.y)}>
        {/* two cards, each a friend or an object (the boss first, if it's next) */}
        <OutlinedText style={styles.sectionText} wrapStyle={styles.section}>Suggested for you</OutlinedText>
        {offers.length === 0 && !boss ? (
          // (an empty row keeps its cards' height: the screen doesn't jump)
          <View style={styles.empty} testID="friend-cards-empty">
            <Text style={styles.none}>Sold out.</Text>
          </View>
        ) : (
          <Animated.View style={slideStyle}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.row, styles.centred]} testID="friend-cards">
            {boss && <BossCard id={boss} onTip={(a) => setBossTip((t) => (t ? null : a))} />}
            {offers.map((x) => {
              const was = x.o.sold && burnt.find((y) => y.id === x.o.id)?.save;
              if (was)
                return (
                  <Burnt key={`burnt-${x.o.id}`} onGone={() => setBurnt((l) => l.filter((y) => y.id !== x.o.id))}>
                    {x.kind === 'friend' ? <FriendCard save={was} offerId={x.o.id} gone onAdd={() => {}} onTip={() => {}} /> : <ObjectCard save={was} offerId={x.o.id} gone onBuy={() => {}} onTip={() => {}} />}
                  </Burnt>
                );
              return x.kind === 'friend' ? (
                <FriendCard key={x.o.id} save={save} offerId={x.o.id} onAdd={(id, at) => buy('friend', id, at)} onTip={(anchor) => setTip((t) => (t?.id === x.o.id ? null : { id: x.o.id, anchor }))} />
              ) : (
                <ObjectCard key={x.o.id} save={save} offerId={x.o.id} onBuy={(id, at) => buy('object', id, at)} onTip={(anchor) => setObjTip((t) => (t?.id === x.o.id ? null : { id: x.o.id, anchor }))} />
              );
            })}
          </ScrollView>
          </Animated.View>
        )}

        {/* the voucher and two packs, in one row */}
        <OutlinedText style={styles.sectionText} wrapStyle={styles.section}>Amazin' offer</OutlinedText>
        <Animated.View style={slideStyle}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.row, styles.centred]} testID="offer-cards">
          <VoucherTicket save={save} onBuy={(id, at) => {
            // (the last one is still burning over it: a second tap doesn't buy this one too)
            if (useFx.getState().list.some((e) => e.kind === 'voucher')) return;
            const key = currentVoucher(save)!.key;
            bought.current = { kind: 'voucher', id: key, text: voucherText(save, key), at };
            onBuyVoucher(id);
          }} />
          {packOffers.map((o) => (
            <PackCard key={o.id} save={save} offerId={o.id} onOpen={onBuyPack} />
          ))}
        </ScrollView>
        </Animated.View>
      </ScrollView>
      </Animated.View>
      </View>

      <Popover anchor={tipFriend ? tip!.anchor : null} onClose={() => setTip(null)} prefer="below" testID="friend-tip">
        {tipFriend && <ItemTip id={tipFriend.id} title={friendHandle(tipFriend)} lines={friendLines(tipFriend, friendTextNow(tipFriend, morningFacts(save), { offer: true, last: save.lastObject }))} />}
      </Popover>

      <Popover anchor={tipObject ? objTip!.anchor : null} onClose={() => setObjTip(null)} prefer="below" testID="object-tip">
        {tipObject && <ItemTip id={tipObject.id} title={objectLabel(tipObject)} lines={objectTexts(tipObject, runBalance(save)).map((l) => ({ ...l, text: withObjectNow(tipObject, save, l.text) }))} />}
      </Popover>

      <Popover anchor={boss ? bossTip : null} onClose={() => setBossTip(null)} prefer="below" testID="boss-tip">
        {boss && <BossTip id={boss} banned={ctxFromSave(save).b.tonight?.banned} note="Boss" />}
      </Popover>

      <View style={[styles.foot, { paddingBottom: insets.bottom + 14 }]}>
        <StickerButton kind="dark" size="s" onPress={refresh} disabled={!canNewSet} testID="new-set" accessibilityLabel="Refresh">
          <Text style={styles.footText}>↻ Refresh</Text>
          <Clout size={15} />
          <Text style={styles.footText}>{setCost === 0 ? 'free' : setCost}</Text>
        </StickerButton>
        {b.gift.on ? (
          // on to the gift: a message from her (the girl of the day), unread until you answer
          <StickerButton onPress={onNext} testID="to-shop" accessibilityLabel={`New message from ${girl.name}`}>
            <View style={styles.msgFace}>
              <Face who={girl.id} size={30} />
              {unread > 0 && (
                <View style={styles.badge} testID="gift-badge">
                  <Text style={styles.badgeText}>{unread}</Text>
                </View>
              )}
            </View>
            <Text style={styles.footText} numberOfLines={1}>{unread > 0 ? 'New message' : girl.name} ›</Text>
          </StickerButton>
        ) : (
          <StickerButton label="Continue" onPress={onNext} testID="to-shop" accessibilityLabel={boss ? `Continue to the boss, ${BOSS_MAP[boss].name}` : undefined} before={boss && (
            <View style={[styles.bossFace, { backgroundColor: BOSS_COLOR[BOSS_MAP[boss].tier] }]} testID="continue-boss">
              <BossPic id={boss} size={36} />
            </View>
          )} />
        )}
      </View>
    </View>
  );
}

/** how far the shop can be pulled down, and from where letting go refreshes it */
const PULL_MAX = 110;
const PULL_MARK = 62;

const styles = StyleSheet.create({
  // (web: a finger pulls it, it doesn't pick the text)
  pullArea: { flex: 1, overflow: 'hidden', userSelect: 'none' },
  pull: { ...sticker, position: 'absolute', top: 0, alignSelf: 'center', height: 38, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, borderRadius: 19, backgroundColor: S.dark },
  stubBlank: { height: 36 },
  tabs: { flexDirection: 'row', gap: 8, paddingHorizontal: 14, paddingTop: 10, paddingBottom: 4 },
  tab: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: 2, borderColor: 'transparent' },
  tabOn: { backgroundColor: '#ff3d7f', borderColor: '#fff' },
  tabText: { color: '#cfc6ef', fontFamily: FONT.black, fontSize: 13 },
  tabTextOn: { color: '#fff' },


  barWrap: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 12, zIndex: 10 },
  status: { marginHorizontal: 2, marginBottom: 8 },
  barLabels: { flexDirection: 'row', gap: 14 },
  label: { color: C.dim, fontFamily: FONT.heavy, fontSize: 12 },

  section: { alignSelf: 'flex-start', paddingHorizontal: 18, paddingTop: 7, paddingBottom: 4 },
  sectionText: { color: C.text, fontSize: 19, lineHeight: 26 },
  empty: { height: CARD_H + ROW_TOP + ROW_BOTTOM, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  none: { color: C.dim, fontSize: 14, textAlign: 'center' },
  // (room for the cards' ring and shadow, which a scroll view cuts off)
  row: { paddingHorizontal: 20, paddingTop: ROW_TOP, paddingBottom: ROW_BOTTOM, gap: ROW_GAP },
  centred: { flexGrow: 1, justifyContent: 'center' },
  card: { width: CARD_W, height: CARD_H, ...sticker, backgroundColor: S.dark, borderRadius: 19, alignItems: 'center', paddingHorizontal: 10, paddingTop: 10, paddingBottom: 8 },
  pic: { marginBottom: 8 },
  handle: { color: C.text, fontFamily: FONT.heavy, fontSize: 13, marginBottom: 2 },
  cardBtn: { alignSelf: 'stretch', marginBottom: 2 },
  cardBtnText: { color: '#fff', fontFamily: FONT.heavy, fontSize: 14 },

  // an object's card: laid out like a friend's, in light shop colours
  objCard: { backgroundColor: '#fff' },
  objText: { color: '#1c1828' },
  // the voucher: a ticket, torn off above its button
  voucherPic: { borderWidth: 2.5, borderColor: INK, marginTop: 1, marginBottom: 1 },
  voucherWord: { color: '#2a1650', fontFamily: FONT.black, fontSize: 11, lineHeight: 14, letterSpacing: 1.5 },
  voucherName: { color: '#2a1650', fontFamily: FONT.black, fontSize: 15, lineHeight: 19 },
  voucherText: { color: '#2a1650', fontFamily: FONT.heavy, fontSize: 11.5, lineHeight: 15, textAlign: 'center' },
  stub: { alignSelf: 'stretch', marginHorizontal: -10, paddingHorizontal: 10, paddingTop: 9 },
  stubLine: { position: 'absolute', top: -1, left: 10, right: 10, borderTopWidth: 2.5, borderStyle: 'dashed', borderColor: 'rgba(42,22,80,0.45)' },
  notch: { position: 'absolute', top: -9, width: 18, height: 18, borderRadius: 9, backgroundColor: S.night[1], borderWidth: 2.5, borderColor: INK },
  voucherNone: { backgroundColor: 'transparent', borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.45)', justifyContent: 'center', boxShadow: undefined },
  voucherNoneText: { color: C.dim, fontFamily: FONT.heavy, fontSize: 13, textAlign: 'center' },
  // an object pack: a foil packet, its own shape and colours
  packCard: { overflow: 'hidden' },
  packShade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 118 },
  // (its name on a dark band along the top, whatever the print behind it)
  packTop: { alignSelf: 'stretch', marginHorizontal: -10, marginTop: -10, paddingTop: 5, paddingBottom: 4, backgroundColor: 'rgba(16,8,34,0.82)' },
  packWord: { textAlign: 'center', color: '#fff', fontFamily: FONT.black, fontSize: 11, lineHeight: 14, letterSpacing: 1.2 },
  packCount: { color: '#fff', fontFamily: FONT.black, fontSize: 24, lineHeight: 26, textShadowColor: INK, textShadowRadius: 4, textShadowOffset: { width: 0, height: 1 } },
  packLine: { color: '#fff', fontFamily: FONT.heavy, fontSize: 11.5, textAlign: 'center', lineHeight: 15, marginBottom: 6 },

  // Refresh, then on to the gift full width at the very bottom 
  foot: { gap: 12, paddingHorizontal: 18, paddingTop: 8 },
  bossPic: { width: STORE_PIC, height: STORE_PIC, borderRadius: STORE_PIC / 2, borderWidth: 3, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  // (flat, as tall as the others' button: there's nothing to press)
  bossTag: { alignSelf: 'stretch', height: 32, marginBottom: 2, borderRadius: 11, backgroundColor: 'rgba(16,8,34,0.55)', alignItems: 'center', justifyContent: 'center' },
  bossWord: { color: '#fff', fontFamily: FONT.black, fontSize: 15, lineHeight: 20, letterSpacing: 2 },
  bossFace: { borderRadius: 20, borderWidth: 2, borderColor: '#fff' },
  footText: { color: '#fff', fontFamily: FONT.heavy, fontSize: 15 },
  msgFace: { marginRight: 8, borderRadius: 17, borderWidth: 2, borderColor: '#fff' },
  badge: { position: 'absolute', top: -6, right: -8, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: '#ff2d55', borderWidth: 2, borderColor: '#fff', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  badgeText: { color: '#fff', fontFamily: FONT.black, fontSize: 10 },
});
