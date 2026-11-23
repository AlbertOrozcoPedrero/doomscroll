import { useRef, useState } from 'react';
import { Anchor, anchorFor, Popover, ViewRef } from './Popover';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { RichText } from './Chips';
import { Icon, IconText } from './Icons';
import { BOSS_MAP } from '../game/bosses';
import { describeBuff } from '../game/items';
import { TYPES } from '../game/content';
import { NightState } from '../game/types';
import { colors } from '../theme';
import { tourAllows, tourNotify, tourRef } from '../tour/tour';

/** One active effect: who it's from, the full rule, and a short form for the banner. */
export interface ActiveEffect {
  source: string;
  text: string;
  short: string;
}

/**
 * What's active, by how long it lasts. Tonight = tonight's boss (boss nights only), items you
 * used and skip buffs. Week = effects that last the whole week (none in the game yet: the
 * section only shows once something gives one).
 */
export function activeEffects(night: NightState): { week: ActiveEffect[]; tonight: ActiveEffect[]; run: ActiveEffect[]; log: ActiveEffect[] } {
  const tonight: ActiveEffect[] = [];
  if (night.boss) {
    const b = BOSS_MAP[night.boss];
    tonight.push({ source: `${b.icon} ${b.name} · ${b.tier === 'minor' ? 'Saturday boss' : 'boss'}`, text: b.description, short: `${b.icon} ${b.name}` });
  }
  for (const bf of night.buffs) tonight.push({ source: bf.source, text: describeBuff(bf), short: describeBuff(bf) });
  // reported categories show up less for the rest of tonight
  for (const t of TYPES) {
    const w = night.reportWeights[t.id];
    if (w === undefined || w >= 1) continue;
    const pct = Math.round((1 - w) * 100);
    tonight.push({ source: `[icon:flag] Reported ${t.label}`, text: `[type:${t.id}] shows up −${pct}% tonight`, short: `[icon:flag] [type:${t.id}] −${pct}%` });
  }
  // levels earned tonight (items / events): already active, kept for the rest of the run
  const run: ActiveEffect[] = [];
  const d = night.runDelta ?? {};
  for (const t of TYPES) {
    const see = d.catSeen?.[t.id] ?? 0;
    const like = d.catLike?.[t.id] ?? 0;
    const bias = d.typeBias?.[t.id] ?? 0;
    const sg = (v: number) => (v > 0 ? `+${v}` : `−${-v}`);
    if (see) run.push({ source: 'Category upgrade', text: `[see] [type:${t.id}] ${sg(see)} level`, short: `[see] [type:${t.id}] ${sg(see)}` });
    if (like) run.push({ source: 'Category upgrade', text: `[like] [type:${t.id}] ${sg(like)} level`, short: `[like] [type:${t.id}] ${sg(like)}` });
    if (bias) run.push({ source: 'Feed', text: `[type:${t.id}] frequency ${sg(bias)} level`, short: `[type:${t.id}] ${sg(bias)}` });
  }
  // what triggers did tonight, newest first
  const log = (night.eventLog ?? []).slice(-8).reverse().map((e) => ({ source: e.source, text: e.text, short: e.text }));
  return { week: [], tonight, run, log };
}

/**
 * Full-width banner right above the effects box: "WEEK: … · TONIGHT: …" on one line.
 * Tap to open the dropdown with every effect listed under WEEK and TONIGHT.
 */
export function ActiveBanner({ night, open, onToggle }: { night: NightState; open: boolean; onToggle: () => void }) {
  // the "Triggered" log isn't shown here (it was noise): only what's active
  const { week, tonight, run } = activeEffects(night);
  if (!week.length && !tonight.length && !run.length) return null;
  const summary = [
    run.length ? `RUN: ${run.map((e) => e.short).join(' · ')}` : '',
    week.length ? `WEEK: ${week.map((e) => e.short).join(' · ')}` : '',
    tonight.length ? `TONIGHT: ${tonight.map((e) => e.short).join(' · ')}` : '',
  ]
    .filter(Boolean)
    .join('  //  ');
  const [cut, setCut] = useState(false);
  const color = night.boss ? (BOSS_MAP[night.boss].tier === 'minor' ? MINOR_BOSS_COLOR : BOSS_COLOR) : BANNER_COLOR;
  return (
    <View style={styles.wrap} pointerEvents="box-none">
      <Pressable onPress={onToggle} style={[styles.banner, { backgroundColor: color }, open && styles.bannerOpen]} ref={tourRef("active-banner")} testID="active-banner">
        {/* one line only: what doesn't fit is cut at a whole line and ends in "…" */}
        <View style={styles.summary}>
          <View onLayout={(e) => setCut(e.nativeEvent.layout.height > SUMMARY_H + 2)}>
            <RichText text={summary} size={12} iconTypes />
          </View>
          {cut && (
            <View style={[styles.more, { backgroundColor: color }]} pointerEvents="none">
              <Text style={styles.moreText}>…</Text>
            </View>
          )}
        </View>
        <View style={{ transform: [{ rotate: open ? '-90deg' : '90deg' }] }}>
          <Icon name="arrow" size={14} color="#fff" shadow={false} />
        </View>
      </Pressable>
      {open && (
        // attached to the banner: same colour, square corners where they meet, a thin line for the split
        <View style={[styles.drop, { backgroundColor: color }]} testID="active-effects">
          <ScrollView style={{ maxHeight: 320 }} contentContainerStyle={{ gap: 10 }}>
            <Section title="Week" items={week} prefix="week" />
            <Section title="Tonight" items={tonight} prefix="tonight" />
            <Section title="Earned tonight · rest of the run" items={run} prefix="run" />
          </ScrollView>
        </View>
      )}
    </View>
  );
}

function Section({ title, items, prefix }: { title: string; items: ActiveEffect[]; prefix: string }) {
  if (!items.length) return null;
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.section}>{title}</Text>
      {items.map((e, i) => (
        <View key={i} style={styles.item} testID={`active-${prefix}-${i}`}>
          {e.source.includes('[') ? <RichText text={e.source} size={14} /> : <IconText style={styles.itemSource}>{e.source}</IconText>}
          {/* what it does, indented under its name */}
          <View style={styles.itemText}>
            <Text style={styles.dot}>•</Text>
            <View style={{ flexShrink: 1 }}>
              <RichText text={e.text} size={13} />
            </View>
          </View>
        </View>
      ))}
    </View>
  );
}

/** the banner's one line of chips */
const SUMMARY_H = 20;
const BANNER_COLOR = 'rgb(98,72,214)';
const BOSS_COLOR = 'rgb(190,48,45)';
const MINOR_BOSS_COLOR = 'rgb(196,110,24)';

const styles = StyleSheet.create({
  tileInner: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  tileOpen: { borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
  tile: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 30, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12 },
  tileSummary: { flex: 1, maxHeight: 34, overflow: 'hidden' },
  wrap: { zIndex: 20 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 28, paddingHorizontal: 10, borderRadius: 10 },
  bannerOpen: { borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
  summary: { flex: 1, height: SUMMARY_H, overflow: 'hidden', justifyContent: 'flex-start' },
  more: { position: 'absolute', right: 0, top: 0, bottom: 0, paddingLeft: 6, justifyContent: 'center' },
  moreText: { color: '#fff', fontWeight: '900', fontSize: 13 },
  itemText: { flexDirection: 'row', gap: 6, paddingLeft: 12 },
  dot: { color: 'rgba(255,255,255,0.8)', fontSize: 13, lineHeight: 18 },
  drop: { position: 'absolute', top: 28, left: 0, right: 0, borderBottomLeftRadius: 10, borderBottomRightRadius: 10, padding: 12, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.35)', shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 12, shadowOffset: { width: 0, height: 6 } },
  section: { color: 'rgba(255,255,255,0.75)', fontWeight: '900', fontSize: 11, letterSpacing: 1.2, textTransform: 'uppercase' },
  item: { gap: 4 },
  itemSource: { color: colors.text, fontWeight: '800', fontSize: 14 },
});

/**
 * Bento layout: the same "what's active" banner as a box at the top of the bento (the HUD row goes away and
 * the post's effects move up). Tapping it opens the same details, as a popover under it.
 */
export function ActiveTile({ night }: { night: NightState }) {
  const { week, tonight, run } = activeEffects(night);
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const size = useRef({ w: 0, h: 0 });
  const ref = useRef<ViewRef>(null);
  if (!week.length && !tonight.length && !run.length) return null;
  const summary = [
    run.length ? `RUN: ${run.map((e) => e.short).join(' · ')}` : '',
    week.length ? `WEEK: ${week.map((e) => e.short).join(' · ')}` : '',
    tonight.length ? `TONIGHT: ${tonight.map((e) => e.short).join(' · ')}` : '',
  ]
    .filter(Boolean)
    .join('  //  ');
  const color = night.boss ? (BOSS_MAP[night.boss].tier === 'minor' ? MINOR_BOSS_COLOR : BOSS_COLOR) : BANNER_COLOR;
  return (
    <>
      <Pressable
        ref={(el) => {
          ref.current = el;
          tourRef('active-banner')(el);
        }}
        onPress={(e) => {
          // the tour waits for this the same as for the banner
          if (!tourAllows('open:active')) return;
          anchorFor(e, ref, size.current, setAnchor);
          tourNotify('open:active');
        }}
        onLayout={(e) => (size.current = { w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
        style={[styles.tile, { backgroundColor: color }, anchor && styles.tileOpen]}
        testID="active-tile"
      >
        {/* (its content takes no touches: the tap must land on the tile itself, so its position is the tile's) */}
        <View style={styles.tileInner} pointerEvents="none">
          <View style={styles.tileSummary}>
            <RichText text={summary} size={12} iconTypes />
          </View>
          <View style={{ transform: [{ rotate: anchor ? '-90deg' : '90deg' }] }}>
            <Icon name="arrow" size={14} color="#fff" shadow={false} />
          </View>
        </View>
      </Pressable>
      <Popover
        anchor={anchor}
        onClose={() => {
          setAnchor(null);
          tourNotify('close');
        }}
        color={color}
        attached
        testID="active-effects"
      >
        <Section title="Week" items={week} prefix="week" />
        <Section title="Tonight" items={tonight} prefix="tonight" />
        <Section title="Earned tonight · rest of the run" items={run} prefix="run" />
      </Popover>
    </>
  );
}
