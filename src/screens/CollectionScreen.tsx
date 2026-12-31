/**
 * Collection (main menu): everything in the game (game/collection.ts).
 *
 *   tabs      Friends · Objects · Offers · Subscriptions · … (with counts)
 *   group     one chip per group (what kind of effect), with counts, if there's more than one; tap again to clear
 *   category  icon-only category chips: show what mentions any of the picked categories
 *   value     Seen / Like chips: show what touches any of them
 *   sort      Group (sections) · Rarity (sections, only where there are rarities) · A–Z (one list); sections fold up when tapped
 *
 * No search bar: a couple of taps narrow dozens of entries down to a handful.
 */
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Pressable } from '../components/Pressable';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ActionChip, RichText, TypeChip } from '../components/Chips';
import { RarityBadge } from '../components/RarityBadge';
import { LayerMark } from '../components/PostLook';
import { Icon, TypeIcon } from '../components/Icons';
import type { Balance } from '../game/balance';
import { collectionEntries, CollectionEntry, CollectionTab, GROUPS, groupCounts, hasRarity, RARITY_LABEL, SortBy, ValueTag, viewCollection } from '../game/collection';
import { TYPES_DISPLAY } from '../game/content';
import { TypeId } from '../game/types';
import { RARITY } from '../theme';
import { FONT, INK } from '../components/AnimeText';
import { CharacterFace } from '../components/Character';
import { CHARACTER_MAP } from '../game/characters';
import type { HandId } from '../game/hands';
import type { BossId, ObjectPackKind } from '../game/types';
import { BossPic } from '../components/BossPic';
import { ItemPic } from '../components/ItemPic';
import { VoucherPic } from '../components/ShopPics';
import { PackFace } from '../components/FriendShop';
import { Backdrop, S, ScreenHeader, sticker, StickerChip } from '../components/Sticker';
import { useHardwareBack } from '../components/useHardwareBack';
import { TipLines } from '../components/Tip';
import { tr } from '../i18n';

const TABS: { id: CollectionTab; label: string }[] = [
  { id: 'friends', label: tr('Friends') },
  { id: 'objects', label: tr('Objects') },
  { id: 'packs', label: tr('Offers') },
  { id: 'upgrades', label: tr('Subscriptions') },
  { id: 'hands', label: tr('Hits') },
  { id: 'abilities', label: tr('Abilities') },
  { id: 'achievements', label: tr('Achievements') },
  { id: 'bosses', label: tr('Bosses') },
  { id: 'layers', label: tr('Posts') },
];
const SORTS: { id: SortBy; label: string }[] = [
  { id: 'group', label: tr('Group') },
  { id: 'rarity', label: tr('Rarity') },
  { id: 'name', label: tr('A–Z') },
];
/** an entry's picture */
const LOOK = 48;
const VALUES: ValueTag[] = ['see', 'like'];

export function CollectionScreen({ b, wins, onBack }: { b: Balance; wins: Record<string, number>; onBack: () => void }) {
  useHardwareBack(onBack);
  const insets = useSafeAreaInsets();
  const all = useMemo(() => collectionEntries(b, wins), [b, wins]);
  const [tab, setTab] = useState<CollectionTab>('friends');
  const [group, setGroup] = useState<string | null>(null);
  const [types, setTypes] = useState<TypeId[]>([]);
  const [values, setValues] = useState<ValueTag[]>([]);
  const [sort, setSort] = useState<SortBy>('group');
  const [folded, setFolded] = useState<string[]>([]);

  const sections = viewCollection(all, { tab, group, types, values, sort });
  const shown = sections.reduce((n, s) => n + s.entries.length, 0);
  const counts = groupCounts(all, tab);
  const groups = GROUPS[tab].filter((g) => counts[g.id] > 0);
  const inTab = all.filter((e) => e.tab === tab);
  // only the filters that can narrow this tab down
  const tabTypes = TYPES_DISPLAY.filter((t) => inTab.some((e) => e.types.includes(t.id)));
  const tabValues = VALUES.filter((v) => inTab.some((e) => e.values.includes(v)));
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const switchTab = (t: CollectionTab) => {
    setTab(t);
    if (sort === 'rarity' && !hasRarity(all, t)) setSort('group');
    setGroup(null);
    setTypes([]);
    setValues([]);
    setFolded([]);
  };
  const filtering = group !== null || types.length > 0 || values.length > 0;

  return (
    <View style={StyleSheet.absoluteFill} testID="collection-screen">
      <Backdrop />
      <ScreenHeader title={tr('Collection')} onBack={onBack} backTestID="collection-back" />

      {/* tabs */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row} style={styles.rowWrap}>
        {TABS.map((t) => (
          <StickerChip key={t.id} label={t.label} count={all.filter((e) => e.tab === t.id).length} on={tab === t.id} onPress={() => switchTab(t.id)} testID={`col-tab-${t.id}`} />
        ))}
      </ScrollView>

      {/* groups (one alone narrows nothing) */}
      {groups.length > 1 && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row} style={styles.rowWrap}>
        {groups.map((g) => (
            <Pressable key={g.id} onPress={() => setGroup(group === g.id ? null : g.id)} style={[styles.chip, group === g.id && styles.chipOn]} testID={`col-group-${g.id}`}>
              <Text style={[styles.chipText, group === g.id && styles.chipTextOn]}>
                {g.label} <Text style={styles.count}>{counts[g.id]}</Text>
              </Text>
            </Pressable>
          ))}
      </ScrollView>}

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
          {tr`${shown} shown`}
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
            <Text style={styles.clear}>{tr('Clear filters')}</Text>
          </Pressable>
        )}
        <View style={{ flex: 1 }} />
        {SORTS.filter((s) => s.id !== 'rarity' || hasRarity(all, tab)).map((s) => (
          <Pressable key={s.id} onPress={() => setSort(s.id)} style={[styles.sortBtn, sort === s.id && styles.sortOn]} testID={`col-sort-${s.id}`}>
            <Text style={[styles.sortText, sort === s.id && styles.tabTextOn]}>{s.label}</Text>
          </Pressable>
        ))}
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 24, gap: 8 }}>
        {sections.length === 0 && <Text style={styles.empty}>{tr('Nothing matches these filters.')}</Text>}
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

/** a kind of hand's five posts: the ones that share a category share a colour (null: any other post) */
const HAND_LOOK: Record<HandId, (string | null)[]> = {
  none: [null, null, null, null, null],
  twoPair: [S.pink, S.pink, S.gold, S.gold, null],
  triple: [S.pink, S.pink, S.pink, null, null],
  full: [S.pink, S.pink, S.pink, S.gold, S.gold],
  four: [S.pink, S.pink, S.pink, S.pink, null],
  five: [S.pink, S.pink, S.pink, S.pink, S.pink],
};

/** an offer as the shop draws it, small */
const OFFER = { w: 148, h: 147, scale: 0.44 };
function OfferLook({ kind }: { kind: ObjectPackKind }) {
  const side = { width: OFFER.w * OFFER.scale, height: OFFER.h * OFFER.scale };
  return (
    <View style={[side, { alignItems: 'center', justifyContent: 'center' }]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID={`offer-look-${kind}`}>
      <View style={{ width: OFFER.w, height: OFFER.h, transform: [{ scale: OFFER.scale }] }}><PackFace kind={kind} count="1/3" seed="collection" /></View>
    </View>
  );
}

function EntryLook({ e }: { e: CollectionEntry }) {
  const box = (child: React.ReactNode) => <View style={styles.lookBox}>{child}</View>;
  if (e.look.kind === 'type') return box(<TypeIcon type={e.look.id as TypeId} size={24} />);
  if (e.look.kind === 'upgrade') return box(<VoucherPic id={e.look.id} size={LOOK} radius={11} />);
  if (e.look.kind === 'boss') return <BossPic id={e.look.id as BossId} size={LOOK} />;
  if (e.look.kind === 'friend' || e.look.kind === 'object') {
    return (
      <View style={{ width: LOOK, height: LOOK, alignItems: 'center', justifyContent: 'center' }}>
        <ItemPic id={e.look.id} size={LOOK} radius={e.look.kind === 'friend' ? LOOK / 2 : 11} />
      </View>
    );
  }
  if (e.look.kind === 'character') return <CharacterFace id={e.look.id} size={LOOK} />;
  // the pair: her, and him over her corner
  if (e.look.kind === 'pair') {
    return (
      <View style={{ width: LOOK + 16, height: LOOK }}>
        <CharacterFace id={e.look.id} size={40} />
        <View style={{ position: 'absolute', right: 0, bottom: 0 }}>
          <CharacterFace id={CHARACTER_MAP[e.look.id].pair} size={34} />
        </View>
      </View>
    );
  }
  if (e.look.kind === 'pack') return <OfferLook kind={e.look.id as ObjectPackKind} />;
  if (e.look.kind === 'hand') return box(<View style={styles.handLook}>{HAND_LOOK[e.look.id as HandId].map((c, i) => <View key={i} style={[styles.handPost, { backgroundColor: c ?? 'rgba(255,255,255,0.25)' }]} />)}</View>);
  // a layer: its mark, as on a post (the rarity's icon, the filter's glyph, the hashtag's #)
    const [layer, id] = e.look.id.split(':') as ['rarity' | 'filter' | 'seal', string];
    return box(<LayerMark layer={layer} id={id} size={28} />);
}

function EntryRow({ e }: { e: CollectionEntry }) {
  return (
    <View accessibilityState={e.got === undefined ? undefined : { checked: e.got }} style={[styles.entry, e.got === false && { opacity: 0.55 }, { borderLeftColor: e.rarity ? RARITY[e.rarity].color : '#fff' }]} testID={`col-entry-${e.id}`}>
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
        {e.lines ? <TipLines lines={e.lines} size={13} /> : <RichText text={e.description} size={13} />}
      </View>
      {e.got && <Icon name="star" size={30} fill={S.gold} strokeWidth={1.5} outline={INK} />}
    </View>
  );
}

const styles = StyleSheet.create({
  rowWrap: { flexGrow: 0, flexShrink: 0 },
  row: { gap: 9, paddingHorizontal: 16, paddingVertical: 6, alignItems: 'center' },
  tabTextOn: { color: '#fff' },
  count: { color: 'rgba(255,255,255,0.6)', fontFamily: FONT.heavy, fontSize: 12 },
  chip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 14, borderWidth: 2, borderColor: 'rgba(255,255,255,0.35)' },
  chipOn: { borderColor: '#fff', backgroundColor: S.pink },
  chipText: { color: S.soft, fontFamily: FONT.heavy, fontSize: 12, lineHeight: 17 },
  chipTextOn: { color: '#fff' },
  iconToggle: { padding: 3, borderRadius: 9, borderWidth: 2, borderColor: 'transparent', opacity: 0.6 },
  toggleOn: { borderColor: '#fff', opacity: 1, backgroundColor: S.pink },
  sep: { width: 1, height: 20, backgroundColor: 'rgba(255,255,255,0.3)', marginHorizontal: 2 },
  sortRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 8, flexShrink: 0 },
  shown: { color: S.soft, fontSize: 12, fontFamily: FONT.heavy },
  clear: { color: '#fff', fontSize: 12, fontFamily: FONT.black, marginLeft: 6, textDecorationLine: 'underline' },
  sortBtn: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 10, borderWidth: 2, borderColor: 'transparent' },
  sortOn: { backgroundColor: S.pink, borderColor: '#fff' },
  sortText: { color: S.soft, fontFamily: FONT.heavy, fontSize: 12, lineHeight: 17 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  sectionTitle: { color: '#fff', fontFamily: FONT.black, fontSize: 15, lineHeight: 21 },
  entry: { ...sticker, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: S.box, borderRadius: 17, borderLeftWidth: 9, padding: 9, marginHorizontal: 3, marginBottom: 6 },
  lookBox: { width: LOOK, height: LOOK, borderRadius: 11, backgroundColor: S.dark, alignItems: 'center', justifyContent: 'center' },
  handLook: { flexDirection: 'row', gap: 2 },
  handPost: { width: 6, height: 18, borderRadius: 2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  name: { color: '#fff', fontFamily: FONT.black, fontSize: 16, lineHeight: 22 },
  rarity: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  rarityText: { color: S.soft, fontSize: 11, fontFamily: FONT.heavy },
  empty: { color: S.soft, fontFamily: FONT.heavy, textAlign: 'center', marginTop: 30 },
});
