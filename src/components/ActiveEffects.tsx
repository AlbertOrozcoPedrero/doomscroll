import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { RichText } from './Chips';
import { Icon, IconText } from './Icons';
import { BOSS_MAP } from '../game/bosses';
import { describeBuff } from '../game/items';
import { TYPES } from '../game/content';
import { NightState } from '../game/types';
import { colors } from '../theme';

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
export function activeEffects(night: NightState): { week: ActiveEffect[]; tonight: ActiveEffect[] } {
  const tonight: ActiveEffect[] = [];
  if (night.boss) {
    const b = BOSS_MAP[night.boss];
    tonight.push({ source: `${b.icon} ${b.name} · boss`, text: b.description, short: `${b.icon} ${b.name}` });
  }
  for (const bf of night.buffs) tonight.push({ source: bf.source, text: describeBuff(bf), short: describeBuff(bf) });
  // reported categories show up less for the rest of tonight
  for (const t of TYPES) {
    const w = night.reportWeights[t.id];
    if (w === undefined || w >= 1) continue;
    const pct = Math.round((1 - w) * 100);
    tonight.push({ source: `[icon:flag] Reported ${t.label}`, text: `[type:${t.id}] shows up −${pct}% tonight`, short: `[icon:flag] [type:${t.id}] −${pct}%` });
  }
  return { week: [], tonight };
}

/**
 * Full-width banner right above the effects box: "WEEK: … · TONIGHT: …" on one line.
 * Tap to open the dropdown with every effect listed under WEEK and TONIGHT.
 */
export function ActiveBanner({ night, open, onToggle }: { night: NightState; open: boolean; onToggle: () => void }) {
  const { week, tonight } = activeEffects(night);
  if (!week.length && !tonight.length) return null;
  const summary = [week.length ? `WEEK: ${week.map((e) => e.short).join(' · ')}` : '', tonight.length ? `TONIGHT: ${tonight.map((e) => e.short).join(' · ')}` : '']
    .filter(Boolean)
    .join('  //  ');
  return (
    <View style={styles.wrap} pointerEvents="box-none">
      <Pressable onPress={onToggle} style={[styles.banner, night.boss && styles.bannerBoss]} testID="active-banner">
        <View style={styles.summary}>
          <RichText text={summary} size={12} />
        </View>
        <View style={{ transform: [{ rotate: open ? '-90deg' : '90deg' }] }}>
          <Icon name="arrow" size={14} color="#fff" shadow={false} />
        </View>
      </Pressable>
      {open && (
        <View style={styles.drop} testID="active-effects">
          <ScrollView style={{ maxHeight: 320 }} contentContainerStyle={{ gap: 10 }}>
            <Section title="Week" items={week} prefix="week" />
            <Section title="Tonight" items={tonight} prefix="tonight" />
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
          <RichText text={e.text} size={13} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { zIndex: 20 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 28, paddingHorizontal: 10, borderRadius: 10, backgroundColor: 'rgba(124,92,255,0.85)' },
  bannerBoss: { backgroundColor: 'rgba(229,57,53,0.85)' },
  summary: { flex: 1, height: 20, overflow: 'hidden', justifyContent: 'center' },
  drop: { position: 'absolute', top: 32, left: 0, right: 0, backgroundColor: 'rgba(20,18,32,0.97)', borderRadius: 14, padding: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
  section: { color: colors.textDim, fontWeight: '900', fontSize: 11, letterSpacing: 1.2, textTransform: 'uppercase' },
  item: { gap: 4 },
  itemSource: { color: colors.text, fontWeight: '800', fontSize: 14 },
});
