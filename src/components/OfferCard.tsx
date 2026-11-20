import { LinearGradient } from 'expo-linear-gradient';
import { runBalance } from '../game/locations';
import { Glyph, Icon, ICON_COLOR, IconText, TypeIcon } from './Icons';
import { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { getBalance } from '../game/balance';
import { TYPE_MAP } from '../game/content';
import { FRIEND_MAP } from '../game/friends';
import { itemInfo } from '../game/items';
import { describeChange, describeChoice, friendLevel, parseCategory } from '../game/shop';
import { SaveData, ShopOffer, TypeId } from '../game/types';
import { categoryLevel, UPGRADES } from '../game/economy';
import { colors } from '../theme';
import { ChoiceDetail, ChoiceTitle } from './Chips';
import { FriendAvatar, FriendButton, FriendCategory, FriendRow } from './Friends';
import { tourRef } from '../tour/tour';
import { TourOverlay } from '../tour/TourOverlay';

/** Card colour per offer kind (matches the pack colours). */
const KIND_LOOK: Record<ShopOffer['kind'], { from: string; to: string; label: string }> = {
  phone: { from: '#3a5bd9', to: '#1d2770', label: 'ACCOUNT' },
  feed: { from: '#e8833a', to: '#a3264f', label: 'FEED' },
  category: { from: '#24a878', to: '#0e5446', label: 'CATEGORY' },
  friends: { from: '#d64f8e', to: '#4b2bb0', label: 'FRIEND' },
  items: { from: '#9d5ce8', to: '#43198c', label: 'ITEM' },
};

/** Same proportions as a pack, so offers, packs and items line up. */
export const CARD_RATIO = 1.45;

function Face({ kind, keyId, width }: { kind: ShopOffer['kind']; keyId: string; width: number }) {
  const big = width * 0.46;
  if (kind === 'friends')
    return (
      <View>
        <FriendAvatar id={keyId} size={width * 0.62} showName={false} />
        {/* the friend's category, always visible */}
        <View style={styles.catBadge}>
          <FriendCategory id={keyId} iconOnly />
        </View>
      </View>
    );
  if (kind === 'items') return <Glyph emoji={itemInfo(keyId).icon} size={big} />;
  if (kind === 'phone') return <Glyph emoji={UPGRADES.find((u) => u.id === keyId)?.emoji ?? '📱'} size={big} />;
  if (kind === 'feed') {
    const [type, dir] = keyId.split(':') as [TypeId, string];
    return (
      <View>
        <TypeIcon type={type} size={big} strokeWidth={1.8} />
        <View style={[styles.badge, { backgroundColor: dir === '1' ? '#2fbf71' : colors.danger }]}>
          <Text style={styles.badgeText}>{dir === '1' ? '+' : '−'}</Text>
        </View>
      </View>
    );
  }
  // category upgrade: the category's icon with a Seen / Like badge
  const { type, action } = parseCategory(keyId);
  return (
    <View>
      <TypeIcon type={type} size={big} strokeWidth={1.8} />
      <View style={[styles.badge, { backgroundColor: action === 'see' ? ICON_COLOR.eye : ICON_COLOR.heart }]}>
        <Icon name={action === 'see' ? 'eye' : 'heart'} size={11} color="#fff" fill={action === 'see' ? undefined : '#fff'} strokeWidth={2.6} shadow={false} />
      </View>
    </View>
  );
}

/** Short name under the art. */
function shortName(kind: ShopOffer['kind'], key: string): string {
  if (kind === 'friends') return FRIEND_MAP[key].title.replace(/^The /, '');
  if (kind === 'items') return itemInfo(key).name;
  if (kind === 'phone') return UPGRADES.find((u) => u.id === key)?.name ?? key;
  if (kind === 'feed') {
    const [type, dir] = key.split(':') as [TypeId, string];
    return `${dir === '1' ? 'More' : 'Less'} ${TYPE_MAP[type].label}`;
  }
  const { type, action } = parseCategory(key);
  return `${TYPE_MAP[type].label} ${action === 'see' ? 'Seen' : 'Like'}`;
}

/** A card-shaped tile: kind colour, big art, short name. Used for offers and items. */
export function MiniCard({
  kind,
  keyId,
  width,
  price,
  priceState,
  dim,
  stamp,
  onPress,
  onLongPress,
  onPressOut,
  testID,
}: {
  kind: ShopOffer['kind'];
  keyId: string;
  width: number;
  price?: string;
  priceState?: 'ok' | 'poor';
  dim?: boolean;
  stamp?: string;
  onPress?: () => void;
  /** Hold to peek (tooltip); release to hide */
  onLongPress?: () => void;
  onPressOut?: () => void;
  testID?: string;
}) {
  const look = KIND_LOOK[kind];
  const height = width * CARD_RATIO;
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} onPressOut={onPressOut} delayLongPress={280} disabled={!onPress && !onLongPress} style={{ width, height: height + 10 }} ref={testID ? tourRef(testID) : undefined} testID={testID}>
      <LinearGradient colors={[look.from, look.to]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.card, { width, height, marginTop: 10 }, dim && { opacity: 0.4 }]}>
        <Text style={[styles.kind, { fontSize: Math.max(7, width * 0.1) }]}>{look.label}</Text>
        <View style={styles.art}>
          <Face kind={kind} keyId={keyId} width={width} />
        </View>
        <Text style={[styles.name, { fontSize: Math.max(9, Math.min(12, width * 0.15)) }]} numberOfLines={2}>
          {shortName(kind, keyId)}
        </Text>
      </LinearGradient>
      {price !== undefined && (
        <View style={styles.priceWrap} pointerEvents="none">
          <View style={[styles.price, priceState === 'poor' && styles.pricePoor]}>
            <IconText style={styles.priceText} numberOfLines={1}>
              {price}
            </IconText>
          </View>
        </View>
      )}
      {stamp && (
        <View style={[styles.stampWrap, { top: 10 + height * 0.4 }]} pointerEvents="none">
          <Text style={styles.stamp}>{stamp}</Text>
        </View>
      )}
    </Pressable>
  );
}

/** Dashed placeholder for an empty slot. */
export function EmptyCard({ width, label }: { width: number; label?: string }) {
  return (
    <View style={{ width, height: width * CARD_RATIO + 10 }}>
      <View style={[styles.empty, { width, height: width * CARD_RATIO, marginTop: 10 }]}>
        {label ? <Text style={styles.emptyText}>{label}</Text> : null}
      </View>
    </View>
  );
}

/** A row of card slots: sized as if `max` were shown, spread out when fewer. */
export function CardRow({ count, max = 5, children }: { count: number; max?: number; children: ReactNode }) {
  return <View style={[styles.row, { justifyContent: count < max ? 'space-around' : 'space-between' }]}>{children}</View>;
}

/**
 * Peek bubble shown while an offer / item is held down (placed by the screen, away from the thumb).
 */
export function CardTooltip({ offer, save }: { offer: ShopOffer; save: SaveData }) {
  const b = runBalance(save);
  const c = describeChoice(offer.kind, offer.key, save);
  return (
    <View style={styles.tip} testID="offer-tooltip">
      <ChoiceTitle kind={offer.kind} keyId={offer.key} fallback={c.title} />
      <ChoiceDetail
        kind={offer.kind}
        keyId={offer.key}
        fallback={c.description}
        stepPct={b.typeBias.stepPct}
        seeAmount={b.categoryPerk.seenPerLevel}
        likeAmount={b.categoryPerk.likePerLevel}
        change={offer.sold || offer.kind === 'friends' ? null : describeChange(save, offer.kind, offer.key)}
      />
    </View>
  );
}

/** Full description + Buy, shown when an offer card is tapped. */
export function OfferSheet({
  offer,
  save,
  cost,
  onBuy,
  onClose,
}: {
  offer: ShopOffer | null;
  save: SaveData;
  cost: number | null;
  onBuy: () => void;
  onClose: () => void;
}) {
  if (!offer) return null;
  const b = runBalance(save);
  const c = describeChoice(offer.kind, offer.key, save);
  const can = !offer.sold && cost !== null && save.dopamine >= cost;
  const perkLvl = offer.kind === 'category' ? categoryLevel(save, parseCategory(offer.key).type, parseCategory(offer.key).action) + 1 : undefined;
  // Friends look exactly like in a Friend Requests pack: one row with the Add friend / Level up button.
  if (offer.kind === 'friends') {
    const owned = save.friends.includes(offer.key);
    // the dialog is the same either way; only the button says what taking this friend does
    const label = offer.sold ? (owned ? 'Levelled up' : 'Added') : cost === null ? 'Friends full' : owned ? 'Level up' : 'Add friend';
    return (
      <Modal visible transparent animationType="fade" onRequestClose={onClose}>
        <Pressable style={[styles.sheetBg, { padding: 8 }]} onPress={onClose}>
          <Pressable style={[styles.sheet, { padding: 12 }]} onPress={() => {}} testID="offer-sheet">
            <Text style={styles.sheetTitle}>Friend suggestion</Text>
            <FriendRow
              id={offer.key}
              level={owned ? friendLevel(save, offer.key) + (offer.sold ? 0 : 1) : 1}
              action={<FriendButton label={label} onPress={onBuy} disabled={!can} testID={`buy-${offer.id}`} />}
            />
            <Pressable onPress={onClose} hitSlop={8}>
              <Text style={styles.close}>Close</Text>
            </Pressable>
          </Pressable>
        </Pressable>
        <TourOverlay layer="modal" />
    </Modal>
    );
  }
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.sheetBg} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => {}} testID="offer-sheet">
          <View style={{ alignItems: 'center' }}>
            <MiniCard kind={offer.kind} keyId={offer.key} width={110} />
          </View>
          <ChoiceTitle kind={offer.kind} keyId={offer.key} fallback={c.title} level={perkLvl} />
          <ChoiceDetail
            kind={offer.kind}
            keyId={offer.key}
            fallback={c.description}
            stepPct={b.typeBias.stepPct}
            seeAmount={b.categoryPerk.seenPerLevel}
            likeAmount={b.categoryPerk.likePerLevel}
            change={offer.sold ? null : describeChange(save, offer.kind, offer.key)}
          />
          <Pressable disabled={!can} onPress={onBuy} style={[styles.buy, !can && { opacity: 0.4 }]} ref={tourRef(`buy-${offer.id}`)} testID={`buy-${offer.id}`}>
            <IconText style={styles.buyText}>{offer.sold ? 'Sold' : cost === null ? 'Full' : `Buy · 🧠 ${cost}`}</IconText>
          </Pressable>
          <Pressable onPress={onClose} hitSlop={8}>
            <Text style={styles.close}>Close</Text>
          </Pressable>
        </Pressable>
      </Pressable>
      <TourOverlay layer="modal" />
    </Modal>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', marginTop: 2 },
  card: { borderRadius: 10, padding: 5, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)', overflow: 'hidden' },
  kind: { color: 'rgba(255,255,255,0.8)', fontWeight: '900', letterSpacing: 1, marginTop: 6 },
  art: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  name: { color: '#fff', fontWeight: '900', textAlign: 'center', textShadowColor: 'rgba(0,0,0,0.4)', textShadowRadius: 3 },
  tagText: { fontWeight: '900', textShadowColor: 'rgba(0,0,0,0.5)', textShadowRadius: 3 },
  catBadge: { position: 'absolute', right: -2, bottom: -4, backgroundColor: '#1a1626', borderRadius: 8 },
  badge: { position: 'absolute', right: -8, bottom: -2, width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: '#fff' },
  badgeText: { color: '#fff', fontWeight: '900', fontSize: 14, lineHeight: 16 },
  priceWrap: { position: 'absolute', top: 2, left: 0, right: 0, alignItems: 'center', zIndex: 2 },
  price: { backgroundColor: '#fff6d6', borderRadius: 8, paddingHorizontal: 6, paddingVertical: 1.5 },
  pricePoor: { backgroundColor: '#bdbdc7' },
  priceText: { color: '#1a1a1a', fontWeight: '900', fontSize: 11, fontVariant: ['tabular-nums'] },
  stampWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  stamp: { color: '#fff', fontWeight: '900', fontSize: 11, letterSpacing: 1, backgroundColor: 'rgba(0,0,0,0.65)', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, overflow: 'hidden', transform: [{ rotate: '-10deg' }] },
  empty: { borderRadius: 10, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  emptyText: { color: colors.textDim, fontSize: 10, fontWeight: '700' },
  tip: { backgroundColor: '#24203a', borderRadius: 14, padding: 12, gap: 4, borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)', shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 10 },
  tipArrow: { position: 'absolute', bottom: -7, width: 14, height: 14, backgroundColor: '#24203a', borderRightWidth: 1, borderBottomWidth: 1, borderColor: 'rgba(255,255,255,0.15)', transform: [{ rotate: '45deg' }] },
  sheetBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', padding: 24 },
  sheet: { backgroundColor: colors.surface, borderRadius: 22, padding: 18, gap: 10 },
  buy: { backgroundColor: colors.accent, borderRadius: 14, paddingVertical: 12, alignItems: 'center', marginTop: 6 },
  buyText: { color: '#fff', fontWeight: '900', fontSize: 16 },
  sheetTitle: { color: colors.text, fontWeight: '900', fontSize: 18 },
  close: { color: colors.textDim, textAlign: 'center', paddingVertical: 6, textDecorationLine: 'underline' },
});
