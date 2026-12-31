/** The pictures of what the shop sells next to friends and objects: vouchers and packs (assets/vouchers, assets/packs) */
import { ImageStyle, StyleProp, View, ViewStyle } from 'react-native';
import type { ObjectPackKind } from '../game/types';
import { PACK_ART, VOUCHER_ART } from './gameArt.generated';
import { Icon } from './Icons';
import type { IconName } from './iconPaths';
import { Pic } from './Pic';

/** a subscription's icon and its background, until it has its picture (docs/subscription-art.md) */
const TO_DRAW: Record<string, [IconName, string]> = {
  saves: ['film', '#e8542f'], cards: ['cards', '#e0218a'], promo: ['tag', '#5f9e12'], wifi: ['bolt', '#2f6bff'],
  wallet: ['coin', '#c97a08'], adfree: ['ban', '#0b9a8d'], analytics: ['chart', '#7c3ae0'], block: ['shield', '#c81e2c'],
};

export function VoucherPic({ id, size, radius = 0, style }: { id: string; size: number; radius?: number; style?: StyleProp<ImageStyle> }) {
  const art = VOUCHER_ART[id];
  if (art === undefined) {
    const [icon, color] = TO_DRAW[id];
    return (
      <View style={[{ width: size, height: size, borderRadius: radius, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }, style as StyleProp<ViewStyle>]} testID={`voucher-pic-${id}`}>
        <Icon name={icon} size={size * 0.6} color="#fff" strokeWidth={2.2} />
      </View>
    );
  }
  return <Pic source={art} style={[{ width: size, height: size, borderRadius: radius }, style]} testID={`voucher-pic-${id}`} />;
}

/** where the packet is in its picture (parts of it): only the packet shows, never what's behind it */
const PACKET = { x: 0.216, y: 0.2, w: 0.55 };
/** (the dark web pack's is wider) */
const PACKETS: Partial<Record<ObjectPackKind, typeof PACKET>> = { dark: { x: 0.2, y: 0.2, w: 0.6 } };
/** A pack's foil with its print, filling this box (it's cut to the box: wrap it in the corners you want) */
export function PackPic({ kind, width, height }: { kind: ObjectPackKind; width: number; height: number }) {
  const at = PACKETS[kind] ?? PACKET;
  const side = width / at.w;
  return (
    <View style={{ width, height, overflow: 'hidden' }} testID={`pack-pic-${kind}`}>
      {PACK_ART[kind] !== undefined && <Pic source={PACK_ART[kind]} style={{ position: 'absolute', left: -at.x * side, top: -at.y * side, width: side, height: side }} />}
    </View>
  );
}
