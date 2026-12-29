/**
 * An open object pack (objectPack.ts), full screen: your bar on top, where it is in the shop, then the packet (how many objects you can still use: 1/3,
 * 1/5, 2/5) with Skip, the pack's objects in a row, the Use area under them, and the posts it drew from your feed.
 *
 * Pick an object and posts in any order. Tap an object: it's picked (the others shrink and dim) and a tooltip says
 * what it does; each object says how many posts it takes ("up to 3"). Picked posts stay as they are and the
 * others shrink a little and dim (no ring, no check mark), as the objects do. Drag an object onto Use to use it on
 * them (PackObject; picking it up picks it): Use lights up only when the object can take the posts picked (engine:
 * applyPackWhy); otherwise it says what's missing. A tap on Use uses the object picked (a screen reader can't drag).
 * With a pick left the pack stays open; a used object leaves the row. Using one, the object burns first (it's over the posts), then the change plays on each post, one after another: its old look goes
 * away (RevealLayer, Skia) and shows its new look underneath: a category or a delete burns (a deleted post to
 * nothing), a filter wipes on diagonally, a rarity draws its frame and tag; a hashtag pops onto the post. The pack
 * never closes by itself: with no pick left, a Done button takes Use's place. Skip always closes it.
 *
 * Your bar (ShopBar): tap one of your own objects for its tooltip and "Use on this post" / "Use on these N posts"
 * (the same limits), or drag it onto Use: it spends itself, not the pack's picks. Friends and objects can be sold here
 * too (drag onto Sell). An Algorithm pack has no posts: dragging shows only Sell.
 *
 * Some objects take no posts (a level, clout, a friend, or the whole pack): they can be used right away, and the line
 * under the title says what came of it. (A Friend pack has a screen of its own: FriendPackScreen.) An Algorithm pack has no posts: your kinds of hand and their levels are there instead.
 *
 * Opening: the objects slide in from the right one after another, then the posts fly up from the bottom in order.
 *
 * The posts look as in the feed: their picture (a plain post or an ad has none: its category's colours and icon),
 * the rarity's frame, the filter on the picture and the hashtag's sticker.
 */
import { FONT } from './AnimeText';
import { createRef, RefObject, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import type { SkImage } from '@shopify/react-native-skia';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TYPE_MAP } from '../game/content';
import { FILTERS } from '../game/deck';
import { runBalance } from '../game/locations';
import { applyOwnedWhy, applyPackWhy, maxPosts, mostPosts, PACK_KINDS, packKind, packObjectText, packPosts, packSize, picksLeft } from '../game/objectPack';
import { needsNoPost, OBJECT_MAP, ObjectDef, objectLabel } from '../game/objects';
import { withObjectNow } from '../game/currently';
import { useResult } from '../game/objectUse';
import { HAND_IDS } from '../game/hands';
import { RevealLayer, RevealMode, revealFor, snapshot } from './RevealLayer';
import { Anchor, Popover, tapAnchor, ViewRef } from './Popover';
import { ItemTip } from './Tip';
import { DeckCard, SaveData } from '../game/types';
import { RARITY } from '../theme';
import { burntAway, playFx, rectOf, Spot, useFx } from '../state/fx';
import { PACK_OPEN_MS } from './FxLayer';
import { HandLevel, HandLevelList } from './HandLevels';
import { C, GRADIENT, ShopBar } from './FriendShop';
import { OBJECT_ART } from './friendArt.generated';
import { ItemPic, STORE_PIC } from './ItemPic';
import { ZONE_H, zoneStyles } from './LoadoutBar';
import { PackObject } from './PackObject';
import { PICS } from './postArt.generated';
import { girlPic } from '../game/characters';
import { faceArt, PostFace } from './PostFace';
import { preloadPics } from './Pic';
import { hashtag } from './PostLook';

const PAD = 16;
const GAP = 8;
/** between the rows of the screen */
const ROW_GAP = 14;
/** a post's height (less on a short phone: `postH`), and everything else on the screen but its objects and posts */
const POST_H = 150;
const REST_H = 315;
const PINK = '#ff3d7f';
const ANIMATE = process.env.NODE_ENV !== 'test';

/** how long after the one before each post's change starts */
const STAGGER = 110;
/** how long one post's change takes to show */
const REVEAL_MS = 750;
/** the old looks' pictures get this long to be drawn before the new looks go in under them (a new canvas can take a few frames) */
const COVER_MS = 80;
/** the new looks' pictures: waited for this long at most */
const PICS_MS = 1500;
const after = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
/** A pack opening: what's in it comes in once its packet has burnt (`wait` ms) and its pictures are there */
export const packPicsIn = (pics: (number | undefined)[], wait: number) => Promise.all([after(wait), Promise.race([preloadPics(pics), after(PICS_MS)])]);

/** A post drawn from your feed, as the feed shows it (small). `reveal`: its old look going away over it; `popSeal`:
 *  its hashtag pops on (after `popSeal` ms) */
function PackPost({ card, width, height, on, dim, selectable, empty, faceRef, reveal, popSeal, onPress }: {
  card: DeckCard;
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
  const label = `${card.pic && PICS[girlPic(card.pic)] !== undefined ? '' : card.type === 'ads' ? 'An ' : 'A plain '}${t.label} post${card.rarity !== 'common' ? `, ${card.rarity}` : ''}${card.seal ? `, ${hashtag(card.seal)}` : ''}${card.filter ? `, ${FILTERS[card.filter].name}` : ''}`;
  return (
    <Pressable
      onPress={onPress}
      disabled={!selectable}
      // not picked while others are: smaller and dimmer (the picked ones stay as they are)
      style={[styles.post, { width, height }, dim && styles.postDim]}
      testID={`pack-post-${card.id}`}
      accessibilityLabel={label}
      accessibilityState={{ selected: on }}
    >
      {!empty && (
        <View ref={faceRef} collapsable={false} style={[StyleSheet.absoluteFill, styles.postClip]}>
          <PostFace card={card} width={width} height={height} radius={12} stroke={card.rarity === 'viral' ? 7 : 6} iconSize={22} popSeal={popSeal} testID={`pack-post-${card.id}`} />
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
function Copy({ card, width, height, side, k, onDone }: { card: DeckCard; width: number; height: number; side: 1 | -1; k: number; onDone?: () => void }) {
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
      <PostFace card={card} width={width - 4} height={height - 4} radius={10} stroke={6} iconSize={22} />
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
        <Text style={styles.packetWord}>PACK</Text>
        <Text style={styles.packetCount} testID="pack-count">{left}/{packSize(pack.size, runBalance(save)).objects}</Text>
      </LinearGradient>
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{kind.name}</Text>
        <Text style={[styles.sub, gold && { color: C.gold }]} testID="pack-sub">{children}</Text>
      </View>
      <Pressable onPress={onClose} style={styles.skip} testID="pack-skip" accessibilityLabel={left <= 0 ? 'Close the pack' : 'Skip the pack'}>
        <Text style={styles.skipText}>Skip</Text>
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
  // the picked object's tooltip: points at its card (null: closed). A tap anywhere else closes it; the object stays picked
  const [tip, setTip] = useState<Anchor | null>(null);
  const cards = useRef(new Map<number, RefObject<ViewRef | null>>()).current;
  const cardRef = (i: number) => {
    if (!cards.has(i)) cards.set(i, createRef<ViewRef>());
    return cards.get(i)!;
  };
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
  // the object in your hand is over Use; the one being used leaves the row at once
  const [overUse, setOverUse] = useState(false);
  const [using, setUsing] = useState<number | null>(null);
  const busy = !!anim;
  const o = picked === null ? null : objs[picked];
  const max = o ? maxPosts(o, b) : mostPosts(b);
  const why = picked === null ? 'Pick an object' : applyPackWhy(save, picked, sel);
  const hands = packKind(pack) === 'hands';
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
    void Promise.all([burntAway(), Promise.race([preloadPics(cards.map((x) => faceArt(x, save.feed))), after(PICS_MS)])]).then(() => setCopies({ from: c.from, cards }));
  }, [save]);

  // sizes: 3 objects in a row, or 5 smaller ones
  // a used object leaves the row (its index in the pack stays its id)
  const shown = objs.map((x, i) => ({ x, i })).filter(({ i }) => !pack.used.includes(i) && i !== using);
  const n = Math.max(1, shown.length);
  const big = n <= 3;
  const cardW = (W - PAD * 2 - GAP * (n - 1)) / n;
  const cardH = big ? 124 : 96;
  const postW = (W - PAD * 2 - GAP * 2) / 3;
  const rows = Math.max(1, Math.ceil((anim?.before ?? posts).length / 3));
  const postH = Math.max(90, Math.min(POST_H, (H - insets.top - insets.bottom - REST_H - cardH) / rows));

  // the pack opening: its objects slide in from the right, one after another, then its posts fly up from the
  // bottom, in order (0 → 1 each)
  const objIn = useRef(objs.map(() => new Animated.Value(ANIMATE ? 0 : 1))).current;
  const postIn = useRef(new Map(posts.map((c) => [c.id, new Animated.Value(ANIMATE ? 0 : 1)]))).current;
  useEffect(() => {
    if (!ANIMATE) return;
    const go = (v: Animated.Value, ms: number) => Animated.timing(v, { toValue: 1, duration: ms, easing: Easing.out(Easing.back(1.1)), useNativeDriver: true });
    // (the packet burns first)
    const wait = useFx.getState().list.some((e) => e.kind === 'pack') ? PACK_OPEN_MS : 0;
    let here = true;
    void packPicsIn([...objs.map((x) => OBJECT_ART[x.id]), ...posts.map((c) => faceArt(c, save.feed))], wait).then(() => here && Animated.parallel([
      Animated.stagger(90, objIn.map((v) => go(v, 420))),
      Animated.sequence([Animated.delay(250), Animated.stagger(70, [...postIn.values()].map((v) => go(v, 460)))]),
    ]).start());
    return () => void (here = false);
  }, [objIn, postIn]); // eslint-disable-line react-hooks/exhaustive-deps
  const fromRight = (v: Animated.Value) => ({ opacity: v.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }), transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [W, 0] }) }] });
  const fromBottom = (v: Animated.Value | undefined) =>
    v ? { opacity: v.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }), transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [500, 0] }) }] } : null;

  /** An object dragged this far down from its place is over the Use area: its picture is on it, up to a bit past it */
  const isOverUse = (dy: number) => dy > cardH / 2 + ROW_GAP - 30 && dy < cardH / 2 + ROW_GAP + ZONE_H + 25;
  const holdObject = (i: number, dy: number) => {
    if (picked !== i) {
      setPicked(i);
      // (it takes no posts)
      if (maxPosts(objs[i], b) === 0) setSel([]);
    }
    setTip(null);
    setOverUse(isOverUse(dy));
  };
  const dropObject = (dy: number | null, dx = 0) => {
    setOverUse(false);
    if (dy !== null && isOverUse(dy)) use({ dx, dy });
  };
  const pickObject = (i: number) => {
    if (busy || done || pack.used.includes(i)) return;
    setPicked(picked === i ? null : i);
    // (it takes no posts)
    if (picked !== i && maxPosts(objs[i], b) === 0) setSel([]);
    setTip(null);
    if (picked !== i) tapAnchor(cardRef(i), setTip);
  };
  const pickPost = (id: string) => {
    if (busy || done || (o && max === 0)) return;
    if (sel.includes(id)) setSel(sel.filter((x) => x !== id));
    else if (sel.length < mostPosts(b)) setSel([...sel, id]);
  };
  /**
   * Make the change (`apply`) with the posts still showing their old looks. Once the object has burnt away and the new looks'
   * pictures are there, snapshot the old looks and reveal the new ones under them one after another
   * (burn, wipe or frame: revealFor). A hashtag: no snapshot, its sticker pops on each post in turn.
   * (No snapshot, as in tests: the change shows at once.)
   */
  const play = async (ids: string[], x: ObjectDef, apply: () => void, ownIndex?: number) => {
    setPicked(null);
    setSel([]);
    setTip(null);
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
    const fresh = postsNow.current.filter((c) => ids.includes(c.id)).map((c) => faceArt(c, save.feed));
    await Promise.all([burntAway(), Promise.race([preloadPics(fresh), after(PICS_MS)])]);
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
  /** it flies to the centre first (`d`: dropped that far from its place), and works when it shakes */
  const use = (d?: { dx: number; dy: number }) => {
    if (busy || done || why || picked === null || !o || using !== null) return;
    const k = picked;
    const ids = sel;
    const from = rectOf(cardRef(k)).then((r): Spot | null => r && { x: r.x + r.w / 2 + (d?.dx ?? 0), y: r.y + r.h / 2 + (d?.dy ?? 0), size: d ? STORE_PIC : big ? 56 : 40 });
    setTip(null);
    const act = () => {
      revealed.current = 0;
      void play(ids, o, () => {
        onUse(k, ids);
        setUsing(null);
      });
    };
    if (!useFx.getState().on) return act();
    void from.then((at) => {
      setUsing(k);
      playFx({ kind: 'use', id: o.id, from: at, act });
    });
  };
  /** one of your own objects (from your bar's tooltip), on the posts picked: the pack's picks stay */
  const useOwned = (i: number) => {
    const x = OBJECT_MAP[(save.objects ?? [])[i]];
    if (busy || !x || applyOwnedWhy(save, i, sel)) return false;
    revealed.current = 0;
    const ids = sel;
    void play(ids, x, () => onUseOwned(i, ids), i);
  };
  // the grid: while a change plays, the posts in their places as they were (a changed one shows its new look under
  // its reveal; a deleted one, nothing)
  const grid = !anim ? posts : anim.hold ? anim.before : anim.before.map((c) => posts.find((p) => p.id === c.id) ?? c);

  let label: string;
  if (!o) label = sel.length ? `Use on ${sel.length} post${sel.length > 1 ? 's' : ''}` : 'Use';
  else if (max === 0) label = why ?? 'Use';
  else if (!sel.length) label = max === 1 ? 'Pick 1 post' : `Pick 1 to ${max} posts`;
  else if (why) label = why;
  else label = `Use on ${sel.length} post${sel.length > 1 ? 's' : ''}`;

  return (
    <LinearGradient colors={[C.bgTop, C.bg, C.bg]} locations={[0, 0.34, 1]} style={[styles.root, { paddingBottom: insets.bottom + 16 }]} testID="object-pack">
      {/* your bar, exactly where it is in the shop */}
      <View style={styles.bar}>
        <ShopBar
          where="pack"
          save={save}
          onSell={onSellFriend}
          onSellObject={onSellObject}
          onMoveFriend={onMoveFriend}
          onMoveObject={onMoveObject}
          objectWhy={(_id, i) => (busy ? 'Wait for it' : applyOwnedWhy(save, i, sel))}
          onUseObject={useOwned}
          useLabel={sel.length > 1 ? `Use on these ${sel.length} posts` : 'Use on this post'}
          dragUsable={hands}
        />
      </View>
      {/* the packet: how many objects you can still use */}
      <PackHead save={save} gold={!!result || (!done && pack.used.length > 0)} onClose={onClose}>
        {result ?? (done ? 'All used' : pack.used.length ? `${left} more to use` : hands ? `Level up ${size.picks} of these` : `Use ${size.picks} of these objects`)}
      </PackHead>

      {/* the objects */}
      <View style={[styles.objRow, { height: cardH + 6 }]}>
        {shown.map(({ x, i }) => {
          const isOn = picked === i;
          const m = maxPosts(x, b);
          const over = isOn && m > 0 && sel.length > m;
          // can't take the posts picked (too many, or they all have it), or can't be used now: disabled, as in your bar
          const off = !done && (sel.length > 0 || m === 0) && applyPackWhy(save, i, m === 0 ? [] : sel) !== null;
          return (
            <Animated.View key={i} style={[fromRight(objIn[i]), { zIndex: isOn ? 2 : 1 }]}>
            <PackObject id={x.id} width={cardW} height={cardH} picSize={big ? 56 : 40} enabled={!busy && !done} onHold={(dy) => holdObject(i, dy)} onDrop={dropObject} testID={`pack-drag-${i}`}>
            <Pressable
              ref={cardRef(i)}
              onPress={() => (off && !isOn ? undefined : pickObject(i))}
              style={[
                styles.obj,
                { width: cardW, height: cardH, borderColor: isOn ? PINK : 'transparent' },
                { opacity: off ? 0.3 : picked === null || isOn ? 1 : 0.5, transform: [{ scale: picked === null || isOn ? 1 : 0.88 }] },
              ]}
              testID={`pack-object-${i}`}
              accessibilityLabel={m === 0 ? objectLabel(x) : `${objectLabel(x)}, up to ${m} post${m > 1 ? 's' : ''}`}
              accessibilityState={{ selected: isOn, disabled: done || (off && !isOn) }}
            >
              <View style={[styles.objPic, big ? styles.objPicBig : styles.objPicSmall, { borderColor: RARITY[x.tier].color }]}>
                <ItemPic id={x.id} size={big ? 50 : 34} radius={9} />
              </View>
              <Text style={[styles.objName, !big && { fontSize: 10 }]} numberOfLines={2}>{objectLabel(x)}</Text>
              <Text style={[styles.objLimit, !big && { fontSize: 10 }, { color: over ? '#ff6b8a' : C.gold }]}>{m > 0 ? `up to ${m}` : x.gives.kind === 'level' && x.gives.id !== 'two' && x.gives.id !== 'all' && x.gives.id !== 'most' ? `Lvl ${(save.handLevels?.[x.gives.id] ?? 0) + 2}` : ' '}</Text>
            </Pressable>
            </PackObject>
            </Animated.View>
          );
        })}
      </View>

      {/* drop an object here to use it (all used: Done, in its place) */}
      {done ? (
        <Pressable onPress={onClose} style={styles.useWrap} testID="pack-done">
          <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.useFill}>
            <Text style={styles.useText}>Done</Text>
          </LinearGradient>
        </Pressable>
      ) : (
        <Pressable onPress={() => use()} disabled={!!why} style={[zoneStyles.zone, zoneStyles.use, styles.useZone, overUse && !why && zoneStyles.useOver]} testID="pack-use" accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!why }}>
          <Text style={zoneStyles.zoneText} numberOfLines={1}>{label}</Text>
        </Pressable>
      )}

      <Popover anchor={o && tip && !done ? tip : null} onClose={() => setTip(null)} prefer="below" testID="pack-tip">
        {o && (
          <ItemTip id={o.id} title={objectLabel(o)} text={withObjectNow(o, save, packObjectText(o, b))} />
        )}
      </Popover>

      {/* the posts drawn from your feed */}
      <Text style={styles.section}>{hands ? 'Your hands' : 'From your feed'}</Text>
      {hands && (
        <HandLevelList>
          {[...HAND_IDS].reverse().map((id) => (
            <HandLevel key={id} save={save} id={id} up={o?.gives.kind === 'level' && o.gives.id === id} />
          ))}
        </HandLevelList>
      )}
      <View style={styles.grid}>
        {grid.map((c, at) => (
          <Animated.View key={c.id} style={[fromBottom(postIn.get(c.id)), copies?.from === c.id && { zIndex: 3 }]}>
          {copies?.from === c.id && copies.cards.map((x, k) => <Copy key={x.id} card={x} width={postW} height={postH} side={at % 3 === 2 || (at % 3 === 1 && k === 1) ? -1 : 1} k={k} onDone={k === copies.cards.length - 1 ? () => setCopies(null) : undefined} />)}
          <PackPost
            card={c}
            width={postW}
            height={postH}
            on={sel.includes(c.id)}
            dim={sel.length > 0 && !sel.includes(c.id)}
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

  objRow: { flexDirection: 'row', gap: GAP, alignItems: 'center', zIndex: 2 },
  obj: { borderRadius: 14, borderWidth: 2, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 4 },
  objPic: { borderRadius: 12, borderWidth: 3, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  objPicBig: { width: 56, height: 56 },
  objPicSmall: { width: 40, height: 40 },
  objName: { color: '#fff', fontFamily: FONT.black, fontSize: 12, textAlign: 'center' },
  objLimit: { fontFamily: FONT.black, fontSize: 12 },

  section: { color: '#fff', fontFamily: FONT.black, fontSize: 15 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  post: { borderRadius: 12 },
  postDim: { opacity: 0.45, transform: [{ scale: 0.9 }] },
  postClip: { borderRadius: 12, overflow: 'hidden', backgroundColor: C.card },
  postBack: { borderRadius: 12, borderWidth: 2, borderColor: 'rgba(255,255,255,0.7)', alignItems: 'center', justifyContent: 'center' },

  // (as tall as the bar's zones)
  useZone: { height: ZONE_H },
  useWrap: { height: ZONE_H, borderRadius: 14, overflow: 'hidden' },
  useFill: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  useText: { color: '#fff', fontSize: 16, fontFamily: FONT.black },
});
