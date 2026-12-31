/**
 * An open Friend or Feed pack, full screen, as a social app's stories (picked 2026-12-29), all in one screen:
 *
 *   top       your bar, where it is in the shop; the pack, how many you can still take, and Skip; what this one does
 *   behind    this one filling the screen, looking as in the feed (FeedLook: its foil, its filter, its frame)
 *   carousel  every one of them, small (a friend: round, as everywhere), with its layers: the one on screen is bigger and lit
 *   bottom    its words (a post's: as in the feed), and the button that takes it
 *
 * It opens with the offer's blurred faces or posts flying to the carousel and turning into the friends or the posts
 * (FacesIn), on black; then the rest comes in.
 *
 * They're side by side: a swipe drags them with the finger, and let go, the next one (or the one before) slides into place,
 * or this one goes back; at the first and the last it only gives a little. A tap on the screen's right or left slides there
 * too, and so does one on the carousel. One you take leaves the screen (a post falls into your feed, a friend's face flies into your bar) and
 * the carousel closes up; with none left to take, the pack closes by itself.
 */
import { ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { haptic } from '../haptics';
import { FEED_BOTTOM, FEED_GAP, FEED_LEFT, FeedButton } from './FeedButton';
import { Pressable } from './Pressable';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { runBalance } from '../game/runBalance';
import { packKind, PACK_KINDS, packSize, picksLeft } from '../game/objectPack';
import type { FilterId, Rarity, SaveData } from '../game/types';
import { endFx, Rect, rectOf, useFx } from '../state/fx';
import { FONT } from './AnimeText';
import { FacesIn, FacesInProps } from './FacesIn';
import { FeedLook } from './FeedLook';
import { ShopBar, useOwn } from './FriendShop';
import { packPicsIn } from './ObjectPackScreen';
import { PackPic } from './ShopPics';
import { S, sticker, StickerButton } from './Sticker';
import { tr } from '../i18n';

const ANIMATE = process.env.NODE_ENV !== 'test';
/** the one you take leaves in this long; the last one: then the pack closes, once it's had time to land */
const LEAVE_MS = 420;
const CLOSE_MS = 500;
/** once the offer's faces are the friends (its posts, the posts), the rest comes in in this long */
const SHOW_MS = 320;
/** the next one slides into place in this long (a tap), or in as much of it as is left to go (a swipe) */
const SLIDE_MS = 230;
const SLIDE_MIN_MS = 110;
/** let go this far (px), or this fast (px/ms), it goes on to the next one; past the last one, it follows the finger this much */
const FAR = 60;
const FAST = 0.35;
const GIVE = 0.22;
const RING = 36;
/** a card of the carousel: the one on screen, and how much smaller the rest are */
const CARD_W = 80;
const CARD_H = 104;
const SMALL = 0.72;
const GAP = 9;
/** (drawn this much bigger, then made small: its icons and its frame go small with it) */
const DRAWN = 1.4;
/** the white border round a card */
const EDGE = 3;
const CARD_R = 14;
/** how far down the carousel its cards start */
const CARD_TOP = 13;

/** The handlers every open pack's screen gets (HomeScreen) */
export interface PackProps {
  save: SaveData;
  onUse: (index: number, postIds: string[]) => void;
  /** one of your own objects (`postIds`: on these posts of the pack; none: it needs none) */
  onUseOwned?: (index: number, postIds: string[]) => void;
  onMoveFriend?: (from: number, to: number) => void;
  onMoveObject?: (from: number, to: number) => void;
  onSellFriend?: (index: number) => void;
  onSellObject?: (index: number) => void;
  onClose: () => void;
}

export interface StoryItem {
  key: string;
  label: string;
  /** how it fills the screen */
  look: { art?: number; colors: [string, string]; tint?: boolean; rarity: Rarity; filter?: FilterId; post?: string; caption?: string };
  /** what it does, under the pack's name (null: nothing to say) */
  info: ReactNode;
  /** what's written at the bottom */
  words: ReactNode;
  /** its card in the carousel, this big */
  face: (width: number, height: number) => ReactNode;
  /** why it can't be taken now (null: it can) */
  why: string | null;
}

interface Props extends PackProps {
  items: StoryItem[];
  /** the button's word, and the pack's line: "Follow 1 of these friends", "1 more to follow", "All followed" */
  verb: string;
  what: string;
  taken: string;
  leaves: 'down' | 'fades';
  /** the carousel's are round: people, not posts */
  round?: boolean;
  /** how many more there's room for (a friend: your bar) */
  room?: number;
  /** what its button says with no room */
  full?: string;
  /** take this one (`from`: where it is on screen) */
  onTake: (index: number, from: Rect) => void;
}

/** where each card of the carousel is, from its middle: the ones left, side by side, the one on screen bigger */
function places(n: number, used: number[], at: number) {
  const left = Array.from({ length: n }, (_, i) => i).filter((i) => !used.includes(i));
  const w = (i: number) => (i === at ? CARD_W : CARD_W * SMALL);
  let x = -(left.reduce((sum, i) => sum + w(i), 0) + GAP * (left.length - 1)) / 2;
  const out = new Map<number, number>();
  for (const i of left) {
    out.set(i, x + w(i) / 2);
    x += w(i) + GAP;
  }
  return out;
}

export function PackStories({ save, items, verb, what, taken, leaves, round = false, room = Infinity, full = verb, onTake, onUseOwned = () => {}, onMoveFriend, onMoveObject, onSellFriend, onSellObject, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const { width: W, height: H } = useWindowDimensions();
  const pack = save.objectPack!;
  const kind = packKind(pack);
  const left = picksLeft(save);
  const { picks } = packSize(pack.size, runBalance(save));
  const sub = left <= 0 ? taken : pack.used.length ? tr`${left} more to ${verb.toLowerCase()}` : tr`${verb} ${picks} of these ${what}`;

  const [at, setAt] = useState(() => Math.max(0, items.findIndex((_, i) => !pack.used.includes(i))));
  // its pictures are there before the first one is
  const [ready, setReady] = useState(!ANIMATE);
  // just bought: the offer's faces or posts turn into the carousel first (`landed`: the ones that have)
  const [opening] = useState(() => (ANIMATE ? useFx.getState().list.find((e) => e.kind === 'pack' && e.pack === kind) : undefined));
  const [flight, setFlight] = useState<Pick<FacesInProps, 'kind' | 'seed' | 'from' | 'to'> | null>(null);
  const [landed, setLanded] = useState<number[]>([]);
  const root = useRef<React.ComponentRef<typeof View>>(null);
  const carousel = useRef<React.ComponentRef<typeof View>>(null);
  useEffect(() => {
    if (opening?.kind !== 'pack') return;
    let here = true;
    void Promise.all([opening.from, rectOf(root), rectOf(carousel)]).then(([from, screen, row]) => {
      if (!here) return;
      // (no telling where they are: they're just there)
      if (!from || !screen || !row) return setLanded(items.map((_, i) => i));
      const spots = places(items.length, [], 0);
      setFlight({
        kind: kind === 'posts' ? 'posts' : 'friends',
        seed: opening.seed,
        from: { x: from.x - screen.x, y: from.y - screen.y },
        to: items.map((_, i) => ({ x: row.x - screen.x + row.w / 2 + spots.get(i)!, y: row.y - screen.y + CARD_TOP + CARD_H / 2, scale: i === 0 ? 1 : SMALL })),
      });
    });
    return () => {
      here = false;
      endFx(opening.key);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  /** everything's there, and answers */
  const live = ready && (!opening || landed.length >= items.length);
  const show = useRef(new Animated.Value(opening ? 0 : 1)).current;
  const [shown, setShown] = useState(!opening);
  useEffect(() => {
    if (!live || shown) return;
    const a = Animated.timing(show, { toValue: 1, duration: SHOW_MS, easing: Easing.out(Easing.quad), useNativeDriver: true });
    a.start(({ finished }) => finished && setShown(true));
    return () => a.stop();
  }, [live, shown, show]);
  useEffect(() => {
    if (!ANIMATE) return;
    let here = true;
    void packPicsIn(items.map((x) => x.look.art), 0).then(() => here && setReady(true));
    return () => void (here = false);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // the one you take leaves the screen, then the next one is there (the last one of all: the one before)
  const leave = useMemo(() => new Animated.Value(0), [at]); // eslint-disable-line react-hooks/exhaustive-deps
  const busy = useRef(false);
  const [leaving, setLeaving] = useState(false);
  const near = (from: number, by: 1 | -1) => {
    let to = from + by;
    while (pack.used.includes(to)) to += by;
    return items[to] ? to : null;
  };
  const step = (by: 1 | -1) => {
    const to = near(at, by);
    if (to !== null && !busy.current && live && left > 0) {
      haptic('select', 'card');
      setAt(to);
    }
  };
  const after = near(at, 1) ?? near(at, -1);
  const off = !live || left <= 0 || room < 1 || !!items[at].why || leaving;
  const take = () => {
    if (off || busy.current) return;
    onTake(at, { x: W * 0.2, y: H * 0.3, w: W * 0.6, h: W * 0.6 });
    const next = () => {
      busy.current = false;
      setLeaving(false);
      // (with none left to take it's gone: the pack closes)
      if (left <= 1 || after === null) return;
      setAt(after);
    };
    if (!ANIMATE) return next();
    busy.current = true;
    setLeaving(true);
    Animated.timing(leave, { toValue: 1, duration: LEAVE_MS, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(next);
  };
  const close = useRef(onClose);
  close.current = onClose;
  const done = left <= 0 || pack.used.length >= items.length;
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => close.current(), LEAVE_MS + CLOSE_MS);
    return () => clearTimeout(t);
  }, [done]);

  // (while one leaves, the carousel is already on the next one)
  const lit = leaving && after !== null && left > 0 ? after : at;
  const spots = useMemo(() => places(items.length, pack.used, lit), [items.length, pack.used, lit]);
  // side by side: each one's place is how many there are before it (one that's taken: the next one's already under it)
  const rank = (i: number) => items.slice(0, i).filter((_, k) => !pack.used.includes(k)).length;
  const place = rank(lit) * W;
  const scroll = useRef(new Animated.Value(place)).current;
  /** where it's going, and where it is */
  const was = useRef({ place, now: place });
  useEffect(() => {
    const id = scroll.addListener(({ value }) => void (was.current.now = value));
    return () => scroll.removeListener(id);
  }, [scroll]);
  const settle = (to: number) => {
    const ms = Math.max(SLIDE_MIN_MS, SLIDE_MS * Math.min(1, Math.abs(to - was.current.now) / W));
    Animated.timing(scroll, { toValue: to, duration: ms, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  };
  const moved = useRef(pack.used.length);
  useLayoutEffect(() => {
    if (was.current.place === place) return;
    was.current.place = place;
    // (one was just taken: the next one is under it at once)
    const jump = !ANIMATE || moved.current !== pack.used.length;
    if (jump) {
      scroll.stopAnimation();
      scroll.setValue(place);
      was.current.now = place;
    } else settle(place);
  });
  useLayoutEffect(() => void (moved.current = pack.used.length));
  const beside = (i: number) => {
    const at = rank(i) * W;
    return scroll.interpolate({ inputRange: [at - W, at, at + W], outputRange: [W, 0, -W], extrapolate: 'clamp' });
  };
  // a swipe sideways, on the picture or on the carousel
  const finger = useRef({ can: () => false, near, step, settle, place, at, from: 0 });
  Object.assign(finger.current, { can: () => !busy.current && live && left > 0, near, step, settle, place, at });
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_e, g) => Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderGrant: () => {
        scroll.stopAnimation();
        finger.current.from = was.current.now;
      },
      onPanResponderMove: (_e, g) => {
        const f = finger.current;
        if (!f.can()) return;
        const more = f.near(f.at, g.dx < 0 ? 1 : -1) !== null;
        scroll.setValue(f.from - g.dx * (more ? 1 : GIVE));
      },
      onPanResponderRelease: (_e, g) => {
        const f = finger.current;
        if (!f.can()) return;
        const by = g.dx < 0 ? 1 : -1;
        /** how fast it goes the way it was dragged (less than 0: back again) */
        const v = -g.vx * by;
        const on = v > FAST || (Math.abs(g.dx) > FAR && v > -FAST);
        if (on && f.near(f.at, by) !== null) f.step(by);
        else f.settle(f.place);
      },
      onPanResponderTerminate: () => finger.current.settle(finger.current.place),
    }),
  ).current;
  const x = items[at];
  const gone = pack.used.includes(at) && !leaving;
  /** it's there, on screen or beside it (the taken ones aren't, nor is anything once none is left to take) */
  const there = (i: number) => (i === at ? !gone : left > 0 && !pack.used.includes(i));
  // what this one does: gone as it slides away, back as the next one comes
  const here = scroll.interpolate({ inputRange: [place - W * 0.5, place, place + W * 0.5], outputRange: [0, 1, 0], extrapolate: 'clamp' });

  return (
    <View ref={root} collapsable={false} style={[{ flex: 1 }, styles.screen]} testID={kind === 'friends' ? 'friend-pack' : 'feed-pack'}>
      {/* (all of them are there from the start, side by side: the one that comes next has its picture at once) */}
      {ready && items.map((item, i) => {
        const on = i === at && !gone;
        return (
          <Animated.View
            key={item.key}
            aria-hidden={!on}
            style={[
              StyleSheet.absoluteFill,
              styles.screen,
              { zIndex: on ? 2 : 1 },
              !(on && leaving) && { transform: [{ translateX: beside(i) }] },
              on && leaving && leaves === 'down' && { transform: [{ translateY: leave.interpolate({ inputRange: [0, 1], outputRange: [0, H] }) }, { rotate: leave.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '8deg'] }) }] },
              on && leaving && leaves === 'fades' && { opacity: leave.interpolate({ inputRange: [0, 0.4, 1], outputRange: [1, 1, 0] }) },
              !there(i) && { opacity: 0 },
            ]}
          >
            <FeedLook {...item.look} rarity={there(i) && Math.abs(rank(i) - rank(lit)) <= 1 ? item.look.rarity : 'common'} width={W} height={H} shadeTop={insets.top + 330} shadeBottom={H * 0.5} />
          </Animated.View>
        );
      })}
      {!shown && <Animated.View style={[StyleSheet.absoluteFill, styles.screen, { zIndex: 3, opacity: Animated.subtract(1, show) }]} pointerEvents="none" />}
      <View style={[StyleSheet.absoluteFill, { zIndex: 3 }]} {...pan.panHandlers}>
        <Pressable haptic={null} style={[styles.side, { left: 0, width: '32%' }]} onPress={() => step(-1)} accessibilityRole="button" accessibilityLabel={tr('The one before')} testID="story-back" />
        <Pressable haptic={null} style={[styles.side, { right: 0, width: '68%' }]} onPress={() => step(1)} accessibilityRole="button" accessibilityLabel={tr('The next one')} testID="story-next" />
      </View>

      <View style={{ flex: 1, zIndex: 4 }} pointerEvents="box-none">
        <ShopBar where="pack" save={save} onSell={onSellFriend} onSellObject={onSellObject} onMoveFriend={onMoveFriend} onMoveObject={onMoveObject} {...useOwn(save, (i) => onUseOwned(i, []))} />
        <View style={styles.head} pointerEvents="box-none">
          <View style={[styles.ring, { borderColor: PACK_KINDS[kind].colors[2] }]} pointerEvents="none">
            <PackPic kind={kind} width={RING - 5} height={RING - 5} />
          </View>
          <View style={{ flex: 1 }} pointerEvents="none">
            <Text style={styles.name}>{PACK_KINDS[kind].name}</Text>
            <Text style={styles.sub} testID="pack-sub">{sub}</Text>
          </View>
          <Pressable onPress={onClose} style={styles.skip} hitSlop={6} accessibilityRole="button" accessibilityLabel={done ? tr('Close the pack') : tr('Skip the pack')} testID="pack-skip">
            <Text style={styles.skipText}>{tr('Skip')}</Text>
          </Pressable>
        </View>
        {live && !gone && !leaving && x.info && <Animated.View style={[styles.info, { opacity: shown ? here : show }]} pointerEvents="none" testID="pack-info">{x.info}</Animated.View>}

        <View style={{ flex: 1 }} pointerEvents="none" />
        {(ready || opening) && (
          <View style={{ paddingBottom: insets.bottom + FEED_BOTTOM }} pointerEvents="box-none">
            <View ref={carousel} collapsable={false} style={styles.carousel} testID="pack-carousel" {...pan.panHandlers}>
              {items.map((item, i) => (
                <Card key={item.key} item={item} x={spots.get(i)} on={i === lit} round={round} hidden={!!opening && !landed.includes(i)} onPress={() => !busy.current && live && left > 0 && setAt(i)} />
              ))}
            </View>
            <Animated.View style={{ opacity: show }} pointerEvents="none">
              {items.map((item, i) => (
                <Animated.View key={item.key} aria-hidden={i !== at} style={[styles.words, i !== at && styles.beside, { transform: [{ translateX: beside(i) }] }, (leaving || !there(i)) && { opacity: 0 }]} testID={i === at ? `story-${item.key}` : undefined}>{item.words}</Animated.View>
              ))}
            </Animated.View>
            <Animated.View style={[styles.foot, { opacity: show }]}>
              <FeedButton save={save} />
              <StickerButton label={room < 1 && left > 0 ? full : verb} onPress={take} disabled={off} style={{ flex: 1 }} testID="story-take" />
            </Animated.View>
          </View>
        )}
      </View>
      {flight && (
        <FacesIn
          {...flight}
          card={round ? { w: CARD_W, h: CARD_W, r: CARD_W / 2 } : { w: CARD_W, h: CARD_H, r: CARD_R / DRAWN }}
          onLand={(i) => {
            haptic('select', 'card');
            setLanded((l) => [...l, i]);
          }}
          onDone={() => setFlight(null)}
        />
      )}
    </View>
  );
}

/** One of the carousel (`x`: where its middle is; none: it's taken, it goes; `hidden`: its face isn't there yet) */
function Card({ item, x, on, round, hidden, onPress }: { item: StoryItem; x: number | undefined; on: boolean; round: boolean; hidden: boolean; onPress: () => void }) {
  const gone = x === undefined;
  const h = round ? CARD_W : CARD_H;
  const at = useRef(new Animated.Value(x ?? 0)).current;
  const size = useRef(new Animated.Value(gone ? 0 : on ? 1 : SMALL)).current;
  useEffect(() => {
    const to = gone ? 0 : on ? 1 : SMALL;
    if (!ANIMATE) {
      size.setValue(to);
      if (!gone) at.setValue(x);
      return;
    }
    const a = Animated.parallel([
      Animated.timing(size, { toValue: to, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      ...(gone ? [] : [Animated.timing(at, { toValue: x, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true })]),
    ]);
    a.start();
    return () => a.stop();
  }, [x, gone, on, at, size]);
  return (
    <Animated.View
      pointerEvents={gone ? 'none' : 'auto'}
      aria-hidden={gone}
      style={[styles.place, { height: h * DRAWN, marginTop: (-h * DRAWN) / 2, opacity: size.interpolate({ inputRange: [0, SMALL], outputRange: [0, 1], extrapolate: 'clamp' }), transform: [{ translateX: at }, { scale: Animated.multiply(size, 1 / DRAWN) }] }, hidden && { opacity: 0 }]}
    >
      <Pressable onPress={onPress} disabled={gone} style={[styles.card, round && { borderRadius: (CARD_W * DRAWN) / 2 }, on && styles.lit]} accessibilityRole="button" accessibilityLabel={item.label} accessibilityState={{ selected: on }} testID={`pack-card-${item.key}`}>
        {item.face(CARD_W * DRAWN - EDGE * 2, h * DRAWN - EDGE * 2)}
      </Pressable>
    </Animated.View>
  );
}

const text = { color: '#fff', textShadowColor: '#000', textShadowRadius: 4 };

const styles = StyleSheet.create({
  // (web: a finger swipes it, it doesn't pick the text)
  screen: { backgroundColor: '#0f0b19', overflow: 'hidden', ...(Platform.OS === 'web' ? ({ userSelect: 'none', touchAction: 'none' } as object) : {}) },
  side: { position: 'absolute', top: 0, bottom: 0 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16 },
  ring: { width: RING, height: RING, borderRadius: RING / 2, borderWidth: 2.5, overflow: 'hidden' },
  name: { ...text, fontFamily: FONT.black, fontSize: 16, lineHeight: 21 },
  sub: { ...text, fontFamily: FONT.heavy, fontSize: 12, lineHeight: 16 },
  skip: { height: 40, paddingHorizontal: 16, borderRadius: 20, backgroundColor: 'rgba(29,23,41,0.92)', alignItems: 'center', justifyContent: 'center' },
  skipText: { color: '#d9d2f3', fontFamily: FONT.heavy, fontSize: 14 },
  info: { marginTop: 12, marginHorizontal: 16, gap: 5, backgroundColor: 'rgba(18,12,36,0.66)', borderRadius: 14, paddingHorizontal: 13, paddingVertical: 9 },
  carousel: { height: CARD_H + 26 },
  place: { position: 'absolute', left: '50%', top: CARD_TOP + CARD_H / 2, width: CARD_W * DRAWN, marginLeft: (-CARD_W * DRAWN) / 2 },
  card: { ...sticker, width: '100%', height: '100%', borderWidth: EDGE, borderRadius: CARD_R, overflow: 'hidden', backgroundColor: S.dark },
  lit: { borderColor: S.gold, boxShadow: '0px 0px 18px 6px rgba(255,210,63,0.75)' },
  beside: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  foot: { flexDirection: 'row', gap: FEED_GAP, marginHorizontal: FEED_LEFT },
  words: { paddingHorizontal: 18, gap: 8, marginTop: 4, marginBottom: 16 },
});
