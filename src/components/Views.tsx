/**
 * How many people have seen a post: its edition (Rare / Trending / Viral) shown as a view count, not as a
 * chip (a chip reads like a #tag). On the post it sits above the like heart; it's not a button.
 *   common   a few hundred / thousand views, plain
 *   rare     tens of thousands       gold, ✨   +Points
 *   trending hundreds of thousands   cyan, ⚡   +Mult
 *   viral    millions                pink, 🔥   ×Mult
 */
import { StyleSheet, Text, View } from 'react-native';
import { getBalance } from '../game/balance';
import { Rarity } from '../game/types';
import { Icon, IconName } from './Icons';
import { colors } from '../theme';

export const VIEWS_COLOR: Record<Rarity, string> = { common: '#ffffff', rare: colors.gold, trending: '#4fd1ff', viral: '#ff4dd2' };
const ICON: Record<Exclude<Rarity, 'common'>, IconName> = { rare: 'sparkle', trending: 'bolt', viral: 'flame' };
const NAME: Record<Rarity, string> = { common: 'Common', rare: 'Rare', trending: 'Trending', viral: 'Viral' };
/** the range of views of each edition (log-uniform between them) */
const RANGE: Record<Rarity, [number, number]> = { common: [300, 9_800], rare: [12_000, 96_000], trending: [120_000, 960_000], viral: [1_200_000, 48_000_000] };

/** A stable 0..1 from a string (the same post always has the same views) */
function unit(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return ((h >>> 0) % 10_000) / 10_000;
}

export function viewsOf(seed: string, rarity: Rarity) {
  const [lo, hi] = RANGE[rarity];
  return Math.round(Math.exp(Math.log(lo) + (Math.log(hi) - Math.log(lo)) * unit(seed)));
}

/** 840 · 9.8K · 96K · 1.2M · 48M */
export function fmtViews(n: number) {
  const short = (v: number, s: string) => `${v < 10 ? v.toFixed(1).replace(/\.0$/, '') : Math.round(v)}${s}`;
  if (n >= 1_000_000) return short(n / 1_000_000, 'M');
  if (n >= 1_000) return short(n / 1_000, 'K');
  return `${n}`;
}

/** What the edition adds to both values: "+20", "+3 Mult", "×1.5" */
export function editionBonus(rarity: Rarity) {
  const e = getBalance().editions;
  return rarity === 'rare' ? `+${e.rarePoints}` : rarity === 'trending' ? `+${e.trendingMult} Mult` : rarity === 'viral' ? `×${e.viralXMult}` : '';
}

/** On the post, above the like heart: an eye and the views; special editions glow in their colour, with their bonus */
export function ViewsMeter({ seed, rarity, testID = 'views-meter' }: { seed: string; rarity: Rarity; testID?: string }) {
  const n = viewsOf(seed, rarity);
  const c = VIEWS_COLOR[rarity];
  const special = rarity !== 'common';
  return (
    <View
      pointerEvents="none"
      style={styles.meter}
      testID={testID}
      accessible
      accessibilityLabel={`Seen by ${fmtViews(n)}${special ? ` · ${NAME[rarity]}: ${editionBonus(rarity)} on Seen and Like` : ''}`}
    >
      <View style={[styles.eye, special && { borderColor: c, backgroundColor: 'rgba(16,14,28,0.55)', shadowColor: c, shadowOpacity: 0.9, shadowRadius: 8 }]}>
        <Icon name="eye" size={22} color={special ? c : '#fff'} strokeWidth={2.2} />
        {special && (
          <View style={[styles.corner, { backgroundColor: c }]} testID={`${testID}-${rarity}`}>
            <Icon name={ICON[rarity]} size={11} color="#1a1426" strokeWidth={2.8} shadow={false} />
          </View>
        )}
      </View>
      <Text style={[styles.count, special && { color: c }]} testID={`${testID}-count`}>
        {fmtViews(n)}
      </Text>
      {special && (
        <View style={[styles.bonus, { backgroundColor: c }]}>
          <Text style={styles.bonusText} numberOfLines={1}>
            {editionBonus(rarity)}
          </Text>
        </View>
      )}
    </View>
  );
}

/** In a line of text (post info, your feed): "👁 48M" in the edition's colour; `bonus`: then its icon and "×1.5" */
export function ViewsLine({ seed, rarity, bonus = false, testID }: { seed: string; rarity: Rarity; bonus?: boolean; testID?: string }) {
  const c = VIEWS_COLOR[rarity];
  const special = rarity !== 'common';
  return (
    <View style={styles.line} testID={testID} accessible accessibilityLabel={`Seen by ${fmtViews(viewsOf(seed, rarity))}${special ? `, ${NAME[rarity]}` : ''}`}>
      <Icon name="eye" size={14} color={special ? c : 'rgba(255,255,255,0.7)'} strokeWidth={2.4} shadow={false} />
      <Text style={[styles.lineText, { color: special ? c : 'rgba(255,255,255,0.7)' }]}>{fmtViews(viewsOf(seed, rarity))}</Text>
      {special && bonus && (
        <>
          <Icon name={ICON[rarity]} size={12} color={c} strokeWidth={2.6} shadow={false} />
          <Text style={[styles.lineText, { color: c }]}>{editionBonus(rarity)}</Text>
        </>
      )}
    </View>
  );
}

const shadow = { textShadowColor: 'rgba(0,0,0,0.6)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4 };

const styles = StyleSheet.create({
  meter: { alignItems: 'center' },
  eye: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.35)', backgroundColor: 'rgba(0,0,0,0.25)', shadowOffset: { width: 0, height: 0 } },
  corner: { position: 'absolute', top: -5, right: -6, width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: '#1a1426' },
  count: { color: '#fff', fontSize: 13, fontWeight: '900', marginTop: 3, ...shadow },
  bonus: { marginTop: 3, borderRadius: 7, paddingHorizontal: 5, paddingVertical: 1 },
  bonusText: { color: '#1a1426', fontSize: 11, fontWeight: '900' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  lineText: { fontSize: 13, fontWeight: '900' },
});

/** An edition named in text ("they go ✨Rare"): its icon and name in its colour, no box (a box reads like a #tag) */
export function EditionName({ rarity }: { rarity: Exclude<Rarity, 'common'> }) {
  const c = VIEWS_COLOR[rarity];
  return (
    <View style={styles.line} testID={`edition-${rarity}`}>
      <Icon name={ICON[rarity]} size={13} color={c} strokeWidth={2.6} shadow={false} />
      <Text style={[styles.lineText, { color: c }]}>{NAME[rarity]}</Text>
    </View>
  );
}
