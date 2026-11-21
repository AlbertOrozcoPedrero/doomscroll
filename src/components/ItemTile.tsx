/**
 * An item, drawn the same way everywhere (bag, shop, packs, Collection): a square tile (items are objects,
 * not people) with a border in its rarity colour, the rarity letter top-left (like friends) and a badge
 * bottom-right for what it does (a heart for likes, the brain for 🧠, your dad for friends, the green
 * up arrow for upgrades…). The icon in the middle is the same bag for every item, for now.
 */
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { FRIEND_MAP } from '../game/friends';
import { itemInfo, ItemBadge, ITEM_ICON } from '../game/items';
import { RARITY } from '../theme';
import { RarityBadge } from './Friends';
import { Brain, Glyph, Icon, ICON_COLOR, IconName } from './Icons';

/** The green "level up" disc with an up arrow (also on account upgrades) */
export function UpArrowBadge({ size }: { size: number }) {
  return (
    <View style={[styles.disc, { width: size, height: size, borderRadius: size / 2, backgroundColor: '#2fbf71', borderWidth: Math.max(1.5, size * 0.1) }]}>
      <Svg width={size * 0.62} height={size * 0.62} viewBox="0 0 24 24">
        <Path d="M12 20V5M5 11.5 12 4.5l7 7" stroke="#fff" strokeWidth={3.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </View>
  );
}

const ICON_BADGE: Partial<Record<ItemBadge, { icon: IconName; color: string; fill?: boolean }>> = {
  battery: { icon: 'battery', color: '#3ddc84' },
  zzz: { icon: 'zzz', color: '#b9a8ff' },
  heart: { icon: 'heart', color: ICON_COLOR.heart ?? '#ff3b5c', fill: true },
  share: { icon: 'share', color: '#5ec8ff' },
  bookmark: { icon: 'bookmark', color: '#ffd23f', fill: true },
  pack: { icon: 'pack', color: '#fff' },
  sparkle: { icon: 'sparkle', color: '#ffd23f', fill: true },
  flame: { icon: 'flame', color: '#ff4dd2', fill: true },
};

/** What the item does, as a round badge */
export function ItemEffectBadge({ badge, size }: { badge: ItemBadge; size: number }) {
  if (badge === 'upgrade') return <UpArrowBadge size={size} />;
  const disc = (child: React.ReactNode, bg = '#15121f') => <View style={[styles.disc, { width: size, height: size, borderRadius: size / 2, backgroundColor: bg, borderWidth: Math.max(1.5, size * 0.1) }]}>{child}</View>;
  if (badge === 'brain') return disc(<Brain size={size * 0.68} />);
  if (badge === 'dad') {
    const dad = FRIEND_MAP.dad;
    return disc(<Text style={{ fontSize: size * 0.6 }}>{dad?.avatar ?? '👨'}</Text>, dad?.color ?? '#7fb2ff');
  }
  const b = ICON_BADGE[badge];
  if (!b) return null;
  return disc(<Icon name={b.icon} size={size * 0.62} color={b.color} fill={b.fill ? b.color : undefined} strokeWidth={2.2} shadow={false} />);
}

export function ItemTile({ itemKey, size }: { itemKey: string; size: number }) {
  const it = itemInfo(itemKey);
  const r = RARITY[it.rarity] ?? RARITY.common;
  const badge = Math.max(16, Math.round(size * 0.42));
  return (
    <View style={{ width: size, height: size }} testID={`item-tile-${itemKey}`}>
      <View style={[styles.tile, { width: size, height: size, borderRadius: size * 0.22, borderColor: r.color, borderWidth: Math.max(2, size * 0.06) }]}>
        <Glyph emoji={ITEM_ICON} size={size * 0.5} />
      </View>
      <View style={[styles.corner, { left: -badge * 0.3, top: -badge * 0.3 }]}>
        <RarityBadge rarity={it.rarity} size={badge} />
      </View>
      <View style={[styles.corner, { right: -badge * 0.3, bottom: -badge * 0.3 }]}>
        <ItemEffectBadge badge={it.badge} size={badge} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.06)' },
  corner: { position: 'absolute' },
  disc: { alignItems: 'center', justifyContent: 'center', borderColor: '#fff' },
});
