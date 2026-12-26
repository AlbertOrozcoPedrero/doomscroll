/** The pictures of what the shop sells next to friends and objects: vouchers and packs (assets/vouchers, assets/packs) */
import { ImageStyle, StyleProp, View } from 'react-native';
import { UPGRADES } from '../game/economy';
import type { ObjectPackKind } from '../game/types';
import { PACK_ART, VOUCHER_ART } from './gameArt.generated';
import { UpgradeGlyph } from './Icons';
import { Pic } from './Pic';

export function VoucherPic({ id, size, radius = 0, style }: { id: string; size: number; radius?: number; style?: StyleProp<ImageStyle> }) {
  const art = VOUCHER_ART[id];
  if (art === undefined) return <UpgradeGlyph emoji={UPGRADES.find((u) => u.id === id)!.emoji} size={size * 0.5} />;
  return <Pic source={art} style={[{ width: size, height: size, borderRadius: radius }, style]} testID={`voucher-pic-${id}`} />;
}

/** where the packet is in its picture (parts of it): only the packet shows, never what's behind it */
const PACKET = { x: 0.235, y: 0.262, w: 0.53 };
/** (the friend pack's is wider) */
const PACKETS: Partial<Record<ObjectPackKind, typeof PACKET>> = { friends: { x: 0.2, y: 0.23, w: 0.6 } };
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
