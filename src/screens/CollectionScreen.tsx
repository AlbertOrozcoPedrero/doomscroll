/**
 * Collection (main menu): every friend, upgrade, boss and post layer (rarities, filters, hashtags) in the game.
 *
 *   tabs      Upgrades · Bosses (with counts)
 *   group     one chip per group (what kind of effect), with counts; tap again to clear
 *   category  icon-only category chips: show what mentions any of the picked categories
 *   value     Seen / Like chips: show what touches any of them
 *   sort      Group (sections) · Rarity (sections) · A–Z (one list); sections fold up when tapped
 *
 * No search bar: a couple of taps narrow dozens of entries down to a handful.
 */
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ActionChip, RichText, TypeChip } from '../components/Chips';
import { RarityBadge } from '../components/RarityBadge';
import { LayerMark } from '../components/PostLook';
import { Glyph, Icon, TypeIcon, UpgradeGlyph } from '../components/Icons';
import type { Balance } from '../game/balance';
import { collectionEntries, CollectionEntry, CollectionTab, GROUPS, groupCounts, RARITY_LABEL, SortBy, ValueTag, viewCollection } from '../game/collection';
import { TYPES_DISPLAY } from '../game/content';
import { TypeId } from '../game/types';
import { colors } from '../theme';
import { useHardwareBack } from '../components/useHardwareBack';

const TABS: { id: CollectionTab; label: string }[] = [
  { id: 'friends', label: 'Friends' },
  { id: 'upgrades', label: 'Upgrades' },
  { id: 'bosses', label: 'Bosses' },
  { id: 'layers', label: 'Layers' },
];
const SORTS: { id: SortBy; label: string }[] = [
  { id: 'group', label: 'Group' },
  { id: 'rarity', label: 'Rarity' },
  { id: 'name', label: 'A–Z' },
];
const VALUES: ValueTag[] = ['see', 'like'];

export function CollectionScreen({ b, onBack }: { b: Balance; onBack: () => void }) {
  useHardwareBack(onBack);
  const insets = useSafeAreaInsets();
  const all = useMemo(() => collectionEntries(b), [b]);
  const [tab, setTab] = useState<CollectionTab>('upgrades');
  const [group, setGroup] = useState<string | null>(null);
  const [types, setTypes] = useState<TypeId[]>([]);
  const [values, setValues] = useState<ValueTag[]>([]);
  const [sort, setSort] = useState<SortBy>('group');
  const [folded, setFolded] = useState<string[]>([]);

  const sections = viewCollection(all, { tab, group, types, values, sort });
  const shown = sections.reduce((n, s) => n + s.entries.length, 0);
  const counts = groupCounts(all, tab);
  const inTab = all.filter((e) => e.tab === tab);
  // only the filters that can narrow this tab down
  const tabTypes = TYPES_DISPLAY.filter((t) => inTab.some((e) => e.types.includes(t.id)));
  const tabValues = VALUES.filter((v) => inTab.some((e) => e.values.includes(v)));
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const switchTab = (t: CollectionTab) => {
    setTab(t);
    if (t === 'layers' && sort === 'rarity') setSort('group');
    setGroup(null);
    setTypes([]);
    setValues([]);
    setFolded([]);
  };
  const filtering = group !== null || types.length > 0 || values.length > 0;

  return (
    <View style={[StyleSheet.absoluteFill, styles.root]} testID="collection-screen">
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <Pressable onPress={onBack} hitSlop={12} style={styles.backBtn} testID="collection-back">
          <Icon name="back" size={22} color="#fff" shadow={false} />
        </Pressable>
        <Text style={styles.title}>Collection</Text>
      </View>

      {/* tabs */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row} style={styles.rowWrap}>
        {TABS.map((t) => (
          <Pressable key={t.id} onPress={() => switchTab(t.id)} style={[styles.tab, tab === t.id && styles.tabOn]} testID={`col-tab-${t.id}`}>
            <Text style={[styles.tabText, tab === t.id && styles.tabTextOn]}>
              {t.label} <Text style={styles.count}>{all.filter((e) => e.tab === t.id).length}</Text>
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {/* groups */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row} style={styles.rowWrap}>
        {GROUPS[tab]
          .filter((g) => counts[g.id] > 0)
          .map((g) => (
            <Pressable key={g.id} onPress={() => setGroup(group === g.id ? null : g.id)} style={[styles.chip, group === g.id && styles.chipOn]} testID={`col-group-${g.id}`}>
              <Text style={[styles.chipText, group === g.id && styles.chipTextOn]}>
                {g.label} <Text style={styles.count}>{counts[g.id]}</Text>
              </Text>
            </Pressable>
          ))}
      </ScrollView>

      {/* categories and values */}
      {(tabTypes.length > 0 || tabValues.length > 0) && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row} style={styles.rowWrap}>
          {tabValues.map((v) => (
            <Pressable key={v} onPress={() => setValues(toggle(values, v))} style={[styles.iconToggle, values.includes(v) && styles.toggleOn]} testID={`col-value-${v}`}>
              <ActionChip action={v} small />
            </Pressable>
          ))}
          {tabValues.length > 0 && tabTypes.length > 0 && <View style={styles.sep} />}
          {tabTypes.map((t) => (
            <Pressable key={t.id} onPress={() => setTypes(toggle(types, t.id))} style={[styles.iconToggle, types.includes(t.id) && styles.toggleOn]} testID={`col-type-${t.id}`}>
              <TypeChip type={t.id} small iconOnly />
            </Pressable>
          ))}
        </ScrollView>
      )}

      {/* sort + what's shown */}
      <View style={styles.sortRow}>
        <Text style={styles.shown} testID="col-shown">
          {shown} shown
        </Text>
        {filtering && (
          <Pressable
            onPress={() => {
              setGroup(null);
              setTypes([]);
              setValues([]);
            }}
            hitSlop={8}
            testID="col-clear"
          >
            <Text style={styles.clear}>Clear filters</Text>
          </Pressable>
        )}
        <View style={{ flex: 1 }} />
        {/* (layers have no rarity of their own to sort by) */}
        {SORTS.filter((s) => !(tab === 'layers' && s.id === 'rarity')).map((s) => (
          <Pressable key={s.id} onPress={() => setSort(s.id)} style={[styles.sortBtn, sort === s.id && styles.sortOn]} testID={`col-sort-${s.id}`}>
            <Text style={[styles.sortText, sort === s.id && styles.tabTextOn]}>{s.label}</Text>
          </Pressable>
        ))}
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 24, gap: 8 }}>
        {sections.length === 0 && <Text style={styles.empty}>Nothing matches these filters.</Text>}
        {sections.map((s) => {
          const isFolded = folded.includes(s.key);
          return (
            <View key={s.key} style={{ gap: 8 }}>
              {s.title && (
                <Pressable onPress={() => setFolded(toggle(folded, s.key))} style={styles.sectionHead} testID={`col-section-${s.key}`}>
                  <View style={{ transform: [{ rotate: isFolded ? '0deg' : '90deg' }] }}>
                    <Icon name="arrow" size={12} color="#cfc8ee" shadow={false} />
                  </View>
                  <Text style={styles.sectionTitle}>{s.title}</Text>
                  <Text style={styles.count}>{s.entries.length}</Text>
                </Pressable>
              )}
              {!isFolded && s.entries.map((e) => <EntryRow key={e.id} e={e} />)}
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

function EntryLook({ e }: { e: CollectionEntry }) {
  const box = (child: React.ReactNode) => <View style={styles.lookBox}>{child}</View>;
  if (e.look.kind === 'type') return box(<TypeIcon type={e.look.id as TypeId} size={24} />);
  if (e.look.kind === 'upgrade') return box(<UpgradeGlyph emoji={e.look.id} size={22} />);
  if (e.look.kind === 'friend') return box(<Text style={{ fontSize: 22 }}>{e.look.id}</Text>);
  // a layer: its mark, as on a post (the rarity's icon, the filter's glyph, the hashtag's #)
  if (e.look.kind === 'layer') {
    const [layer, id] = e.look.id.split(':') as ['rarity' | 'filter' | 'seal', string];
    return box(<LayerMark layer={layer} id={id} size={28} />);
  }
  return box(<Glyph emoji={e.look.id} size={24} mono />);
}

function EntryRow({ e }: { e: CollectionEntry }) {
  return (
    <View style={styles.entry} testID={`col-entry-${e.id}`}>
      <EntryLook e={e} />
      <View style={{ flex: 1, gap: 3 }}>
        <View style={styles.nameRow}>
          <Text style={styles.name}>{e.name}</Text>
          {e.rarity && (
            <View style={styles.rarity}>
              <RarityBadge rarity={e.rarity} size={16} />
              <Text style={styles.rarityText}>{RARITY_LABEL[e.rarity]}</Text>
            </View>
          )}
        </View>
        <RichText text={e.description} size={13} iconTypes />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingBottom: 6 },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.text, fontWeight: '900', fontSize: 26 },
  rowWrap: { flexGrow: 0, flexShrink: 0 },
  row: { gap: 6, paddingHorizontal: 16, paddingVertical: 5, alignItems: 'center' },
  tab: { paddingHorizontal: 11, paddingVertical: 7, borderRadius: 11, backgroundColor: colors.surface },
  tabOn: { backgroundColor: colors.accent2 },
  tabText: { color: colors.textDim, fontWeight: '800', fontSize: 13 },
  tabTextOn: { color: '#fff' },
  count: { color: 'rgba(255,255,255,0.45)', fontWeight: '800', fontSize: 12 },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.15)' },
  chipOn: { borderColor: colors.accent, backgroundColor: 'rgba(255,59,120,0.18)' },
  chipText: { color: '#d8d3ee', fontWeight: '800', fontSize: 12 },
  chipTextOn: { color: '#fff' },
  iconToggle: { padding: 3, borderRadius: 9, borderWidth: 1.5, borderColor: 'transparent', opacity: 0.6 },
  toggleOn: { borderColor: colors.accent, opacity: 1, backgroundColor: 'rgba(255,59,120,0.18)' },
  sep: { width: 1, height: 20, backgroundColor: 'rgba(255,255,255,0.15)', marginHorizontal: 2 },
  sortRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 8, flexShrink: 0 },
  shown: { color: colors.textDim, fontSize: 12, fontWeight: '700' },
  clear: { color: colors.accent, fontSize: 12, fontWeight: '800', marginLeft: 6 },
  sortBtn: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 9, backgroundColor: colors.surface },
  sortOn: { backgroundColor: colors.accent2 },
  sortText: { color: colors.textDim, fontWeight: '800', fontSize: 12 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  sectionTitle: { color: '#e4e0f6', fontWeight: '900', fontSize: 13, letterSpacing: 1.2, textTransform: 'uppercase' },
  entry: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderRadius: 14, padding: 10 },
  lookBox: { width: 40, height: 40, borderRadius: 10, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  name: { color: colors.text, fontWeight: '900', fontSize: 15 },
  rarity: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  rarityText: { color: colors.textDim, fontSize: 11, fontWeight: '800' },
  empty: { color: colors.textDim, textAlign: 'center', marginTop: 30 },
});
