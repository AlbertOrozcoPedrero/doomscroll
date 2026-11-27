/**
 * The shop as an endless Instagram profile grid, gapless. It repeats in blocks: the same 3 offers and
 * 3 packs (the real offer art / pack art), shuffled differently in every block, then a Refresh
 * square that closes the block (the blocks flow on in one grid). Every copy is the same offer: buy one and all copies are sold.
 * More blocks load as you scroll (the screen asks for them).
 *
 * Tap a tile: its details. Hold it a moment and drag it onto your friends / items bar to buy it (the screen
 * shows BUY there); a quick swipe still scrolls. While something is held the grid doesn't scroll.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { memo, useCallback, useMemo } from 'react';
import { FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { TYPE_IDS } from '../game/content';
import { offerCost, packCost, PACK_MAP } from '../game/shop';
import { rngFor } from '../game/rng';
import { PackOffer, SaveData, ShopOffer, ShopState, TypeId } from '../game/types';
import { colors } from '../theme';
import { Icon, IconText, TypeIcon } from './Icons';
import { Face, KIND_LOOK, shortName } from './OfferCard';
import { KIND_STYLE, PackArt } from './PackArt';
import { DragSource } from './DragSource';
import { Anchor } from './Popover';
import { useDrag } from '../state/drag';
import { useState } from 'react';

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

/** The block's order: its 6 entries shuffled, seeded by the shop (day, refreshes) and the block */
function blockOrder(shop: ShopState, b: number, vouchers: ShopOffer[]): Entry[] {
  const all: Entry[] = [
    ...shop.offers.slice(0, 3).map((o) => ({ kind: 'offer' as const, o })),
    ...vouchers.map((o) => ({ kind: 'offer' as const, o, voucher: true })),
    ...shop.packs.slice(0, 3).map((p) => ({ kind: 'pack' as const, p })),
  ];
  const r = rngFor(shop.day * 1000 + shop.rerolls * 37 + b, 'shop-grid');
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [all[i], all[j]] = [all[j], all[i]];
  }
  return all;
}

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

/** effectively endless (a cell list this long costs nothing: only what's on screen is drawn) */
const CELLS = 9 * 3000;
const DATA = Array.from({ length: CELLS }, (_, i) => i);

export function ShopGrid({ save, shop, header, bottomInset = 0, refreshLabel, canRefresh, onOffer, onPack, onRefresh }: Props) {
  const { width } = useWindowDimensions();
  // something in your hand: the grid holds still, and the tile it came from dims
  const [held, setHeld] = useState(false);
  const drag = useDrag((s) => s.drag);
  const heldId = drag?.kind === 'offer' || drag?.kind === 'pack' ? drag.id : null;
  const cell = width / 3;
  // each block's shuffle, worked out once per shop
  // the week's vouchers (vouchers mode) sit in every block too: 3 offers + 2 vouchers + 3 packs + Refresh = 3×3
  const vouchers = save.vouchers?.offers ?? [];
  const BLOCK = Math.min(3, shop.offers.length) + vouchers.length + Math.min(3, shop.packs.length) + 1;
  const orders = useMemo(() => new Map<number, Entry[]>(), [shop.day, shop.rerolls, shop.offers, shop.packs, vouchers]);
  const orderOf = (b: number) => {
    let o = orders.get(b);
    if (!o) orders.set(b, (o = blockOrder(shop, b, vouchers)));
    return o;
  };

  const offerTile = (o: ShopOffer, b: number, voucher = false) => {
    const look = KIND_LOOK[o.kind];
    const cost = offerCost(save, o);
    const poor = cost === null || save.clout < cost;
    // the first block's tiles are the "real" ones (tour targets and test ids); copies get a suffix
    const id = b === 0 ? `offer-${o.id}` : `offer-${o.id}-b${b}`;
    return (
      <DragSource
        // bought (sold / sent / used): it doesn't open or move anymore, like an opened pack
        disabled={o.sold}
        payload={() => ({ kind: 'offer', id: o.id, offerKind: o.kind, key: o.key, voucher })}
        onTap={(a) => onOffer(o.id, a)}
        onHeld={setHeld}
        style={{ width: cell, height: cell, opacity: heldId === o.id ? 0.35 : 1 }}
        testID={id}
        accessibilityLabel={shortName(o.kind, o.key)}
      >
        <LinearGradient colors={[look.from, look.to]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.cell, { width: cell, height: cell }, o.sold && { opacity: 0.4 }]}>
          <Text style={styles.kind}>{voucher ? 'VOUCHER' : look.label}</Text>
          {voucher && <Text style={styles.week}>this week</Text>}
          <View style={styles.art}>
            <Face kind={o.kind} keyId={o.key} width={cell * 0.78} />
          </View>
          <Text style={styles.name} numberOfLines={1}>
            {shortName(o.kind, o.key)}
          </Text>
        </LinearGradient>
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

  const packTile = (p: PackOffer, b: number) => {
    const def = PACK_MAP[p.packId];
    const k = KIND_STYLE[def.kind];
    const cost = packCost(save, def.id);
    return (
      <DragSource
        disabled={p.sold}
        payload={() => ({ kind: 'pack', id: p.id })}
        onTap={(a) => onPack(p.id, a)}
        onHeld={setHeld}
        style={[styles.cell, styles.center, { width: cell, height: cell, backgroundColor: `${k.to}40`, opacity: heldId === p.id ? 0.35 : 1 }]}
        testID={b === 0 ? `pack-${p.id}` : `pack-${p.id}-b${b}`}
        accessibilityLabel={def.name}
      >
        <Pattern seed={`${p.id}-${b}`} size={cell} color={k.from} />
        {/* (the tile takes the touch: tap = details, hold + drag = buy) */}
        <View pointerEvents="none">
          <PackArt def={def} price={cost} width={cell * 0.42} state={p.sold ? 'sold' : save.clout >= cost ? 'buy' : 'poor'} onPress={() => {}} />
        </View>
      </DragSource>
    );
  };

  const refreshTile = (b: number) => (
    // Refresh closes every block: everything since the last Refresh is one shop
    <Pressable onPress={onRefresh} disabled={!canRefresh} style={[styles.center, styles.refresh, { width: cell, height: cell }, !canRefresh && { opacity: 0.45 }]} testID={b === 0 ? 'reroll' : `reroll-b${b}`}>
      <Icon name="refresh" size={cell * 0.24} color={colors.text} strokeWidth={2.2} shadow={false} />
      <Text style={styles.refreshText}>Refresh</Text>
      <IconText style={styles.refreshSub}>{refreshLabel}</IconText>
    </Pressable>
  );

  const renderItem = ({ item: i }: { item: number }) => {
    const b = Math.floor(i / BLOCK);
    const pos = i % BLOCK;
    if (pos === BLOCK - 1) return refreshTile(b);
    const e = orderOf(b)[pos];
    if (!e) return <View style={[styles.cell, styles.empty, { width: cell, height: cell }]} />;
    return e.kind === 'offer' ? offerTile(e.o, b, e.voucher) : packTile(e.p, b);
  };

  return (
    <FlatList
      data={DATA}
      numColumns={3}
      keyExtractor={keyOf}
      renderItem={renderItem}
      // every row is one cell tall: no measuring
      getItemLayout={(_, index) => ({ length: cell, offset: cell * index, index })}
      initialNumToRender={15}
      maxToRenderPerBatch={9}
      windowSize={5}
      removeClippedSubviews
      ListHeaderComponent={header}
      scrollEnabled={!held}
      contentContainerStyle={{ paddingBottom: bottomInset + 24 }}
      // redraw the visible cells when what they show changes (prices, sold, refresh cost)
      extraData={`${heldId}|${save.clout}|${shop.day}|${shop.rerolls}|${shop.offers.map((o) => +o.sold).join('')}${shop.packs.map((p) => +p.sold).join('')}${vouchers.map((o) => +o.sold).join('')}|${refreshLabel}|${canRefresh}`}
      showsVerticalScrollIndicator={false}
      testID="shop-grid"
    />
  );
}

const keyOf = (i: number) => String(i);

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { overflow: 'hidden' },
  center: { alignItems: 'center', justifyContent: 'center' },
  empty: { backgroundColor: colors.surface },
  week: { position: 'absolute', bottom: 22, left: 0, right: 0, textAlign: 'center', color: 'rgba(255,255,255,0.8)', fontWeight: '800', fontSize: 9, letterSpacing: 0.5 },
  kind: { position: 'absolute', top: 6, left: 7, color: 'rgba(255,255,255,0.85)', fontWeight: '900', fontSize: 9, letterSpacing: 1 },
  art: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 10 },
  name: { color: '#fff', fontWeight: '900', fontSize: 12, textAlign: 'center', paddingHorizontal: 6, paddingBottom: 7, textShadowColor: 'rgba(0,0,0,0.4)', textShadowRadius: 3 },
  price: { position: 'absolute', top: 5, right: 5, backgroundColor: '#fff6d6', borderRadius: 8, paddingHorizontal: 6, paddingVertical: 1.5 },
  pricePoor: { backgroundColor: '#bdbdc7' },
  priceText: { color: '#1a1a1a', fontWeight: '900', fontSize: 11, fontVariant: ['tabular-nums'] },
  stamp: { color: '#fff', fontWeight: '900', fontSize: 12, letterSpacing: 1, backgroundColor: 'rgba(0,0,0,0.65)', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6, overflow: 'hidden', transform: [{ rotate: '-10deg' }] },
  refresh: { backgroundColor: colors.surface2, gap: 2 },
  refreshText: { color: colors.text, fontWeight: '900', fontSize: 15 },
  refreshSub: { color: colors.textDim, fontWeight: '800', fontSize: 13 },
});
