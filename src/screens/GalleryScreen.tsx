/**
 * Gallery (main menu): every picture in the game (components/postArt.generated.ts), by category and by girl.
 * Filter by category and by girl; tap a picture to see it big (tap the sides for the previous / next one).
 * It reads the registry, so a new girl's pictures show up here on their own; the bad posts' girls (deck.ts BAD_POSTS,
 * artIds BAD_PIC_IDS) are under Ads.
 */
import { Pic } from '../components/Pic';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GIRL_ART, PICS, POST_ART } from '../components/postArt.generated';
import { BAD_PIC_IDS } from '../game/artIds.generated';
import { BAD_KINDS, BAD_POSTS } from '../game/deck';
import { Face, GIRL_CUT } from '../components/GirlFace';
import { Icon, TypeIcon } from '../components/Icons';
import { TYPE_MAP, TYPES } from '../game/content';
import { GIFT_GIRLS, GiftGirl } from '../game/giftShop';
import { TypeId } from '../game/types';
import { colors } from '../theme';
import { useHardwareBack } from '../components/useHardwareBack';

export interface GalleryGirl {
  id: string;
  name: string;
  handle?: string;
  /** What she is, shown instead of a handle (a bad post's girl: "Your ex") */
  role?: string;
  pics: number[];
}
export interface GalleryGroup {
  type: TypeId;
  girls: GalleryGirl[];
}

/** The registry by category, then by girl (pictures with no girl: "Other"); then the bad posts' girls, under Ads */
export function galleryGroups(): GalleryGroup[] {
  const out: GalleryGroup[] = [];
  for (const t of TYPES) {
    const pics = POST_ART[t.id];
    if (!pics?.length) continue;
    const mine = new Set(pics);
    const girls: GalleryGirl[] = Object.entries(GIRL_ART)
      .map(([id, list]) => {
        const g = GIFT_GIRLS.find((x) => x.id === id);
        return { id, name: g?.name ?? id[0].toUpperCase() + id.slice(1), handle: g?.handle, pics: list.filter((p) => mine.has(p)) };
      })
      .filter((g) => g.pics.length);
    const theirs = new Set(girls.flatMap((g) => g.pics));
    const other = pics.filter((p) => !theirs.has(p));
    if (other.length) girls.push({ id: `other-${t.id}`, name: 'Other', pics: other });
    out.push({ type: t.id, girls });
  }
  const bad: GalleryGirl[] = BAD_KINDS.map((k) => {
    const id = BAD_POSTS[k].who;
    return { id, name: id[0].toUpperCase() + id.slice(1), role: BAD_POSTS[k].name, pics: (BAD_PIC_IDS[k] ?? []).map((p) => PICS[p]).filter((x) => x !== undefined) };
  }).filter((g) => g.pics.length);
  if (bad.length) out.push({ type: 'ads', girls: bad });
  return out;
}

const COLS = 3;
const GAP = 3;

export function GalleryScreen({ onBack }: { onBack: () => void }) {
  useHardwareBack(onBack);
  const insets = useSafeAreaInsets();
  const { width: W, height: H } = useWindowDimensions();
  const all = useMemo(galleryGroups, []);
  const [type, setType] = useState<TypeId | null>(null);
  const [girl, setGirl] = useState<string | null>(null);
  const [open, setOpen] = useState<number | null>(null);

  const groups = all.filter((g) => !type || g.type === type).map((g) => ({ ...g, girls: g.girls.filter((x) => !girl || x.id === girl) })).filter((g) => g.girls.length);
  // every picture shown, in order (the big view steps through these)
  const shown = groups.flatMap((g) => g.girls.flatMap((x) => x.pics.map((pic) => ({ pic, girl: x, type: g.type }))));
  const girlsToPick = all.filter((g) => !type || g.type === type).flatMap((g) => g.girls);
  const total = all.reduce((a, g) => a + g.girls.reduce((b, x) => b + x.pics.length, 0), 0);
  const cell = Math.floor((Math.min(W, 520) - 32 - GAP * (COLS - 1)) / COLS);
  let index = 0;

  const chip = (on: boolean, onPress: () => void, testID: string, children: React.ReactNode, color?: string) => (
    <Pressable onPress={onPress} style={[styles.chip, on && { backgroundColor: 'rgba(255,255,255,0.14)', borderColor: color ?? '#fff' }]} accessibilityRole="button" accessibilityState={{ selected: on }} testID={testID}>
      {children}
    </Pressable>
  );

  const big = open !== null ? shown[open] : undefined;
  return (
    <View style={[StyleSheet.absoluteFill, styles.root]} testID="gallery-screen">
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <Pressable onPress={onBack} hitSlop={12} style={styles.backBtn} testID="gallery-back">
          <Icon name="back" size={22} color="#fff" shadow={false} />
        </Pressable>
        <View>
          <Text style={styles.title}>Gallery</Text>
          <Text style={styles.sub}>{total} pictures · {Object.keys(GIRL_ART).length + all.filter((g) => g.type === 'ads').reduce((a, g) => a + g.girls.length, 0)} girls</Text>
        </View>
      </View>

      {/* categories, then the girls (of that category) */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow} contentContainerStyle={styles.chips}>
        {chip(!type, () => { setType(null); setGirl(null); }, 'gallery-type-all', <Text style={styles.chipText}>All</Text>)}
        {all.map((g) => {
          const color = TYPE_MAP[g.type].colors[0][0];
          return chip(type === g.type, () => { setType(type === g.type ? null : g.type); setGirl(null); }, `gallery-type-${g.type}`, (
            <>
              <TypeIcon type={g.type} size={16} color={color} strokeWidth={2.2} />
              <Text style={styles.chipText}>{TYPE_MAP[g.type].label} <Text style={styles.chipCount}>{g.girls.reduce((a, x) => a + x.pics.length, 0)}</Text></Text>
            </>
          ), color);
        })}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow} contentContainerStyle={styles.chips}>
        {girlsToPick.map((x) =>
          chip(girl === x.id, () => setGirl(girl === x.id ? null : x.id), `gallery-girl-${x.id}`, (
            <>
              <GirlDot id={x.id} name={x.name} size={22} />
              <Text style={styles.chipText}>{x.name} <Text style={styles.chipCount}>{x.pics.length}</Text></Text>
            </>
          )),
        )}
      </ScrollView>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 24, gap: 18 }}>
        {groups.map((g) => (
          <View key={g.type} style={{ gap: 12 }} testID={`gallery-${g.type}`}>
            <View style={styles.typeHead}>
              <TypeIcon type={g.type} size={20} color={TYPE_MAP[g.type].colors[0][0]} strokeWidth={2.2} />
              <Text style={styles.typeName}>{TYPE_MAP[g.type].label}</Text>
            </View>
            {g.girls.map((x) => (
              <View key={x.id} style={{ gap: 8 }} testID={`gallery-${g.type}-${x.id}`}>
                <View style={styles.girlHead}>
                  <GirlDot id={x.id} name={x.name} size={32} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.girlName}>{x.name}</Text>
                    {!!x.handle && <Text style={styles.sub}>@{x.handle}</Text>}
                    {!!x.role && <Text style={styles.sub}>{x.role}</Text>}
                  </View>
                  <Text style={styles.sub}>{x.pics.length} pictures</Text>
                </View>
                <View style={styles.grid}>
                  {x.pics.map((pic, n) => {
                    const i = index++;
                    return (
                      <Pressable key={n} onPress={() => setOpen(i)} accessibilityRole="imagebutton" accessibilityLabel={`${x.name}, picture ${n + 1}`} testID={`gallery-pic-${x.id}-${n}`}>
                        <Pic source={pic} style={{ width: cell, height: Math.round(cell * 1.25), borderRadius: 6, backgroundColor: '#1c1828' }} />
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ))}
          </View>
        ))}
      </ScrollView>

      {/* one picture, big: tap the left / right side for the previous / next one */}
      {big && open !== null && (
        <View style={[StyleSheet.absoluteFill, styles.viewer]} testID="gallery-viewer">
          <Pic source={big.pic} style={{ width: W, height: H }} fit="contain" />
          <Pressable style={[styles.side, { left: 0 }]} onPress={() => setOpen((open - 1 + shown.length) % shown.length)} accessibilityLabel="Previous picture" testID="gallery-prev" />
          <Pressable style={[styles.side, { right: 0 }]} onPress={() => setOpen((open + 1) % shown.length)} accessibilityLabel="Next picture" testID="gallery-next" />
          <View style={[styles.viewerTop, { paddingTop: insets.top + 10 }]} pointerEvents="box-none">
            <GirlDot id={big.girl.id} name={big.girl.name} size={30} />
            <View style={{ flex: 1 }}>
              <Text style={styles.girlName}>{big.girl.name}</Text>
              <Text style={styles.sub}>{TYPE_MAP[big.type].label} · {open + 1} of {shown.length}</Text>
            </View>
            <Pressable onPress={() => setOpen(null)} hitSlop={12} style={styles.backBtn} accessibilityLabel="Close" testID="gallery-close">
              <Icon name="close" size={20} color="#fff" shadow={false} />
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}

/** Her face (from her gift-chat cut-out), or her initial */
function GirlDot({ id, name, size }: { id: string; name: string; size: number }) {
  if (id in GIRL_CUT) return <Face who={id as GiftGirl} size={size} />;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#2c2645', alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#fff', fontWeight: '900', fontSize: size * 0.45 }}>{name[0]}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingBottom: 8 },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.text, fontWeight: '900', fontSize: 26 },
  sub: { color: colors.textDim, fontSize: 12 },
  chipRow: { flexGrow: 0, flexShrink: 0, height: 42 },
  chips: { paddingHorizontal: 16, gap: 6, alignItems: 'center' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, height: 34, borderRadius: 17, borderWidth: 1.5, borderColor: 'transparent', backgroundColor: '#1c1828' },
  chipText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  chipCount: { color: colors.textDim, fontWeight: '700' },
  typeHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  typeName: { color: colors.text, fontWeight: '900', fontSize: 20 },
  girlHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  girlName: { color: colors.text, fontWeight: '900', fontSize: 15 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  viewer: { backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' },
  side: { position: 'absolute', top: 0, bottom: 0, width: '35%' },
  viewerTop: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingBottom: 12, backgroundColor: 'rgba(0,0,0,0.45)' },
});
