/**
 * The shop as a grid of squares that doesn't scroll: the offers, the week's vouchers and the packs as they are
 * (each once), Refresh, then empty squares to fill the screen. Gapless, a thin line between tiles; the shop's
 * background (assets/shop/bg@2x.png) shows through the tiles' see-through colours.
 *
 * Tap a tile: its details. Drag it onto your friends / items bar to buy it (the screen shows BUY there): with
 * nothing to scroll, a drag starts as soon as the finger moves (a short hold picks it up too).
 */
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { TYPE_IDS } from '../game/content';
import { describeChoice, offerCost, packCost, PACK_MAP } from '../game/shop';
import { GameCard } from './GameCard';
import { rngFor } from '../game/rng';
import { PackOffer, SaveData, ShopOffer, ShopState, TypeId } from '../game/types';
import { colors } from '../theme';
import { Icon, IconText, TypeIcon } from './Icons';
import { KIND_LOOK, shortName } from './OfferCard';
import { KIND_STYLE, PackArt } from './PackArt';
import { DragSource } from './DragSource';
import { Anchor } from './Popover';
import { useDrag } from '../state/drag';

interface Props {
  save: SaveData;
  shop: ShopState;
  /** content above the grid (scrolls with it) */
  header?: React.ReactElement;
  bottomInset?: number;
  refreshLabel: string;
  canRefresh: boolean;
  /** tap: its details (a popover pointing at the tile) */
  onOffer: (id: string, anchor: Anchor | null) => void;
  /** (unused: holding a tile picks it up now) */
  onPeek?: (id: string | null) => void;
  onPack: (id: string, anchor: Anchor | null) => void;
  onRefresh: () => void;
}

type Entry = { kind: 'offer'; o: ShopOffer; voucher?: boolean } | { kind: 'pack'; p: PackOffer };

/** Faint category icons scattered behind a pack (seeded by the offer: same all morning, new tomorrow) */
function Pattern({ seed, size, color }: { seed: string; size: number; color: string }) {
  const icons = useMemo(() => {
    const r = rngFor(seed.split('').reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7) >>> 0, 'pattern');
    const types = TYPE_IDS.filter((t) => t !== 'ads') as TypeId[];
    // a loose 3×3 grid, each icon nudged and turned a little
    return Array.from({ length: 5 }, (_, i) => ({
      type: types[Math.floor(r() * types.length)],
      x: [0.18, 0.82, 0.5, 0.15, 0.85][i] * size + (r() - 0.5) * size * 0.12,
      y: [0.18, 0.2, 0.08, 0.8, 0.82][i] * size + (r() - 0.5) * size * 0.12,
      rot: `${Math.round((r() - 0.5) * 50)}deg`,
      s: size * (0.12 + r() * 0.06),
    }));
  }, [seed, size]);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {icons.map((ic, i) => (
        <View key={i} style={{ position: 'absolute', left: ic.x - ic.s / 2, top: ic.y - ic.s / 2, opacity: 0.22, transform: [{ rotate: ic.rot }] }}>
          <TypeIcon type={ic.type} size={ic.s} color={color} strokeWidth={2} />
        </View>
      ))}
    </View>
  );
}

/** gapless squares (Instagram's grid), a thin line between them */
const LINE = 1;

export function ShopGrid({ save, shop, bottomInset = 0, refreshLabel, canRefresh, onOffer, onPack, onRefresh }: Props) {
  const { width } = useWindowDimensions();
  const [space, setSpace] = useState(0);
  const drag = useDrag((s) => s.drag);
  const heldId = drag?.kind === 'offer' || drag?.kind === 'pack' ? drag.id : null;
  const cell = width / 3;
  const vouchers = save.vouchers?.offers ?? [];
  const entries: Entry[] = [
    ...shop.offers.slice(0, 3).map((o) => ({ kind: 'offer' as const, o })),
    ...vouchers.map((o) => ({ kind: 'offer' as const, o, voucher: true })),
    ...shop.packs.slice(0, 3).map((p) => ({ kind: 'pack' as const, p })),
  ];
  // as many rows as fit (at least what the shop has + Refresh): the rest are empty squares
  const need = Math.ceil((entries.length + 1) / 3);
  const fit = space ? Math.ceil((space - bottomInset) / cell) : need;
  const total = Math.max(need, fit) * 3;

  const offerTile = (o: ShopOffer, voucher = false) => {
    const look = KIND_LOOK[o.kind];
    const cost = offerCost(save, o);
    const poor = cost === null || save.clout < cost;
    return (
      <DragSource
        key={o.id}
        immediate
        // bought (sold / sent / used): it doesn't open or move anymore, like an opened pack
        disabled={o.sold}
        payload={() => ({ kind: 'offer', id: o.id, offerKind: o.kind, key: o.key, voucher })}
        onTap={(a) => onOffer(o.id, a)}
        style={[styles.cell, { width: cell, height: cell, opacity: heldId === o.id ? 0.35 : 1 }]}
        testID={`offer-${o.id}`}
        accessibilityLabel={shortName(o.kind, o.key)}
      >
        {/* the card itself (the same everywhere: shop, pack, bar, in your hand), on a tile in its kind's colour */}
        <View style={[StyleSheet.absoluteFill, styles.center, { backgroundColor: `${look.to}cc` }, o.sold && { opacity: 0.4 }]}>
          {voucher && <Text style={styles.kind}>THIS WEEK</Text>}
          <GameCard c={describeChoice(o.kind, o.key, save)} w={cell * 0.56} />
        </View>
        {!o.sold && (
          <View style={[styles.price, poor && styles.pricePoor]} pointerEvents="none">
            <IconText style={styles.priceText}>{cost === null ? 'Full' : `👑 ${cost}`}</IconText>
          </View>
        )}
        {o.sold && (
          <View style={[StyleSheet.absoluteFill, styles.center]} pointerEvents="none">
            <Text style={styles.stamp}>{o.kind === 'friends' ? 'SENT' : 'SOLD'}</Text>
          </View>
        )}
      </DragSource>
    );
  };

  const packTile = (p: PackOffer) => {
    const def = PACK_MAP[p.packId];
    const k = KIND_STYLE[def.kind];
    const cost = packCost(save, def.id);
    return (
      <DragSource
        key={p.id}
        immediate
        disabled={p.sold}
        payload={() => ({ kind: 'pack', id: p.id })}
        onTap={(a) => onPack(p.id, a)}
        style={[styles.cell, styles.center, { width: cell, height: cell, backgroundColor: `${k.to}aa`, opacity: heldId === p.id ? 0.35 : 1 }]}
        testID={`pack-${p.id}`}
        accessibilityLabel={def.name}
      >
        <Pattern seed={p.id} size={cell} color={k.from} />
        {/* (the tile takes the touch: tap = details, drag = buy) */}
        <View pointerEvents="none">
          <PackArt def={def} price={cost} width={cell * 0.42} state={p.sold ? 'sold' : save.clout >= cost ? 'buy' : 'poor'} onPress={() => {}} />
        </View>
      </DragSource>
    );
  };

  const refreshTile = (
    <Pressable key="reroll" onPress={onRefresh} disabled={!canRefresh} style={[styles.cell, styles.center, styles.refresh, { width: cell, height: cell }, !canRefresh && { opacity: 0.45 }]} testID="reroll">
      <Icon name="refresh" size={cell * 0.24} color={colors.text} strokeWidth={2.2} shadow={false} />
      <Text style={styles.refreshText}>Refresh</Text>
      <IconText style={styles.refreshSub}>{refreshLabel}</IconText>
    </Pressable>
  );

  const tiles = [
    ...entries.map((e) => (e.kind === 'offer' ? offerTile(e.o, e.voucher) : packTile(e.p))),
    refreshTile,
    ...Array.from({ length: Math.max(0, total - entries.length - 1) }, (_, i) => <View key={`empty-${i}`} style={[styles.cell, styles.empty, { width: cell, height: cell }]} testID="shop-empty" />),
  ];

  return (
    <View style={[styles.board, { paddingBottom: bottomInset }]} onLayout={(e) => setSpace(e.nativeEvent.layout.height)} testID="shop-grid">
      <View style={styles.grid}>{tiles}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  board: { flex: 1, overflow: 'hidden' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { overflow: 'hidden', borderRightWidth: LINE, borderBottomWidth: LINE, borderColor: 'rgba(255,255,255,0.22)' },
  center: { alignItems: 'center', justifyContent: 'center' },
  empty: { backgroundColor: 'rgba(10,6,24,0.35)' },
  kind: { position: 'absolute', top: 6, left: 7, color: 'rgba(255,255,255,0.85)', fontWeight: '900', fontSize: 9, letterSpacing: 1 },
  price: { position: 'absolute', top: 5, right: 5, backgroundColor: '#fff6d6', borderRadius: 8, paddingHorizontal: 6, paddingVertical: 1.5 },
  pricePoor: { backgroundColor: '#bdbdc7' },
  priceText: { color: '#1a1a1a', fontWeight: '900', fontSize: 11, fontVariant: ['tabular-nums'] },
  stamp: { color: '#fff', fontWeight: '900', fontSize: 12, letterSpacing: 1, backgroundColor: 'rgba(0,0,0,0.65)', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6, overflow: 'hidden', transform: [{ rotate: '-10deg' }] },
  refresh: { backgroundColor: colors.surface2, gap: 2 },
  refreshText: { color: colors.text, fontWeight: '900', fontSize: 15 },
  refreshSub: { color: colors.textDim, fontWeight: '800', fontSize: 13 },
});
