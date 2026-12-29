/**
 * Gallery (main menu): an album. One cover per character on their category's colour (their selection portrait), filtered
 * by category; tap one for their profile: their banner (chibi, name, account) and every picture they have. Tap a picture
 * to see it big (tap the sides for the previous / next one), and like or dislike it (state/votes.ts).
 * It reads the registry (components/postArt.generated.ts), so a new girl's pictures show up here on their own. Each girl's
 * boy (characters.ts) comes right after her; the bad posts' characters (deck.ts BAD_POSTS) are under Ads.
 */
import { Pic } from '../components/Pic';
import { ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import { Asset } from 'expo-asset';
import { LinearGradient } from 'expo-linear-gradient';
import { AccessibilityInfo, Animated, Easing, LayoutRectangle, NativeScrollEvent, NativeSyntheticEvent, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Pressable } from '../components/Pressable';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GIRL_ART, PICS, POST_ART } from '../components/postArt.generated';
import { BAD_PIC_IDS } from '../game/artIds.generated';
import { BAD_KINDS, BAD_POSTS } from '../game/deck';
import { FONT, INK, OutlinedText } from '../components/AnimeText';
import { CharacterPortrait, Chibi, typeColors } from '../components/Character';
import { Icon, TypeIcon } from '../components/Icons';
import { BackButton, Backdrop, S, ScreenHeader, sticker, StickerChip } from '../components/Sticker';
import { CHARACTER_MAP } from '../game/characters';
import { TYPE_MAP, TYPES } from '../game/content';
import { TypeId } from '../game/types';
import { useHardwareBack } from '../components/useHardwareBack';
import { loadTotals, tallyOf, useVotes, Vote } from '../state/votes';
import { short } from '../theme';
import { tr } from '../i18n';

/** A picture's id (<girl>-<n>) */
const ID_OF = new Map(Object.entries(PICS).map(([id, pic]) => [pic, id]));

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

/** A girl, then the boy of her pair with the pictures he has (none yet) */
function withBoy(g: GalleryGirl): GalleryGirl[] {
  const boy = CHARACTER_MAP[CHARACTER_MAP[g.id]?.pair];
  if (!boy) return [g];
  const pics = Object.keys(PICS).filter((id) => id.startsWith(`${boy.id}-`)).map((id) => PICS[id]);
  return [g, { id: boy.id, name: boy.name, ...(boy.handle ? { handle: boy.handle } : {}), ...(boy.role ? { role: boy.role } : {}), pics }];
}

/** The registry by category, then by girl (pictures with no girl: "Other"); then the bad posts' characters, under Ads. After each girl, her boy */
export function galleryGroups(): GalleryGroup[] {
  const out: GalleryGroup[] = [];
  for (const t of TYPES) {
    const pics = POST_ART[t.id];
    if (!pics?.length) continue;
    const mine = new Set(pics);
    const girls: GalleryGirl[] = Object.entries(GIRL_ART)
      .map(([id, list]) => {
        const g = CHARACTER_MAP[id];
        return { id, name: g?.name ?? id[0].toUpperCase() + id.slice(1), handle: g?.handle, pics: list.filter((p) => mine.has(p)) };
      })
      .filter((g) => g.pics.length);
    const theirs = new Set(girls.flatMap((g) => g.pics));
    const other = pics.filter((p) => !theirs.has(p));
    if (other.length) girls.push({ id: `other-${t.id}`, name: tr('Other'), pics: other });
    out.push({ type: t.id, girls: girls.flatMap(withBoy) });
  }
  const bad: GalleryGirl[] = BAD_KINDS.map((k) => {
    const id = BAD_POSTS[k].who;
    return { id, name: id[0].toUpperCase() + id.slice(1), role: BAD_POSTS[k].name, pics: (BAD_PIC_IDS[k] ?? []).map((p) => PICS[p]).filter((x) => x !== undefined) };
  }).filter((g) => g.pics.length);
  if (bad.length) out.push({ type: 'ads', girls: bad.flatMap(withBoy) });
  return out;
}

const COLS = 3;
const GAP = 9;
/** a profile's chibi, and how far it hangs out under the band */
const CHIBI_H = 128;
const OVERHANG = 22;
/** a picture's flight between the list and big */
const FLY_MS = 280;

export function GalleryScreen({ onBack }: { onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const all = useMemo(galleryGroups, []);
  useEffect(() => void loadTotals(), []);
  const [type, setType] = useState<TypeId | null>(null);
  const [open, setOpen] = useState<{ girl: GalleryGirl; type: TypeId } | null>(null);
  useHardwareBack(() => (open ? setOpen(null) : onBack()));
  const cover = Math.floor((Math.min(width, 520) - 40 - 16) / 2);
  const shown = all.filter((g) => !type || g.type === type).flatMap((g) => g.girls.map((girl) => ({ girl, type: g.type })));
  return (
    <View style={StyleSheet.absoluteFill} testID="gallery-screen">
      <Backdrop />
      <ScreenHeader title={tr('Gallery')} onBack={onBack} backTestID="gallery-back" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow} contentContainerStyle={styles.chips}>
        <StickerChip label={tr('All')} on={!type} onPress={() => setType(null)} testID="gallery-type-all" />
        {all.map((g) => (
          <StickerChip key={g.type} label={TYPE_MAP[g.type].label} color={typeColors(g.type)[1]} icon={<TypeIcon type={g.type} size={16} strokeWidth={2.2} />} on={type === g.type} onPress={() => setType(type === g.type ? null : g.type)} testID={`gallery-type-${g.type}`} />
        ))}
      </ScrollView>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.album, { paddingBottom: insets.bottom + 28 }]}>
        {shown.map((x) => (
          <Pressable key={x.girl.id} onPress={() => setOpen(x)} style={[sticker, styles.cover, { width: cover, height: Math.round(cover * 1.42), borderColor: typeColors(x.type)[0] }]} accessibilityRole="button" accessibilityLabel={x.girl.name} testID={`gallery-cover-${x.girl.id}`}>
            <CharacterPortrait id={x.girl.id} style={StyleSheet.absoluteFill} />
            <OutlinedText style={styles.coverName} stroke={3}>{x.girl.name}</OutlinedText>
          </Pressable>
        ))}
      </ScrollView>
      {open && <Profile girl={open.girl} type={open.type} onBack={() => setOpen(null)} />}
    </View>
  );
}

/** One character: their banner, then all their pictures */
function Profile({ girl, type, onBack }: { girl: GalleryGirl; type: TypeId; onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const { width: W } = useWindowDimensions();
  const [open, setOpen] = useState<number | null>(null);
  // flying back to its place in the list (the band is already the list's)
  const [closing, setClosing] = useState(false);
  const big = open !== null && !closing;
  // 0: in its place in the list … 1: big
  const grow = useRef(new Animated.Value(0)).current;
  const still = useRef(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then((on) => (still.current = !!on)).catch(() => {});
  }, []);
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrolled = useRef(0);
  const cells = useRef<LayoutRectangle[]>([]);
  const [area, setArea] = useState<{ width: number; height: number } | null>(null);
  // where the picture flies from and to, in the list's area
  const [spot, setSpot] = useState<LayoutRectangle | null>(null);
  const spotOf = (i: number) => cells.current[i] && { ...cells.current[i], y: cells.current[i].y - scrolled.current };
  const fly = (to: 0 | 1, done?: () => void) => Animated.timing(grow, { toValue: to, duration: still.current ? 0 : FLY_MS, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }).start(({ finished }) => finished && done?.());
  const show = (i: number) => {
    setSpot(spotOf(i) ?? null);
    setOpen(i);
    grow.setValue(0);
    fly(1);
  };
  const close = () => {
    if (open === null) return;
    const c = cells.current[open];
    if (!c || !area) return setOpen(null);
    // (you moved on to one the list doesn't show: scroll to it first)
    if (c.y < scrolled.current || c.y + c.height > scrolled.current + area.height) {
      const end = Math.max(...cells.current.map((x) => x.y + x.height)) + insets.bottom + 28 - area.height;
      scrolled.current = Math.max(0, Math.min(end, c.y - (area.height - c.height) / 2));
      list.current?.scrollTo({ y: scrolled.current, animated: false });
    }
    setSpot(spotOf(open));
    setClosing(true);
    fly(0, () => {
      setOpen(null);
      setClosing(false);
    });
  };
  // (a picture open: back only closes it)
  useHardwareBack(() => (big ? close() : onBack()));
  const cell = Math.floor((Math.min(W, 520) - 32 - GAP * (COLS - 1)) / COLS);
  const n = girl.pics.length;
  return (
    <View style={StyleSheet.absoluteFill} testID={`gallery-profile-${girl.id}`}>
      <Backdrop />
      {/* the band, up to the top of the screen; the chibi hangs out under it, over the pictures */}
      <View style={[styles.banner, { paddingTop: insets.top + 12 }]}>
        <LinearGradient colors={typeColors(type)} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        {/* (a picture open: the same band, and this closes the picture) */}
        <BackButton onPress={big ? close : onBack} close={big} testID={big ? 'gallery-close' : 'gallery-profile-back'} />
        <Chibi id={girl.id} mood="hello" height={CHIBI_H} style={styles.bannerChibi} shadow={false} />
        <View style={{ flex: 1 }}>
          <OutlinedText style={styles.name} stroke={3}>{girl.name}</OutlinedText>
          <Text style={styles.sub}>{[girl.handle ? `@${girl.handle}` : girl.role, n === 1 ? tr`${n} picture` : tr`${n} pictures`].filter(Boolean).join(' · ')}</Text>
        </View>
      </View>
      <View style={{ flex: 1 }} onLayout={(e) => setArea(e.nativeEvent.layout)}>
        <Animated.ScrollView
          ref={list}
          style={open !== null && { opacity: grow.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }}
          pointerEvents={open !== null ? 'none' : 'auto'}
          onScroll={(e: NativeSyntheticEvent<NativeScrollEvent>) => (scrolled.current = e.nativeEvent.contentOffset.y)}
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.grid, { paddingBottom: insets.bottom + 28 }]}
        >
          {girl.pics.map((pic, i) => (
            <Pressable key={i} onPress={() => show(i)} onLayout={(e) => (cells.current[i] = e.nativeEvent.layout)} style={i === open && { opacity: 0 }} accessibilityRole="imagebutton" accessibilityLabel={tr`${girl.name}, picture ${i + 1}`} testID={`gallery-pic-${girl.id}-${i}`}>
              <Pic source={pic} style={{ width: cell, height: Math.round(cell * 1.4), borderRadius: 12, borderWidth: 2.5, borderColor: '#fff', backgroundColor: S.dark }} />
              <View style={styles.marks}>
                <VoteMark pic={ID_OF.get(pic)!} vote={1} cell={cell} />
                <VoteMark pic={ID_OF.get(pic)!} vote={-1} cell={cell} />
              </View>
            </Pressable>
          ))}
        </Animated.ScrollView>

        {/* one picture, big, in the list's place (it grows out of its own place there, and goes back into it): tap the left / right side for the previous / next one */}
        {open !== null && (
          <View style={StyleSheet.absoluteFill} pointerEvents={closing ? 'none' : 'auto'} accessibilityLabel={tr`${girl.name}, picture ${open + 1}`} testID="gallery-viewer">
            {area && (
              <Animated.View style={[styles.flying, between(grow, spot, bigBox(girl.pics[open], area, insets.bottom))]}>
                <Pic source={girl.pics[open]} style={{ width: '100%', height: '100%' }} />
              </Animated.View>
            )}
            <Pressable style={[styles.side, { left: 0 }]} onPress={() => setOpen((open - 1 + n) % n)} accessibilityLabel={tr('Previous picture')} testID="gallery-prev" />
            <Pressable style={[styles.side, { right: 0 }]} onPress={() => setOpen((open + 1) % n)} accessibilityLabel={tr('Next picture')} testID="gallery-next" />
            <Animated.View style={[styles.votes, { bottom: insets.bottom + 28, opacity: grow }]} pointerEvents="box-none">
              <VoteButton pic={ID_OF.get(girl.pics[open])!} vote={1} />
              <VoteButton pic={ID_OF.get(girl.pics[open])!} vote={-1} />
            </Animated.View>
          </View>
        )}
      </View>
    </View>
  );
}

/** One side of a picture's votes: how many (once known), and whether it's yours */
function useSide(pic: string, vote: Vote, say = short): { on: boolean; n: string } {
  const on = useVotes((s) => s.mine[pic] === vote);
  const n = useVotes((s) => tallyOf(s, pic)?.[vote === 1 ? 'likes' : 'dislikes']);
  return { on, n: n === undefined ? '' : say(n) };
}

/** Under a big picture: like it or dislike it */
function VoteButton({ pic, vote }: { pic: string; vote: Vote }) {
  const { on, n } = useSide(pic, vote);
  const like = vote === 1;
  return (
    <Pressable onPress={() => useVotes.getState().vote(pic, vote)} hitSlop={6} style={[sticker, styles.vote, on && { backgroundColor: like ? S.green : S.red }]} accessibilityRole="button" accessibilityLabel={like ? tr('Like') : tr('Dislike')} accessibilityValue={{ text: n }} accessibilityState={{ selected: on }} testID={like ? 'gallery-like' : 'gallery-dislike'}>
      <Icon name={like ? 'heart' : 'heartBroken'} size={28} color="#fff" fill={on && like ? '#fff' : undefined} shadow={false} />
      {!!n && <Text style={styles.voteN}>{n}</Text>}
    </Pressable>
  );
}

/** At most four characters, so it fits on a small picture: 999, 12k, 999k, 1M (the big picture says 12.3k) */
const brief = (n: number) => (n < 1000 ? `${n}` : n < 1e6 ? `${Math.floor(n / 1000)}k` : `${Math.floor(n / 1e6)}M`);

/** On a picture in the list (`cell` wide): the same two, small; yours in its colour */
function VoteMark({ pic, vote, cell }: { pic: string; vote: Vote; cell: number }) {
  // (smaller on a narrow phone, so 999k still fits)
  const k = Math.min(1, cell / 112);
  const { on, n } = useSide(pic, vote, brief);
  const like = vote === 1;
  if (!on && !n) return null;
  return (
    <View style={[styles.mark, !!n && { flex: 1 }, on && { backgroundColor: like ? S.green : S.red }]} testID={`gallery-${like ? 'like' : 'dislike'}-${pic}${on ? '-mine' : ''}`}>
      <Icon name={like ? 'heart' : 'heartBroken'} size={12 * k} color="#fff" fill={on && like ? '#fff' : undefined} strokeWidth={2.4} shadow={false} />
      {!!n && <Text style={[styles.markN, { fontSize: (n.length > 3 ? 10.5 : 12) * k }]} numberOfLines={1}>{n}</Text>}
    </View>
  );
}

/** A picture as big as fits under the band, in the middle */
function bigBox(pic: number, area: { width: number; height: number }, bottom: number): LayoutRectangle {
  const { width: w, height: h } = Asset.fromModule(pic);
  const shape = w && h ? w / h : 2 / 3;
  const top = OVERHANG + 14;
  const room = area.height - top - bottom - 16;
  const width = Math.min(area.width, room * shape);
  const height = width / shape;
  return { x: (area.width - width) / 2, y: top + (room - height) / 2, width, height };
}

/** The flying picture's box: from its place in the list (with its border and corners) to `to` */
function between(t: Animated.Value, from: LayoutRectangle | null, to: LayoutRectangle) {
  const f = from ?? to;
  const mix = (a: number, b: number) => t.interpolate({ inputRange: [0, 1], outputRange: [a, b] });
  return { left: mix(f.x, to.x), top: mix(f.y, to.y), width: mix(f.width, to.width), height: mix(f.height, to.height), borderRadius: mix(12, 0), borderWidth: mix(2.5, 0) };
}

const styles = StyleSheet.create({
  chipRow: { flexGrow: 0, flexShrink: 0, height: 50 },
  chips: { paddingHorizontal: 18, gap: 10, alignItems: 'center' },
  album: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, paddingHorizontal: 20, paddingTop: 10 },
  cover: { borderRadius: 20, overflow: 'hidden', justifyContent: 'flex-end', padding: 8 },
  coverName: { color: '#fff', fontSize: 21, lineHeight: 28 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 3, borderColor: INK, zIndex: 1 },
  bannerChibi: { marginBottom: -OVERHANG - 12 },
  name: { color: '#fff', fontSize: 30, lineHeight: 40 },
  sub: { color: '#fff', fontFamily: FONT.heavy, fontSize: 13, lineHeight: 18 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP, paddingHorizontal: 16, paddingTop: OVERHANG + 14 },
  flying: { position: 'absolute', overflow: 'hidden', borderColor: '#fff', backgroundColor: S.dark },
  side: { position: 'absolute', top: 0, bottom: 0, width: '35%' },
  votes: { position: 'absolute', alignSelf: 'center', flexDirection: 'row', gap: 22 },
  vote: { minWidth: 58, height: 58, borderRadius: 29, paddingHorizontal: 13, gap: 7, flexDirection: 'row', backgroundColor: S.dark, alignItems: 'center', justifyContent: 'center' },
  voteN: { color: '#fff', fontFamily: FONT.black, fontSize: 18, lineHeight: 24 },
  // (each half the picture's width, over its bottom edge)
  marks: { position: 'absolute', left: 1, right: 1, bottom: -4, flexDirection: 'row', gap: 4 },
  mark: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2, height: 24, minWidth: 24, borderRadius: 12, borderWidth: 1.5, borderColor: '#fff', boxShadow: `0px 0px 0px 1.5px ${INK}`, backgroundColor: S.dark },
  markN: { color: '#fff', fontFamily: FONT.black, lineHeight: 16 },
});
