import { ItemTile } from './ItemTile';
import { Icon, ICON_COLOR, TypeIcon, UpgradeGlyph } from './Icons';
import { StyleSheet, View } from 'react-native';
import { TYPE_MAP } from '../game/content';
import { FRIEND_MAP } from '../game/friends';
import { itemInfo } from '../game/items';
import { parseCategory, GOING_VIRAL } from '../game/shop';
import { ShopOffer } from '../game/types';
import { UPGRADES } from '../game/economy';
import { FriendAvatar } from './Friends';

/** Card colour per offer kind (matches the pack colours). */
export const KIND_LOOK: Record<ShopOffer['kind'], { from: string; to: string; label: string }> = {
  phone: { from: '#3a5bd9', to: '#1d2770', label: 'ACCOUNT' },
  category: { from: '#24a878', to: '#0e5446', label: 'CATEGORY' },
  friends: { from: '#d64f8e', to: '#4b2bb0', label: 'FRIEND' },
  items: { from: '#9d5ce8', to: '#43198c', label: 'ITEM' },
};

/** Same proportions as a pack, so offers, packs and items line up. */
export const CARD_RATIO = 1.45;

export function Face({ kind, keyId, width }: { kind: ShopOffer['kind']; keyId: string; width: number }) {
  const big = width * 0.46;
  if (kind === 'friends')
    return (
      <View>
        {/* rarity and categories as corner badges */}
        <FriendAvatar id={keyId} size={width * 0.62} showName={false} badge />
      </View>
    );
  if (kind === 'items') return <ItemTile itemKey={keyId} size={big * 1.1} />;
  if (kind === 'phone') return <UpgradeGlyph emoji={UPGRADES.find((u) => u.id === keyId)?.emoji ?? '📱'} size={big} />;
  // Going Viral (every category): a flame
  if (keyId === GOING_VIRAL) return <Icon name="flame" size={big} color="#ff6a3d" />;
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
export function shortName(kind: ShopOffer['kind'], key: string): string {
  if (kind === 'friends') return FRIEND_MAP[key].title.replace(/^The /, '');
  if (kind === 'items') return itemInfo(key).name;
  if (kind === 'phone') return UPGRADES.find((u) => u.id === key)?.name ?? key;
  if (key === GOING_VIRAL) return 'Going Viral';
  const { type, action } = parseCategory(key);
  return `${TYPE_MAP[type]?.label ?? type} ${action === 'post' ? 'posts' : action === 'see' ? 'Seen' : 'Like'}`;
}

const styles = StyleSheet.create({
  badge: { position: 'absolute', right: -8, bottom: -2, width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: '#fff' },
});
