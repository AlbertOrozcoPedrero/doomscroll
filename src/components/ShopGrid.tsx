/**
 * The shop as an Instagram profile grid: a gapless 3×3 bento.
 *  - top row: today's offers (the same art, kind colours and price tags as the offer cards)
 *  - middle row: packs (the real pack art) on a random pattern of category icons
 *  - bottom row: Refresh, and Continue to the next night (2 cells) with tonight's target
 */
import { LinearGradient } from 'expo-linear-gradient';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { TYPE_IDS } from '../game/content';
import { offerCost, packCost, PACK_MAP } from '../game/shop';
import { rngFor } from '../game/rng';
import { SaveData, ShopState, TypeId } from '../game/types';
import { colors, short } from '../theme';
import { tourRef } from '../tour/tour';
import { Brain, Icon, IconText, TypeIcon } from './Icons';
import { Face, KIND_LOOK, shortName } from './OfferCard';
import { KIND_STYLE, PackArt } from './PackArt';

interface Props {
  save: SaveData;
  shop: ShopState;
  target: number;
  nights: number;
  refreshLabel: string;
  canRefresh: boolean;
  onOffer: (id: string) => void;
  onPeek: (id: string | null) => void;
  onPack: (id: string) => void;
  onRefresh: () => void;
  onStart: () => void;
}

/** Faint category icons scattered behind a pack (seeded by the offer: same all morning, new tomorrow) */
function Pattern({ seed, size, color }: { seed: string; size: number; color: string }) {
  const icons = useMemo(() => {
    const r = rngFor(seed.split('').reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7) >>> 0, 'pattern');
    const types = TYPE_IDS.filter((t) => t !== 'ads') as TypeId[];
    // a loose 3×3 grid, each icon nudged and turned a little
    return Array.from({ length: 9 }, (_, i) => ({
      type: types[Math.floor(r() * types.length)],
      x: ((i % 3) + 0.2 + r() * 0.5) * (size / 3),
      y: (Math.floor(i / 3) + 0.2 + r() * 0.5) * (size / 3),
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

export function ShopGrid({ save, shop, target, nights, refreshLabel, canRefresh, onOffer, onPeek, onPack, onRefresh, onStart }: Props) {
  const { width } = useWindowDimensions();
  const cell = width / 3;
  const offers = shop.offers.slice(0, 3);
  const packs = shop.packs.slice(0, 3);
  return (
    <View style={[styles.grid, { width }]} testID="shop-grid">
      {/* row 1: offers */}
      {[0, 1, 2].map((i) => {
        const o = offers[i];
        if (!o) return <View key={`o${i}`} style={[styles.cell, styles.empty, { width: cell, height: cell }]} />;
        const look = KIND_LOOK[o.kind];
        const cost = offerCost(save, o);
        const poor = cost === null || save.dopamine < cost;
        return (
          <Pressable
            key={o.id}
            onPress={() => onOffer(o.id)}
            onLongPress={() => onPeek(o.id)}
            onPressOut={() => onPeek(null)}
            delayLongPress={280}
            style={{ width: cell, height: cell }}
            ref={tourRef(`offer-${o.id}`)}
            testID={`offer-${o.id}`}
          >
            <LinearGradient colors={[look.from, look.to]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.cell, { width: cell, height: cell }, o.sold && { opacity: 0.4 }]}>
              <Text style={styles.kind}>{look.label}</Text>
              <View style={styles.art}>
                <Face kind={o.kind} keyId={o.key} width={cell * 0.78} />
              </View>
              <Text style={styles.name} numberOfLines={1}>
                {shortName(o.kind, o.key)}
              </Text>
            </LinearGradient>
            {!o.sold && (
              <View style={[styles.price, poor && styles.pricePoor]} pointerEvents="none">
                <IconText style={styles.priceText}>{cost === null ? 'Full' : `🧠 ${cost}`}</IconText>
              </View>
            )}
            {o.sold && (
              <View style={[StyleSheet.absoluteFill, styles.center]} pointerEvents="none">
                <Text style={styles.stamp}>{o.kind === 'friends' ? 'SENT' : 'SOLD'}</Text>
              </View>
            )}
          </Pressable>
        );
      })}

      {/* row 2: packs */}
      {[0, 1, 2].map((i) => {
        const p = packs[i];
        if (!p) return <View key={`p${i}`} style={[styles.cell, styles.empty, { width: cell, height: cell }]} />;
        const def = PACK_MAP[p.packId];
        const k = KIND_STYLE[def.kind];
        const cost = packCost(save, def.id);
        return (
          <View key={p.id} style={[styles.cell, styles.center, { width: cell, height: cell, backgroundColor: `${k.to}40` }]}>
            <Pattern seed={p.id} size={cell} color={k.from} />
            <PackArt def={def} price={cost} width={cell * 0.42} state={p.sold ? 'sold' : save.dopamine >= cost ? 'buy' : 'poor'} onPress={() => onPack(p.id)} testID={`pack-${p.id}`} />
          </View>
        );
      })}

      {/* row 3: refresh + continue */}
      <Pressable onPress={onRefresh} disabled={!canRefresh} style={[styles.cell, styles.center, styles.refresh, { width: cell, height: cell }, !canRefresh && { opacity: 0.45 }]} testID="reroll">
        <Icon name="refresh" size={cell * 0.24} color={colors.text} strokeWidth={2.2} shadow={false} />
        <Text style={styles.refreshText}>Refresh</Text>
        <IconText style={styles.refreshSub}>{refreshLabel}</IconText>
      </Pressable>
      <Pressable onPress={onStart} style={[styles.cell, styles.center, styles.start, { width: cell * 2, height: cell }]} ref={tourRef('start-night')} testID="start-night">
        <Text style={styles.startText}>Continue to Night {save.day} ›</Text>
        <View style={styles.startSub}>
          <Text style={styles.startSubText}>Night {save.day}/{nights} · target</Text>
          <Brain size={14} />
          <Text style={styles.startSubText}>{short(target)}</Text>
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { overflow: 'hidden' },
  center: { alignItems: 'center', justifyContent: 'center' },
  empty: { backgroundColor: colors.surface },
  kind: { position: 'absolute', top: 6, left: 7, color: 'rgba(255,255,255,0.85)', fontWeight: '900', fontSize: 9, letterSpacing: 1 },
  art: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 10 },
  name: { color: '#fff', fontWeight: '900', fontSize: 12, textAlign: 'center', paddingHorizontal: 6, paddingBottom: 7, textShadowColor: 'rgba(0,0,0,0.4)', textShadowRadius: 3 },
  price: { position: 'absolute', top: 5, right: 5, backgroundColor: '#fff6d6', borderRadius: 8, paddingHorizontal: 6, paddingVertical: 1.5 },
  pricePoor: { backgroundColor: '#bdbdc7' },
  priceText: { color: '#1a1a1a', fontWeight: '900', fontSize: 11, fontVariant: ['tabular-nums'] },
  stamp: { color: '#fff', fontWeight: '900', fontSize: 12, letterSpacing: 1, backgroundColor: 'rgba(0,0,0,0.65)', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6, overflow: 'hidden', transform: [{ rotate: '-10deg' }] },
  refresh: { backgroundColor: colors.surface2, gap: 2 },
  refreshText: { color: colors.text, fontWeight: '900', fontSize: 14 },
  refreshSub: { color: colors.textDim, fontWeight: '800', fontSize: 12 },
  start: { backgroundColor: colors.accent, gap: 4 },
  startText: { color: '#fff', fontWeight: '900', fontSize: 18 },
  startSub: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  startSubText: { color: 'rgba(255,255,255,0.85)', fontWeight: '800', fontSize: 13 },
});
