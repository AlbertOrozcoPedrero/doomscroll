/**
 * An open object pack (objectPack.ts), full screen: your bar on top, where it is in the shop, then the packet (how many objects you can still use: 1/3,
 * 1/5, 2/5) with Skip, the posts it drew from your feed, and the pack's objects, a fan of cards at your thumb (picked 2026-12-29).
 *
 * The posts an object changes are always picked by tapping them: they light up (with an object picked,
 * one more than it takes lets the first one go). Then drag the object anywhere onto the posts: the whole area lights up when
 * it works there. An object that takes no post (a level, clout, a friend, or the whole pack) is just dropped on them. Let go
 * anywhere else, it flies back; what stopped it is said under the posts.
 *
 * Tap an object: what it does, under the posts, with a Use button for the posts lit (a screen reader can't drag).
 * With a pick left the pack stays open; a used object leaves the fan. Using one, the object burns while the change plays on each post, one after another: its old look goes
 * away (RevealLayer, Skia) and shows its new look underneath: a category or a delete burns (a deleted post to
 * nothing), a filter wipes on diagonally, a rarity draws its frame and tag; a hashtag pops onto the post. With no
 * pick left the fan goes, and once the last change has played and you've had a moment to see it, the pack closes by itself. Skip always closes it.
 *
 * Your bar (ShopBar): your own objects go onto the posts the same way (on the ones you tapped), or tap one for its tooltip and "Use on this post" / "Use on these N posts":
 * it spends itself, not the pack's picks. Friends and objects can be sold here too (drag onto Sell).
 *
 * An Algorithm pack has no posts: your kinds of hand and their levels are there instead; the ones the object in your hand levels up light up.
 * (A Friend pack and a Feed pack have a screen of their own: PackStories.)
 *
 * Opening: a parcel opens in the middle and its objects jump out into the fan (BoxOpen), or a dark web pack's chat sends them
 * (DealOpen), then the posts fly up from the bottom in order; an Algorithm pack's sliders shoot up and become your hits' rows (TuneOpen).
 *
 * The posts look as in the feed: their picture (a plain post or an ad has none: its category's colours and icon),
 * the rarity's frame, the filter on the picture and the hashtag's sticker.
 */
import { FONT } from './AnimeText';
import { BoxOpen, BoxOpenProps } from './BoxOpen';
import { DealOpen } from './DealOpen';
import { TuneOpen } from './TuneOpen';
import { createRef, RefObject, useEffect, useRef, useState } from 'react';
import { Animated, Easing, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { haptic } from '../haptics';
import { Pressable } from './Pressable';
import type { SkImage } from '@shopify/react-native-skia';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TYPE_MAP } from '../game/content';
import { BAD_POSTS, FILTERS } from '../game/deck';
import { runBalance } from '../game/runBalance';
import { applyOwnedWhy, applyPackWhy, maxPosts, mostPosts, PACK_KINDS, packKind, packObjectText, packPosts, packSize, picksLeft } from '../game/objectPack';
import { needsNoPost, OBJECT_MAP, ObjectDef, objectLabel } from '../game/objects';
import { withObjectNow } from '../game/currently';
import { useResult } from '../game/objectUse';
import { HandId } from '../game/hands';
import { RevealLayer, RevealMode, revealFor, snapshot } from './RevealLayer';
import type { ViewRef } from './Popover';
import { TipLines } from './Tip';
import { DeckCard, SaveData } from '../game/types';
import { keyed } from './keyWords';
import { endFx, playFx, Rect, rectOf, Spot, useFx } from '../state/fx';
import { FEED_BOTTOM, FEED_GAP, FEED_LEFT, FEED_W, FeedButton } from './FeedButton';
import { HAND_LIST, HandLevel, HandLevelList, LEVEL_ROW } from './HandLevels';
import { C, ShopBar } from './FriendShop';
import { DARK, DEAL_H, PARCEL_H, ScanLines, TUNE_H } from './PackOffer';
import { OBJECT_ART } from './friendArt.generated';

import { Finger, NAME_H, PackObject } from './PackObject';
import { GuideSpot } from './GuideSpot';
import { useGuideSpot } from '../state/guide';
import { GUIDED_LEVEL } from '../game/guidedRun';
import { S, sticker, StickerButton } from './Sticker';
import { PICS } from './postArt.generated';
import { girlPic } from '../game/characters';
import { FaceCard, faceArt, faceOf, PostFace } from './PostFace';
import { preloadPics } from './Pic';
import { hashtag } from './PostLook';
import { tr } from '../i18n';

const PAD = 16;
const GAP = 8;
/** between the rows of the screen */
const ROW_GAP = 14;
/** the fan starts after your feed's button */
const FAN_LEFT = FEED_LEFT - PAD + FEED_W + FEED_GAP;
/** a post's height at most */
const POST_H = 160;
/** what the object picked does, under the posts */
const INFO_H = 108;
/** a finger this far outside the posts is still on them */
const NEAR = 14;
/** the fan: how far each card leans, and how much lower the outer ones are */
const LEAN = 7;
const ANIMATE = process.env.NODE_ENV !== 'test';

/** how long after the one before each post's change starts */
const STAGGER = 110;
/** how long one post's change takes to show */
const REVEAL_MS = 750;
/** the old looks' pictures get this long to be drawn before the new looks go in under them (a new canvas can take a few frames) */
const COVER_MS = 80;
/** the new looks' pictures: waited for this long at most */
const PICS_MS = 1500;
/** the last pick has played: what it did stays on screen this long, then the pack closes */
const CLOSE_MS = 1200;
const after = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
/** A pack opening: what's in it comes in after `wait` ms, once its pictures are there */
export const packPicsIn = (pics: (number | undefined)[], wait: number) => Promise.all([after(wait), Promise.race([preloadPics(pics), after(PICS_MS)])]);

/** A post drawn from your feed, as the feed shows it (small). `reveal`: its old look going away over it; `popSeal`:
 *  its hashtag pops on (after `popSeal` ms) */
function PackPost({ card, face, width, height, on, dim, selectable, empty, faceRef, reveal, popSeal, onPress }: {
  card: DeckCard;
  /** how it looks (faceOf) */
  face: FaceCard;
  width: number;
  height: number;
  on: boolean;
  dim: boolean;
  selectable: boolean;
  /** nothing under the reveal (a deleted post) */
  empty?: boolean;
  /** the post's look (what's snapshot before a change, to reveal the new one under) */
  faceRef?: RefObject<ViewRef | null>;
  reveal?: { image: SkImage; mode: RevealMode; delay: number; onDone: () => void };
  popSeal?: number;
  onPress: () => void;
}) {
  const t = TYPE_MAP[card.type];
  const label = `${face.bad ? BAD_POSTS[face.bad].name : card.pic && PICS[girlPic(card.pic)] !== undefined ? tr`${t.label} post` : tr`A plain ${t.label} post`}${card.rarity !== 'common' ? `, ${tr(card.rarity)}` : ''}${card.seal ? `, ${hashtag(card.seal)}` : ''}${card.filter ? `, ${FILTERS[card.filter].name}` : ''}`;
  return (
    <Pressable
      onPress={onPress}
      disabled={!selectable}
      // lit: tapped, or the object in your hand is for all of them; dim: it can't take it
      style={[styles.post, { width, height }, dim && styles.postDim, on && styles.postOn]}
      testID={`pack-post-${card.id}`}
      accessibilityLabel={label}
      accessibilityState={{ selected: on }}
    >
      {!empty && (
        <View ref={faceRef} collapsable={false} style={[StyleSheet.absoluteFill, styles.postClip]}>
          <PostFace card={face} width={width} height={height} radius={12} stroke={card.rarity === 'viral' ? 7 : 6} iconSize={22} popSeal={popSeal} testID={`pack-post-${card.id}`} />
        </View>
      )}
      {reveal && (
        <RevealLayer
          image={reveal.image}
          mode={reveal.mode}
          width={width}
          height={height}
          delay={reveal.delay}
          duration={REVEAL_MS}
          onDone={reveal.onDone}
        />
      )}
    </Pressable>
  );
}

/** A post's copy: out from behind it to one `side`, and down into your feed */
function Copy({ face, width, height, side, k, onDone }: { face: FaceCard; width: number; height: number; side: 1 | -1; k: number; onDone?: () => void }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.sequence([
      Animated.delay(k * 140),
      Animated.timing(t, { toValue: 1, duration: 380, easing: Easing.out(Easing.back(1.4)), useNativeDriver: true }),
      Animated.delay(650),
      Animated.timing(t, { toValue: 2, duration: 420, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
    ]);
    a.start(({ finished }) => finished && onDone?.());
    return () => a.stop();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const out = side * (width * 0.62 + k * 14);
  return (
    <Animated.View
      pointerEvents="none"
      testID="pack-copy"
      style={{
        position: 'absolute', width, height, borderRadius: 12, overflow: 'hidden', borderWidth: 2, borderColor: '#fff', boxShadow: '8px 14px 16px 3px rgba(0,0,0,0.5)',
        opacity: t.interpolate({ inputRange: [0, 0.1, 1.6, 2], outputRange: [0, 1, 1, 0] }),
        transform: [
          { translateX: t.interpolate({ inputRange: [0, 1, 2], outputRange: [0, out, out] }) },
          { translateY: t.interpolate({ inputRange: [0, 1, 2], outputRange: [0, -10 + k * 26, 420] }) },
          { rotate: t.interpolate({ inputRange: [0, 1, 2], outputRange: ['0deg', `${side * (7 + k * 5)}deg`, `${side * 24}deg`] }) },
        ],
      }}
    >
      <PostFace card={face} width={width - 4} height={height - 4} radius={10} stroke={6} iconSize={22} />
    </Animated.View>
  );
}

/** An open pack's packet (how many you can still pick), its name, what's next (`children`; `gold`: something just happened) and Skip */
export function PackHead({ save, gold, onClose, children }: { save: SaveData; gold?: boolean; onClose: () => void; children: string }) {
  const pack = save.objectPack!;
  const kind = PACK_KINDS[packKind(pack)];
  const left = picksLeft(save);
  return (
    <View style={styles.head}>
      <LinearGradient colors={kind.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.packet}>
        <Text style={styles.packetWord}>{tr('PACK')}</Text>
        <Text style={styles.packetCount} testID="pack-count">{left}/{packSize(pack.size, runBalance(save)).objects}</Text>
      </LinearGradient>
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{kind.name}</Text>
        <Text style={[styles.sub, gold && { color: C.gold }]} testID="pack-sub">{typeof children === 'string' ? keyed(children) : children}</Text>
      </View>
      <Pressable onPress={onClose} style={styles.skip} testID="pack-skip" accessibilityLabel={left <= 0 ? tr('Close the pack') : tr('Skip the pack')}>
        <Text style={styles.skipText}>{tr('Skip')}</Text>
      </Pressable>
    </View>
  );
}

interface Props {
  save: SaveData;
  onUse: (index: number, postIds: string[]) => void;
  /** one of your own objects (index in your bar) on the posts picked */
  onUseOwned?: (index: number, postIds: string[]) => void;
  onMoveFriend?: (from: number, to: number) => void;
  onMoveObject?: (from: number, to: number) => void;
  onSellFriend?: (index: number) => void;
  onSellObject?: (index: number) => void;
  onClose: () => void;
}

export function ObjectPackScreen({ save, onUse, onUseOwned = () => {}, onMoveFriend, onMoveObject, onSellFriend, onSellObject, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const { width: W, height: H } = useWindowDimensions();
  const b = runBalance(save);
  const pack = save.objectPack!;
  const size = packSize(pack.size, b);
  const objs = pack.objects.map((id) => OBJECT_MAP[id]);
  const posts = packPosts(save);
  const left = picksLeft(save);
  const done = left <= 0;

  const [picked, setPicked] = useState<number | null>(null);
  const [sel, setSel] = useState<string[]>([]);
  const cards = useRef(new Map<number, RefObject<ViewRef | null>>()).current;
  const cardRef = (i: number) => {
    if (!cards.has(i)) cards.set(i, createRef<ViewRef>());
    return cards.get(i)!;
  };
  useGuideSpot(objs[0]?.id === GUIDED_LEVEL && !pack.used.length ? 'pack-pick' : null, cardRef(0));
  // a change playing: each changed post's old look (a snapshot) goes away over its new look. `before`: the grid as
  // it was (a deleted post keeps its place, empty, until it's burnt); `images`: the snapshots, once taken
  // `mode`: how it's shown (null: a hashtag, which pops on: no snapshot) · `hold`: the change is made, but the posts still show their old looks
  const [anim, setAnim] = useState<{ ids: string[]; before: DeckCard[]; deleted: boolean; mode: RevealMode | null; images: Record<string, SkImage>; hold: boolean } | null>(null);
  const postsNow = useRef(posts);
  postsNow.current = posts;
  // each post's look, to snapshot
  const faces = useRef(new Map<string, RefObject<ViewRef | null>>()).current;
  const faceRef = (id: string) => {
    if (!faces.has(id)) faces.set(id, createRef<ViewRef>());
    return faces.get(id)!;
  };
  // the object in your hand (the pack's, or one of yours), and whether it's over the posts
  const [held, setHeld] = useState<{ own: boolean; i: number; over: boolean } | null>(null);
  // (it vibrates as it goes over the posts, and out of them)
  const over = held?.over ?? false;
  const wasOver = useRef(false);
  useEffect(() => {
    if (held && over !== wasOver.current) haptic('over');
    wasOver.current = over;
  }, [over]); // eslint-disable-line react-hooks/exhaustive-deps
  // why the last one let go couldn't be used there
  const [cant, setCant] = useState<string | null>(null);
  // the one being used leaves the fan at once
  const [using, setUsing] = useState<number | null>(null);
  const busy = !!anim;
  const o = picked === null ? null : objs[picked];
  const max = o ? maxPosts(o, b) : mostPosts(b);
  const why = picked === null ? tr('Pick an object') : applyPackWhy(save, picked, sel);
  const hands = packKind(pack) === 'hands';
  const dark = packKind(pack) === 'dark';
  // what the last object without posts did ("Full +1 level")
  const [result, setResult] = useState<string | null>(null);
  const was = useRef<SaveData | null>(null);
  useEffect(() => {
    if (!was.current || was.current === save) return;
    setResult(useResult(was.current, save));
    was.current = null;
  }, [save]);

  // a copied post: its copies slide out from behind it, then go down into your feed
  const copying = useRef<{ from: string; had: Set<string> } | null>(null);
  const [copies, setCopies] = useState<{ from: string; cards: DeckCard[] } | null>(null);
  useEffect(() => {
    const c = copying.current;
    const cards = c && (save.deck ?? []).filter((x) => !c.had.has(x.id));
    if (!c || !cards?.length) return;
    copying.current = null;
    // (none yet: the pack waits for them before it closes)
    setCopies({ from: c.from, cards: [] });
    void Promise.race([preloadPics(cards.map((x) => faceArt(faceOf(save, x), save.feed))), after(PICS_MS)]).then(() => setCopies({ from: c.from, cards }));
  }, [save]);

  // nothing left to pick, and nothing still playing or in your hand: a moment to see it, and it closes
  const burning = useFx((s) => s.list.some((e) => e.kind === 'use'));
  const finished = done && !busy && !copies && !burning && !held;
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!finished) return;
    const t = setTimeout(() => close.current(), CLOSE_MS);
    return () => clearTimeout(t);
  }, [finished]);

  // a used object leaves the fan (its index in the pack stays its id)
  const shown = objs.map((x, i) => ({ x, i })).filter(({ i }) => !pack.used.includes(i));
  const n = shown.length;
  const fanW = W - PAD * 2 - FAN_LEFT;
  // (up to three don't cover each other)
  const cardW = Math.min(n > 3 ? 92 : Math.min(104, Math.floor((fanW - 16) / 3)), Math.floor(H * 0.125));
  const cardH = cardW + NAME_H;
  const gapX = n > 1 ? Math.min(cardW + 10, (fanW - 8 - cardW) / (n - 1)) : 0;
  const inFan = (k: number) => {
    const from = k - (n - 1) / 2;
    return { x: (fanW - cardW) / 2 + from * gapX, y: 14 + from * from * 6, turn: from * LEAN };
  };
  const postW = (W - PAD * 2 - GAP * 2) / 3;
  const rows = Math.max(1, Math.ceil((anim?.before ?? posts).length / 3));
  // (the room between the packet and what's under the posts)
  const [areaH, setAreaH] = useState(0);
  const postH = Math.max(70, Math.min(POST_H, areaH ? (areaH - 6 - GAP * (rows - 1)) / rows : POST_H));

  // the pack opening: its posts fly up from the bottom in order, then the fan comes up (0 → 1 each)
  // (a pack just bought: its objects come out of it instead, `landed`: the ones that have)
  const [opening] = useState(() => (ANIMATE ? useFx.getState().list.find((e) => e.kind === 'pack' && e.pack === packKind(pack)) : undefined));
  const [box, setBox] = useState<Omit<BoxOpenProps, 'onOut' | 'onLand' | 'onDone'> | null>(null);
  const [landed, setLanded] = useState<number[]>([]);
  const screenRef = useRef<ViewRef>(null);
  const fan = useRef<ViewRef>(null);
  const inBox = (i: number) => !!opening && !landed.includes(i);
  const objIn = useRef(objs.map(() => new Animated.Value(ANIMATE && !opening ? 0 : 1))).current;
  const postIn = useRef(new Map(posts.map((c) => [c.id, new Animated.Value(ANIMATE ? 0 : 1)]))).current;
  const startPosts = useRef(() => {});
  useEffect(() => {
    if (!ANIMATE) return;
    const go = (v: Animated.Value, ms: number, native: boolean) => Animated.timing(v, { toValue: 1, duration: ms, easing: Easing.out(Easing.back(1.1)), useNativeDriver: native });
    const postsIn = Animated.stagger(70, [...postIn.values()].map((v) => go(v, 460, true)));
    if (opening?.kind === 'pack') {
      let open = true;
      const ready = packPicsIn([...objs.map((x) => OBJECT_ART[x.id]), ...posts.map((c) => faceArt(faceOf(save, c), save.feed))], 0);
      void Promise.all([opening.from, rectOf(screenRef), rectOf(fan), rectOf(area)]).then(([from, screen, row, list]) => {
        if (!open) return;
        // (no telling where they are: it's all just there)
        if (!from || !screen || !row) {
          setLanded(objs.map((_, i) => i));
          return postsIn.start();
        }
        const middle = { x: screen.w / 2, y: screen.h * 0.49 };
        setBox({
          count: opening.count,
          from: { x: from.x - screen.x + from.w / 2, y: from.y - screen.y + (hands ? TUNE_H : dark ? DEAL_H : PARCEL_H) / 2 },
          middle,
          objects: objs.map((x) => x.id),
          cardW,
          to: objs.map((_, i) => ({ x: row.x - screen.x + inFan(i).x + cardW / 2, y: row.y - screen.y + inFan(i).y + cardH / 2, turn: inFan(i).turn })),
          area: hands && list ? { x: list.x - screen.x, y: list.y - screen.y, w: list.w, h: list.h } : undefined,
          ready,
        });
      });
      startPosts.current = () => open && postsIn.start();
      return () => {
        open = false;
        endFx(opening.key);
      };
    }
    let here = true;
    void packPicsIn([...objs.map((x) => OBJECT_ART[x.id]), ...posts.map((c) => faceArt(faceOf(save, c), save.feed))], 0).then(() => here && Animated.parallel([
      postsIn,
      Animated.sequence([Animated.delay(posts.length ? 450 : 0), Animated.stagger(90, objIn.map((v) => go(v, 420, false)))]),
    ]).start());
    return () => void (here = false);
  }, [objIn, postIn]); // eslint-disable-line react-hooks/exhaustive-deps
  const fromBottom = (v: Animated.Value | undefined) =>
    v ? { opacity: v.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }), transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [500, 0] }) }] } : null;

  // where the posts (the levels) are on screen, measured when an object is picked up
  const area = useRef<ViewRef>(null);
  const areaAt = useRef<Rect | null>(null);
  const measured = useRef(false);
  const measure = () => {
    if (measured.current) return;
    measured.current = true;
    void rectOf(area).then((r) => (areaAt.current = r));
  };
  /** The finger is on the posts (where the objects are dropped) */
  const onArea = (at: Finger): boolean => {
    const r = areaAt.current;
    return !!r && at.x >= r.x - NEAR && at.x <= r.x + r.w + NEAR && at.y >= r.y - NEAR && at.y <= r.y + r.h + NEAR;
  };
  /** The posts it would change: the ones you tapped */
  const targets = (x: ObjectDef) => (needsNoPost(x.gives) ? [] : sel);
  const heldObject = held && (held.own ? OBJECT_MAP[(save.objects ?? [])[held.i]] : objs[held.i]);
  const heldWhy = (ids: string[]) => (held!.own ? applyOwnedWhy(save, held!.i, ids) : applyPackWhy(save, held!.i, ids));
  const carry = (own: boolean, i: number, at: Finger | null) => {
    if (busy) return;
    measure();
    const x = own ? OBJECT_MAP[(save.objects ?? [])[i]] : objs[i];
    const over = !!at && !!x && onArea(at);
    setCant(null);
    setHeld((h) => (h && h.own === own && h.i === i && h.over === over ? h : { own, i, over }));
  };
  const holdObject = (i: number, at: Finger) => {
    if (picked !== i) setPicked(i);
    carry(false, i, at);
  };
  const letGo = () => {
    measured.current = false;
    setHeld(null);
  };
  const dropObject = (i: number, at: Finger | null): boolean => {
    const over = !!at && onArea(at);
    letGo();
    if (!over) return false;
    const ids = targets(objs[i]);
    const no = applyPackWhy(save, i, ids);
    if (no) return setCant(no), false;
    return use(i, ids, at);
  };
  // one of your own, on the posts: the bar plays it and uses it (useOwned), on these
  const ownIds = useRef<string[] | null>(null);
  const dropOwned = (i: number, at: Finger): boolean => {
    const x = OBJECT_MAP[(save.objects ?? [])[i]];
    if (busy || !x || !onArea(at)) return false;
    const ids = targets(x);
    const no = applyOwnedWhy(save, i, ids);
    if (no) return setCant(no), false;
    ownIds.current = ids;
    return true;
  };
  const pickObject = (i: number) => {
    if (busy || done || pack.used.includes(i) || inBox(i)) return;
    setCant(null);
    setResult(null);
    setPicked(picked === i ? null : i);
    // (it takes no posts)
    if (picked !== i && maxPosts(objs[i], b) === 0) setSel([]);
  };
  const pickPost = (id: string) => {
    if (busy || done || (o && max === 0)) return;
    setCant(null);
    if (sel.includes(id)) setSel(sel.filter((x) => x !== id));
    // (as many as the object picked takes: one more, and the first one goes off)
    else if (o) setSel([...sel, id].slice(-max));
    else if (sel.length < mostPosts(b)) setSel([...sel, id]);
  };
  /**
   * Make the change (`apply`) with the posts still showing their old looks. As soon as the new looks' pictures
   * are there (the object is burning meanwhile), snapshot the old looks and reveal the new ones under them one after another
   * (burn, wipe or frame: revealFor). A hashtag: no snapshot, its sticker pops on each post in turn.
   * (No snapshot, as in tests: the change shows at once.)
   */
  const play = async (ids: string[], x: ObjectDef, apply: () => void, ownIndex?: number) => {
    setPicked(null);
    setSel([]);
    setCant(null);
    const finish = () => setAnim(null);
    setResult(null);
    if (needsNoPost(x.gives)) was.current = x.gives.kind === 'run' && ownIndex !== undefined ? { ...save, objects: (save.objects ?? []).filter((_, i) => i !== ownIndex) } : save;
    if (ANIMATE && x.gives.kind === 'copy') copying.current = { from: ids[0], had: new Set((save.deck ?? []).map((c) => c.id)) };
    // (nothing to see on the posts)
    if (!ANIMATE || needsNoPost(x.gives) || x.gives.kind === 'copy' || x.gives.kind === 'bonus') {
      apply();
      return finish();
    }
    const before = posts;
    const order = before.filter((c) => ids.includes(c.id)).map((c) => c.id);
    const deleted = x.gives.kind === 'delete';
    const mode = revealFor(x.gives.kind);
    const show = { ids: order, before, deleted, mode, images: {}, hold: false };
    setAnim({ ...show, hold: true });
    apply();
    // (its new posts are drawn from the next frame on)
    await after(20);
    const fresh = postsNow.current.filter((c) => ids.includes(c.id)).map((c) => faceArt(faceOf(save, c), save.feed));
    await Promise.race([preloadPics(fresh), after(PICS_MS)]);
    if (!mode) {
      // a hashtag: it pops on, one post after another
      setAnim(show);
      setTimeout(finish, (order.length - 1) * STAGGER + 500);
      return;
    }
    const shots = await Promise.all(order.map((id) => snapshot(faceRef(id))));
    const images: Record<string, SkImage> = {};
    order.forEach((id, k) => {
      if (shots[k]) images[id] = shots[k]!;
    });
    if (!Object.keys(images).length) return finish();
    // the snapshots go on top first (they look the same as now), then the new looks go in under them
    setAnim({ ...show, images, hold: true });
    await after(COVER_MS);
    setAnim((a) => a && { ...a, hold: false });
  };
  // one post's reveal done: when they all are, the change has played
  const revealed = useRef(0);
  const onRevealed = () => {
    revealed.current += 1;
    if (anim && revealed.current >= Object.keys(anim.images).length) {
      revealed.current = 0;
      setAnim(null);
    }
  };
  /** it flies to the centre first (from the finger, `at`, or its place in the fan), and works when it shakes */
  const use = (k: number, ids: string[], at?: Finger): boolean => {
    if (busy || done || applyPackWhy(save, k, ids) || using !== null || useFx.getState().using) return false;
    const x = objs[k];
    const act = () => {
      revealed.current = 0;
      void play(ids, x, () => {
        onUse(k, ids);
        setUsing(null);
      });
    };
    if (!useFx.getState().on) return act(), true;
    const from: Spot | null | Promise<Spot | null> = at ? { ...at, size: cardW } : rectOf(cardRef(k)).then((r) => r && { x: r.x + r.w / 2, y: r.y + r.w / 2, size: cardW });
    setUsing(k);
    playFx({ kind: 'use', id: x.id, from, act });
    return true;
  };
  /** one of your own objects (your bar plays it), on the posts you tapped: the pack's picks stay */
  const useOwned = (i: number) => {
    const ids = ownIds.current ?? sel;
    ownIds.current = null;
    const x = OBJECT_MAP[(save.objects ?? [])[i]];
    if (busy || !x || applyOwnedWhy(save, i, ids)) return false;
    revealed.current = 0;
    void play(ids, x, () => onUseOwned(i, ids), i);
  };
  // the grid: while a change plays, the posts in their places as they were (a changed one shows its new look under
  // its reveal; a deleted one, nothing)
  const grid = !anim ? posts : anim.hold ? anim.before : anim.before.map((c) => posts.find((p) => p.id === c.id) ?? c);

  let label: string;
  if (!o) label = sel.length ? tr`Use on ${sel.length}` : tr('Use');
  else if (max === 0) label = why ?? tr('Use');
  else if (!sel.length) label = max === 1 ? tr('Pick 1 post') : tr`Pick 1 to ${max} posts`;
  else if (why) label = why;
  else label = tr`Use on ${sel.length}`;

  // what lights up: the posts you tapped, and all of the area when the object in your hand works there
  const whole = !!held?.over && !!heldObject && !heldWhy(targets(heldObject));
  const lit = whole && heldObject.gives.kind === 'pack' ? posts.map((c) => c.id) : sel;
  /** the object in your hand (or picked) can't change this post at all */
  const never = (id: string) => {
    const x = heldObject ?? o;
    if (!x || needsNoPost(x.gives)) return false;
    return (held ? heldWhy([id]) : applyPackWhy(save, picked!, [id])) !== null;
  };
  const levels = heldObject ?? o;
  const info = held?.own ? null : o;
  // (a short phone doesn't fit every kind of hand: the one it levels up comes into view)
  const list = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const levelled = levels?.gives.kind === 'level' ? HAND_LIST.indexOf(levels.gives.id as HandId) : -1;
  useEffect(() => {
    if (levelled >= 0) list.current?.scrollTo?.({ y: Math.max(0, (levelled - 2) * LEVEL_ROW), animated: true });
  }, [levelled]);

  const Opening = dark ? DealOpen : BoxOpen;
  const boxed = box && { ...box, onOut: () => startPosts.current(), onLand: (i: number) => setLanded((l) => [...l, i]), onDone: () => setBox(null) };
  return (
    <LinearGradient colors={dark ? [DARK.bar, DARK.bg, DARK.bg] : [C.bgTop, C.bg, C.bg]} locations={[0, 0.34, 1]} style={[styles.root, { paddingBottom: insets.bottom + FEED_BOTTOM }]} testID="object-pack">
      {dark && <ScanLines />}
      {opening && <View ref={screenRef} collapsable={false} style={StyleSheet.absoluteFill} pointerEvents="none" />}
      {/* your bar, exactly where it is in the shop */}
      <View style={styles.bar}>
        <ShopBar
          where="pack"
          save={save}
          onSell={onSellFriend}
          onSellObject={onSellObject}
          onMoveFriend={onMoveFriend}
          onMoveObject={onMoveObject}
          objectWhy={(_id, i) => (busy ? tr('Wait for it') : applyOwnedWhy(save, i, sel))}
          onUseObject={useOwned}
          useLabel={sel.length > 1 ? tr`Use on these ${sel.length} posts` : tr('Use on this post')}
          dragUsable
          objectOff={(i) => applyOwnedWhy(save, i, sel) !== null && !posts.some((c) => !applyOwnedWhy(save, i, [c.id]))}
          onCarry={(i, at) => (at ? carry(true, i, at) : letGo())}
          onDropOn={dropOwned}
        />
      </View>
      {/* the packet: how many objects you can still use */}
      <PackHead save={save} gold={!!result || (!done && pack.used.length > 0)} onClose={onClose}>
        {result ?? (done ? tr('All used') : pack.used.length ? tr`${left} more to use` : hands ? tr`Level up ${size.picks} of these` : tr`Use ${size.picks} of these objects`)}
      </PackHead>

      {/* the posts drawn from your feed (an Algorithm pack: your hands): where the objects go */}
      <View style={styles.area} onLayout={(e) => setAreaH(e.nativeEvent.layout.height)}>
        <View ref={area} collapsable={false} style={[hands && { flexShrink: 1 }, whole && styles.areaOn]} testID="pack-area">
          {hands ? (
            <ScrollView ref={list} style={{ flexGrow: 0, opacity: opening && (box || landed.length < objs.length) ? 0 : 1 }} showsVerticalScrollIndicator={false} scrollEnabled={!held}>
              <HandLevelList>
                {HAND_LIST.map((id) => (
                  <HandLevel key={id} save={save} id={id} up={levels?.gives.kind === 'level' && (levels.gives.id === id || levels.gives.id === 'all')} />
                ))}
              </HandLevelList>
            </ScrollView>
          ) : (
            <View style={styles.grid}>
              {grid.map((c, at) => (
                <Animated.View key={c.id} style={[fromBottom(postIn.get(c.id)), copies?.from === c.id && { zIndex: 3 }]}>
                  {copies?.from === c.id && copies.cards.map((x, k) => <Copy key={x.id} face={faceOf(save, x)} width={postW} height={postH} side={at % 3 === 2 || (at % 3 === 1 && k === 1) ? -1 : 1} k={k} onDone={k === copies.cards.length - 1 ? () => setCopies(null) : undefined} />)}
                  <PackPost
                    card={c}
                    face={faceOf(save, c)}
                    width={postW}
                    height={postH}
                    on={lit.includes(c.id)}
                    dim={!lit.includes(c.id) && never(c.id)}
                    selectable={!done && !busy}
                    faceRef={faceRef(c.id)}
                    empty={!!anim && !anim.hold && anim.deleted && anim.ids.includes(c.id) && !!anim.images[c.id] && !posts.some((p) => p.id === c.id)}
                    reveal={anim?.mode && anim.images[c.id] ? { image: anim.images[c.id], mode: anim.mode, delay: COVER_MS + anim.ids.indexOf(c.id) * STAGGER, onDone: onRevealed } : undefined}
                    popSeal={anim && !anim.hold && !anim.mode && anim.ids.includes(c.id) ? anim.ids.indexOf(c.id) * STAGGER : undefined}
                    onPress={() => pickPost(c.id)}
                  />
                </Animated.View>
              ))}
            </View>
          )}
        </View>
      </View>

      {/* what the object picked (or in your hand) does, and Use, on the posts lit */}
      <View style={styles.infoRoom} pointerEvents="box-none">
        {cant ? (
          <View style={styles.info} testID="pack-cant"><Text style={styles.cant}>{cant}</Text></View>
        ) : info && !done && using === null ? (
          <GuideSpot id="pack-use">
          <View style={styles.info} testID="pack-tip">
            <View style={styles.infoHead}>
              <Text style={styles.infoName} numberOfLines={2}>{objectLabel(info)}</Text>
              {!held && <StickerButton size="s" label={label} onPress={() => use(picked!, sel)} disabled={!!why} style={styles.useBtn} testID="pack-use" />}
            </View>
            <TipLines lines={[{ text: withObjectNow(info, save, packObjectText(info, b)) }]} size={14} />
          </View>
          </GuideSpot>
        ) : null}
      </View>

      {/* the pack's objects, at your thumb (all used: none) */}
      <View ref={fan} collapsable={false} style={{ height: cardH + (objs.length > 3 ? 38 : 24), marginLeft: FAN_LEFT, zIndex: 5, justifyContent: 'flex-end' }}>
        {!done &&
          shown.map(({ x, i }, k) => {
            const m = maxPosts(x, b);
            // can't take the posts lit (too many, or they all have it), or can't be used now
            const off = (sel.length > 0 || m === 0) && applyPackWhy(save, i, m === 0 ? [] : sel) !== null;
            return (
              <PackObject
                key={i}
                id={x.id}
                width={cardW}
                {...inFan(k)}
                on={picked === i}
                off={off}
                away={using === i || inBox(i)}
                enabled={!busy && using === null && !inBox(i)}
                enter={objIn[i]}
                cardRef={cardRef(i)}
                onTap={() => pickObject(i)}
                onHold={(at) => holdObject(i, at)}
                onDrop={(at) => dropObject(i, at)}
                label={m === 0 ? objectLabel(x) : m > 1 ? tr`${objectLabel(x)}, up to ${m} posts` : tr`${objectLabel(x)}, up to ${m} post`}
                testID={`pack-drag-${i}`}
              />
            );
          })}
      </View>
      <View style={[styles.feed, { bottom: insets.bottom + FEED_BOTTOM }]}><FeedButton save={save} /></View>
      {boxed && (hands ? <TuneOpen save={save} {...boxed} /> : <Opening {...boxed} />)}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: PAD, gap: ROW_GAP },
  // (the bar brings its own margins)
  bar: { marginHorizontal: -PAD, marginBottom: -12, zIndex: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  packet: { width: 44, height: 58, borderRadius: 6, borderWidth: 2, borderColor: 'rgba(255,255,255,0.6)', alignItems: 'center', justifyContent: 'center' },
  packetWord: { color: '#2a1650', fontSize: 9, fontFamily: FONT.black, letterSpacing: 0.5 },
  packetCount: { color: '#2a1650', fontSize: 15, fontFamily: FONT.black },
  title: { color: '#fff', fontSize: 21, fontFamily: FONT.black },
  sub: { color: '#c9c1e6', fontSize: 13, fontFamily: FONT.heavy },
  skip: { height: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center' },
  skipText: { color: '#c9c1e6', fontFamily: FONT.heavy, fontSize: 14 },

  // (under the fan: a card dragged goes over it)
  feed: { position: 'absolute', left: FEED_LEFT, zIndex: 4 },
  area: { flex: 1, zIndex: 1 },
  areaOn: { borderRadius: 14, boxShadow: '0px 0px 0px 4px #ffd23f, 0px 0px 18px 6px rgba(255,210,63,0.7)' },
  // (a long sentence grows up, never under the objects)
  infoRoom: { height: INFO_H, justifyContent: 'flex-end', zIndex: 2 },
  info: { ...sticker, borderRadius: 17, backgroundColor: S.box, paddingHorizontal: 14, paddingVertical: 9, gap: 4 },
  // (its sentence takes the whole width, under them)
  infoHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  infoName: { flex: 1, color: S.gold, fontFamily: FONT.black, fontSize: 16, lineHeight: 21 },
  cant: { color: '#fff', fontFamily: FONT.black, fontSize: 16, lineHeight: 22, textAlign: 'center' },
  useBtn: { maxWidth: 180 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  post: { borderRadius: 12 },
  postDim: { opacity: 0.4 },
  postOn: { boxShadow: '0px 0px 0px 3px #ffd23f, 0px 0px 14px 5px rgba(255,210,63,0.7)' },
  postClip: { borderRadius: 12, overflow: 'hidden', backgroundColor: C.card },

});
