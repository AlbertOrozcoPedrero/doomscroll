/**
 * How to play: eight short pages, an idea each (a picture, a title, a few lines), then the guided run (state/guide.ts). From the
 * main menu, and before a new player's first run. Its script: docs/how-to-play.md. Every number is balance.ts's.
 */
import { ReactNode, useEffect, useRef, useState } from 'react';
import { Animated, Easing, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { FONT, INK, OutlinedText } from '../components/AnimeText';
import { CharacterFace } from '../components/Character';
import { HandChips } from '../components/HandChips';
import { Clout, Icon, ICON_COLOR, IconName, TypeIcon } from '../components/Icons';
import { ItemPic } from '../components/ItemPic';
import { RichText } from '../components/Chips';
import { PostFace } from '../components/PostFace';
import { Pressable } from '../components/Pressable';
import { CHEVRONS } from '../components/ScrollsLeft';
import { PackPic, VoucherPic } from '../components/ShopPics';
import { Backdrop, S, sticker, StickerButton, stickerSm } from '../components/Sticker';
import { useHardwareBack } from '../components/useHardwareBack';
import { BASE } from '../game/balance';
import { feedPic } from '../game/characters';
import { TYPE_MAP } from '../game/content';
import { BAD_KINDS, BAD_POSTS } from '../game/deck';
import { GUIDED_FRIEND, GUIDED_OBJECT, guidedSave } from '../game/guidedRun';
import { HAND_NAMES, HandId } from '../game/hands';
import type { TypeId } from '../game/types';
import { useRunStore } from '../state/runStore';
import { HIT_WORD, SCORE_BLUE, SCORE_RED } from '../theme';
import { tr } from '../i18n';
import { PayLine } from './PayoutScreen';
import { RoundTarget } from './RoundScreen';

const ANIMATE = process.env.NODE_ENV !== 'test';
const B = BASE;
const LIKES = B.start.hands * B.hand.size;
/** the posts of the pictures: any category's is worth the same */
const DOPAMINE = B.categories.pets.view[0];
const EXAMPLE: TypeId[] = ['pets', 'pets', 'pets', 'food', 'food'];
const PIC: Record<string, string> = { pets: 'hana-1', food: 'lulu-1' };

const P = ({ children, small }: { children: string; small?: boolean }) => <RichText text={children} size={small ? 15 : 16} lineHeight={small ? 20 : 23} />;
/** A picture and its line */
const Row = ({ pic, name, children }: { pic: ReactNode; name?: string; children: string }) => (
  <View style={st.row}>
    <View style={st.rowPic}>{pic}</View>
    <View style={{ flex: 1 }}><RichText text={children} size={15} lineHeight={20} lead={!!name && <Text style={st.name}>{name}:</Text>} /></View>
  </View>
);
const Line = ({ children }: { children: string }) => (
  <View style={st.bullet}>
    <Clout size={17} />
    <View style={{ flex: 1 }}><RichText text={children} size={15} lineHeight={20} /></View>
  </View>
);

/** A post, small, as in your feed's grid */
const Post = ({ type, w, pic = PIC[type], children }: { type: TypeId; w: number; pic?: string; children?: ReactNode }) => (
  <View style={[stickerSm, st.post, { width: w, height: w * 1.3 }]}>
    <PostFace card={{ type, rarity: 'common', pic }} width={w} height={w * 1.3} radius={10} />
    {children}
  </View>
);

/** A button of the feed, with its number */
const Rail = ({ icon, n, fill }: { icon: IconName; n: number; fill?: string }) => (
  <View style={st.rail}>
    <Icon name={icon} size={38} fill={fill} />
    <Text style={st.railN}>{n}</Text>
  </View>
);

/** Swipe up: the feed's own arrows, going up over the post */
function SwipeUp() {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!ANIMATE) return;
    const a = Animated.loop(Animated.timing(v, { toValue: 1, duration: 1300, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    a.start();
    return () => a.stop();
  }, [v]);
  return (
    <Animated.View style={[st.swipe, { opacity: v.interpolate({ inputRange: [0, 0.2, 0.75, 1], outputRange: [ANIMATE ? 0 : 1, 1, 1, 0] }), transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [34, -34] }) }] }]}>
      <Svg width={58} height={58} viewBox="0 0 24 24">
        <Path d={CHEVRONS} stroke={INK} strokeWidth={5.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <Path d={CHEVRONS} stroke="#fff" strokeWidth={2.8} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </Animated.View>
  );
}

/** The kinds of hit: the posts each needs, by category */
const HITS: [HandId, [TypeId, number][]][] = [
  ['twoPair', [['pets', 2], ['food', 2]]],
  ['triple', [['pets', 3]]],
  ['full', [['pets', 3], ['food', 2]]],
  ['four', [['pets', 4]]],
  ['five', [['pets', 5]]],
];
const Hits = ({ w }: { w: number }) => (
  <View style={st.card} testID="how-to-hits">
    {HITS.map(([id, runs]) => (
      <View key={id} style={[st.hit, w < 360 && { gap: 6 }]}>
        <Text style={[st.hitName, w < 360 && { fontSize: 13 }]}>{HAND_NAMES[id]}</Text>
        <HandChips runs={runs.map(([type, n]) => ({ type, posts: Array.from({ length: n }, () => ({ type })) }))} size={w < 360 ? 16 : 22} />
        <Text style={[st.num, st.hitNum, { backgroundColor: SCORE_BLUE }]}>{B.hand.dopamine[id]}</Text>
        <Text style={[st.num, st.hitNum, { backgroundColor: SCORE_RED }]}>×{B.hand.rush[id]}</Text>
      </View>
    ))}
  </View>
);

/** what the example's hit adds up to */
const POINTS = B.hand.dopamine.full + EXAMPLE.length * DOPAMINE;

const Score = ({ w }: { w: number }) => {
  return (
    <View style={{ gap: 18, alignItems: 'center' }}>
      <View style={st.sum}>
        <Text style={[st.p, { color: HIT_WORD, fontFamily: FONT.black }]}>{HAND_NAMES.full}</Text>
        <Text style={[st.num, { backgroundColor: SCORE_BLUE }]}>+{B.hand.dopamine.full}</Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 9 }}>
        {EXAMPLE.map((t, i) => (
          <View key={i} style={{ alignItems: 'center', gap: 7 }}>
            <Post type={t} w={w} pic={`${t === 'pets' ? 'hana' : 'lulu'}-${(i % 3) + 1}`} />
            <Text style={[st.num, { backgroundColor: SCORE_BLUE }]}>+{DOPAMINE}</Text>
          </View>
        ))}
      </View>
      <View style={st.sum}>
        <Text style={[st.num, st.big, { backgroundColor: SCORE_BLUE }]}>{POINTS}</Text>
        <OutlinedText style={st.op}>×</OutlinedText>
        <Text style={[st.num, st.big, { backgroundColor: SCORE_RED }]}>{B.hand.rush.full}</Text>
        <OutlinedText style={st.op}>=</OutlinedText>
        <OutlinedText style={st.total}>{POINTS * B.hand.rush.full}</OutlinedText>
      </View>
    </View>
  );
};

const NEXT_UP: TypeId[] = ['pets', 'food', 'travel'];
const Saved = () => (
  <View style={st.feed}>
    <View style={{ gap: 9 }}>
      {NEXT_UP.map((t) => (
        <View key={t} style={[stickerSm, st.cell, { backgroundColor: TYPE_MAP[t].colors[0][1] }]}>
          <TypeIcon type={t} size={25} strokeWidth={2.2} />
        </View>
      ))}
    </View>
    <View style={{ alignItems: 'center', gap: 12 }}>
      <Post type="food" w={96} />
      <Rail icon="bookmark" n={B.start.saves} fill={ICON_COLOR.bookmark} />
    </View>
  </View>
);

/** What a target pays with these many likes left and this much clout held */
function Paid() {
  const left = 15;
  const pays = [B.clout.perNight.normal, (left / B.hand.size) * B.clout.perUnusedHand, 1];
  return (
    <View style={st.card}>
      <PayLine label={tr('Target')} n={pays[0]} />
      <PayLine label={tr`${left} [like:Likes] left (${B.clout.perUnusedHand} per ${B.hand.size})`} n={pays[1]} />
      <PayLine label={tr('Interest')} n={pays[2]} />
      <View style={st.rule} />
      <PayLine label={tr('Total')} n={pays.reduce((a, n) => a + n, 0)} big />
    </View>
  );
}

function Page({ i, w }: { i: number; w: number }) {
  const feed = useRunStore((s) => s.save?.feed);
  const [round] = useState(() => ({ ...guidedSave(), targets: undefined, day: 1 }));
  switch (i) {
    case 0:
      return (
        <>
          <View style={{ gap: 13 }}>{[1, 2, 3].map((d) => <RoundTarget key={d} save={round} day={d} />)}</View>
          <Title>{tr('Beat the target')}</Title>
          <P>{tr('Each target asks for an amount of Dopamine. Reach it before you run out of [like:Likes], or the run is over.')}</P>
          <P>{tr`Every third target has a boss that changes the rules. Beat all ${B.run.rounds} bosses to win.`}</P>
        </>
      );
    case 1:
      return (
        <>
          <View style={st.feed}>
            <Post type="pets" w={136}><SwipeUp /></Post>
            <Rail icon="heart" n={LIKES} fill="#ff3b5c" />
          </View>
          <Title>{tr('Like it or Skip it')}</Title>
          <P>{tr`Double-tap a post to [like:Like] it, or tap the heart. You have ${LIKES} [like:Likes] per target.`}</P>
          <P>{tr`Swipe up for the next post. Passing a good post without a [like:Like] or a [save:Save] uses a [skip:Skip], and you have ${B.sleep.skips} per target. With no [skip:Skips] left, you have to [like:Like] it or [save:Save] it.`}</P>
        </>
      );
    case 2:
      return (
        <>
          <Hits w={w} />
          <Title>{tr`${B.hand.size} Likes make a hit`}</Title>
          <P>{tr('[like:Like] posts of the same category: Fitness, Pets, Food or Travel. The better they match, the more Dopamine and Rush the hit starts with.')}</P>
          <P>{tr`Only the posts that match score. With no match, it's a Plain hit: only ${B.hand.dopamine.none} Dopamine.`}</P>
        </>
      );
    case 3:
      return (
        <>
          <Score w={Math.min(60, (w - 40 - 36) / 5)} />
          <Title>{tr('Dopamine × Rush')}</Title>
          <P>{tr('A hit starts with its own Dopamine, and each post that scores adds more. Then the total is multiplied by the Rush.')}</P>
          <P>{tr`A Triple-Double starts with ${B.hand.dopamine.full}, and its ${EXAMPLE.length} posts give ${DOPAMINE} each: ${POINTS} × ${B.hand.rush.full} = ${POINTS * B.hand.rush.full}.`}</P>
        </>
      );
    case 4:
      return (
        <>
          <Saved />
          <Title>{tr('Save it for later')}</Title>
          <P>{tr`You [foresee:Foresee] the next ${B.start.foresee} posts. If a good one doesn't fit your hit, tap the bookmark to [save:Save] it. You have ${B.start.saves} [save:Saves] per target.`}</P>
          <P>{tr('Hold the bookmark to see your [save:Saved] posts, and tap one to bring it back.')}</P>
        </>
      );
    case 5:
      return (
        <>
          <Title>{tr('Watch out for bad posts')}</Title>
          <P>{tr("You can't [like:Like] them, and they act as soon as they show up. Scrolling past them is free.")}</P>
          <View style={[st.card, { gap: 12 }]}>
            {BAD_KINDS.map((k) => (
              <Row key={k} pic={<CharacterFace id={feedPic(`${BAD_POSTS[k].who}-1`, feed).split('-')[0]} size={54} />} name={BAD_POSTS[k].name}>
                {BAD_POSTS[k].text(B)}
              </Row>
            ))}
          </View>
        </>
      );
    case 6:
      return (
        <>
          <Paid />
          <Title>{tr('Get paid in clout')}</Title>
          <P>{tr('Beat a target and you earn clout to spend in the shop:')}</P>
          <View style={{ gap: 8 }}>
            <Line>{tr`${B.clout.perNight.normal} for a target, ${B.clout.perNight.minor} or ${B.clout.perNight.major} for a boss`}</Line>
            <Line>{tr`${B.clout.perUnusedHand} for every ${B.hand.size} [like:Likes] you didn't use`}</Line>
            <Line>{tr`1 for every ${B.clout.interestPer} clout you already had, up to ${B.clout.interestMax}`}</Line>
          </View>
        </>
      );
    default:
      return (
        <>
          <Title>{tr('Build your feed')}</Title>
          <View style={[st.card, { gap: 9, paddingVertical: 10 }]}>
            <Row pic={<ItemPic id={GUIDED_FRIEND} size={50} />}>{tr`Friends: they help every time their condition is met. You can follow ${B.friends.slots}.`}</Row>
            <Row pic={<ItemPic id={GUIDED_OBJECT} size={50} radius={10} />}>{tr`Objects: one use each. Most change your posts for the rest of the run. You can hold ${B.objects.slots}.`}</Row>
            <Row pic={<View style={st.pack}><PackPic kind="hands" width={42} height={54} /></View>}>{tr('Packs: open one and pick what you want: friends, objects, new posts or hit levels.')}</Row>
            <Row pic={<VoucherPic id="vip" size={50} radius={10} />}>{tr("Subscriptions: they last the whole run. There's a new one after each boss.")}</Row>
          </View>
          <P small>{tr('Tap anything to see what it does. Refresh changes the offers, but not the subscription. Drag a friend or an object down to sell it. To use an object in the feed, tap it on a post you want to change.')}</P>
          <P small>{tr('Targets keep going up, so start with friends that work well together.')}</P>
        </>
      );
  }
}
const Title = ({ children }: { children: string }) => <OutlinedText style={st.title}>{children}</OutlinedText>;
const PAGES = 8;

export function HowToPlayScreen({ onClose, onGuided }: { onClose: () => void; onGuided: () => void }) {
  const insets = useSafeAreaInsets();
  const { width: W } = useWindowDimensions();
  const [page, setPage] = useState(0);
  const list = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const last = page === PAGES - 1;
  useHardwareBack(onClose);
  const next = () => {
    if (last) return onGuided();
    setPage(page + 1);
    list.current?.scrollTo?.({ x: (page + 1) * W, animated: true });
  };
  return (
    <View style={[StyleSheet.absoluteFill, st.root]} testID="how-to-play">
      <Backdrop />
      <View style={[st.head, { paddingTop: insets.top + 12 }]}>
        <OutlinedText style={st.headText}>{tr('How to play')}</OutlinedText>
        <Pressable onPress={onClose} hitSlop={14} accessibilityRole="button" testID="how-to-skip">
          <Text style={st.skip}>{tr('Skip')}</Text>
        </Pressable>
      </View>
      <ScrollView
        ref={list}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        // (the page you let go on: while a button's scroll goes there, it's there already)
        onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / W))}
        scrollEventThrottle={16}
        style={{ flex: 1 }}
        testID="how-to-pages"
      >
        {Array.from({ length: PAGES }, (_, i) => (
          <ScrollView key={i} style={{ width: W }} contentContainerStyle={st.page} showsVerticalScrollIndicator={false} testID={`how-to-page-${i + 1}`}>
            <Page i={i} w={W} />
          </ScrollView>
        ))}
      </ScrollView>
      <View style={[st.foot, { paddingBottom: insets.bottom + 16 }]}>
        <View style={st.dots} accessibilityLabel={`${page + 1} / ${PAGES}`}>
          {Array.from({ length: PAGES }, (_, i) => <View key={i} style={[st.dot, i === page && st.dotOn]} />)}
        </View>
        <StickerButton label={last ? tr('Guided run') : tr('Next')} onPress={next} testID={last ? 'how-to-guided' : 'how-to-next'} />
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  root: { zIndex: 20, backgroundColor: S.night[2] },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingBottom: 6 },
  headText: { color: '#fff', fontSize: 20, lineHeight: 27 },
  skip: { color: S.soft, fontFamily: FONT.heavy, fontSize: 16, lineHeight: 22 },
  page: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 20, paddingVertical: 14, gap: 14 },
  title: { color: '#fff', fontSize: 28, lineHeight: 36, marginTop: 4 },
  p: { color: '#fff', fontFamily: FONT.heavy, fontSize: 16, lineHeight: 23 },
  name: { color: S.gold, fontFamily: FONT.black, fontSize: 15, lineHeight: 20 },
  foot: { paddingHorizontal: 20, paddingTop: 10, gap: 14 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.3)' },
  dotOn: { width: 22, backgroundColor: S.pink },

  card: { ...sticker, backgroundColor: S.dark, borderRadius: 17, paddingHorizontal: 14, paddingVertical: 12, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowPic: { width: 54, alignItems: 'center' },
  bullet: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  rule: { height: 2, backgroundColor: 'rgba(255,255,255,0.2)', marginVertical: 2 },
  pack: { borderRadius: 7, overflow: 'hidden' },

  feed: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 34 },
  post: { borderRadius: 13, overflow: 'hidden', backgroundColor: S.dark },
  swipe: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  rail: { alignItems: 'center', gap: 2 },
  railN: { color: '#fff', fontFamily: FONT.black, fontSize: 19, lineHeight: 25 },
  cell: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  hit: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 30 },
  hitName: { flex: 1, color: HIT_WORD, fontFamily: FONT.black, fontSize: 15, lineHeight: 20 },
  hitNum: { minWidth: 40 },
  num: { color: '#fff', fontFamily: FONT.black, fontSize: 15, lineHeight: 21, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 2, textAlign: 'center', overflow: 'hidden' },
  sum: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  big: { fontSize: 28, lineHeight: 37, paddingHorizontal: 12, borderRadius: 11 },
  op: { color: '#fff', fontSize: 24, lineHeight: 32 },
  total: { color: S.gold, fontSize: 34, lineHeight: 44 },
});
