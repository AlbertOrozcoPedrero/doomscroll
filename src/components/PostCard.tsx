import { getBalance } from '../game/balance';
import { memo, ReactNode, useEffect, useRef, useState } from 'react';
import { Animated, GestureResponderEvent, StyleSheet, Text, View } from 'react-native';
import { Pressable } from './Pressable';
import { PICS } from './postArt.generated';
import { FEED_ICON } from './DeckCards';
import { describePlayable, isInteractive } from '../game/engine';
import { BadBanner } from './BadBanner';
import { shownPic } from '../game/postArt';
import { FeedLook } from './FeedLook';
import { FILTER_LOOK, GoldHalo } from './FilterLook';
import { MINIGAME_MAP } from '../game/minigames';
import { Post } from '../game/types';
import { Anchor, Popover, tapAnchor, ViewRef } from './Popover';
import { savedWidth } from './SavedPosts';
import { colors } from '../theme';
import { LikeLock } from './LikeLock';
import { EMPTY_GRAY, ScrollsLeft } from './ScrollsLeft';
import { Icon, ICON_COLOR, IconName, TypeIcon } from './Icons';
import { RichText } from './Chips';
import { PostWords } from './PostWords';
import { useGuideSpot } from '../state/guide';
import { tr } from '../i18n';

export interface Counts {
  /** posts you can still scroll past */
  scrolls?: number;
  /** likes left tonight: 5 per hand, going down with each one */
  likes: number;
  /** saves left tonight */
  saves: number;
  /** Rage bait: how many good posts you still can't like (0: it's just over), and whether it held the post before this one too */
  rage?: { n: number; was: boolean; /** a boss locks this one (Old News) */ old?: boolean };
  /** posts saved now */
  saved: number;
}

interface Props {
  post: Post;
  width: number;
  height: number;
  topOffset: number;
  bottomInset: number;
  /** can it be liked now (a double tap likes it) */
  counts: Counts;
  onLike: () => void;
  /** a double tap while Rage bait locks the like button */
  onLocked?: () => void;
  /** how far down what's under your hand is pushed by the enlarged bar */
  push?: Animated.AnimatedInterpolation<number>;
  /** the foresee column is there: the chips stay clear of it */
  foresee?: boolean;
  /** how many times you've scrolled it away and liked it this run */
  scrolls?: number;
  likes?: number;
  /** Playable ad: open its minigame */
  onPlay?: () => void;
}

interface RailProps {
  /** the post on screen */
  post: Post;
  width: number;
  bottomInset: number;
  counts: Counts;
  onLike: () => void;
  /** tries to like it while Rage bait locks the button: each one shakes the lock */
  tries: number;
  onLocked: () => void;
  onSave?: () => void;
  /** where the save button's icon is on the screen (kept here): saved posts fly into it and out of it */
  saveAt?: React.RefObject<{ x: number; y: number }>;
  /** and where the feed button's is */
  feedAt?: React.RefObject<{ x: number; y: number }>;
  /** Your saved posts, in a popover when the save button is held (none saved: undefined). `close` closes it */
  saved?: (close: () => void) => React.ReactNode;
  onOptions: () => void;
  /** Opens your feed (the button under Like) */
  onFeed?: () => void;
  /** What this post is and what its rarity, filter and hashtag do: a tooltip on the info button (under your feed's) */
  info?: () => React.ReactNode;
  /** The feed button: posts left this time through your feed */
  feedCount?: number;
}

/** The post's background picture (none: no picture, the plain gradient) */
export function postArt(post: Pick<Post, 'pic'>): number | undefined {
  return post.pic ? PICS[shownPic(post.pic)] : undefined;
}

const RAIL_W = 48;
/** the double-tap heart's size */
const HEART_POP = 120;

function RailButton(props: { icon: IconName; activeFill?: string; count?: number | string; countNode?: ReactNode; active?: boolean; disabled: boolean; /** looks off, though a tap does something */ dim?: boolean; onPress: (e: GestureResponderEvent) => void; onLongPress?: (e: GestureResponderEvent) => void; /** a tap does nothing now, but holding does: it doesn't look off */ lit?: boolean; /** none left: gray at once, whatever else it shows */ empty?: boolean; badge?: number; tag?: string; /** null: what it does vibrates by itself, a moment later */ haptic?: null; label: string; testID: string }) {
  const { icon, activeFill, count, countNode, active, disabled, onPress, onLongPress, lit, empty, badge, tag, label, testID } = props;
  const dim = !empty && (props.dim || (disabled && !active && !lit));
  return (
    <Pressable
      haptic={props.haptic}
      onPress={disabled ? undefined : onPress}
      onLongPress={onLongPress}
      delayLongPress={300}
      disabled={disabled && !onLongPress}
      style={styles.railBtn}
      accessibilityLabel={count === undefined ? label : tr`${label}, ${count} left`}
      testID={testID}
      // the icons stay their size; the finger gets at least 44 x 44 (with the slop)
      hitSlop={{ top: 8, bottom: 8, left: 14, right: 10 }}
    >
      <View pointerEvents="none" style={dim ? styles.railBtnDisabled : null} testID={`${testID}-icon`}>
        <Icon name={icon} size={30} color={empty ? EMPTY_GRAY : undefined} fill={active && !empty ? activeFill : undefined} outline={active && !empty && icon === 'heart' ? '#fff' : undefined} />
      </View>
      {props.dim ? countNode : (count !== undefined || countNode) && <Text style={[styles.railCount, dim && styles.railBtnDisabled, empty && { color: EMPTY_GRAY }]}>{countNode ?? count}</Text>}
      {!!badge && (
        <View style={styles.railBadge} pointerEvents="none" testID={`${testID}-badge`}>
          <Text style={styles.railBadgeText}>{badge}</Text>
        </View>
      )}
      {/* a word on the button */}
      {!!tag && !disabled && (
        <View style={styles.railTag} pointerEvents="none" testID={`${testID}-tag`}>
          <Text style={styles.railTagText}>{tag}</Text>
        </View>
      )}
    </Pressable>
  );
}

/** Under a locked like button: for how many good posts more */
function RageCount({ n }: { n: number }) {
  return (
    <View style={styles.rage} pointerEvents="none" testID="like-rage">
      <TypeIcon type="ads" bad="ragebait" size={13} strokeWidth={2.6} />
      <Text style={styles.rageText}>{n}</Text>
    </View>
  );
}

/** Full-screen post, Instagram Reels layout. */
function PostCardBase(p: Props) {
  const { post, width, height, topOffset, bottomInset, counts } = p;
  const interactive = isInteractive(post);
  const game = post.playable ? MINIGAME_MAP[post.playable.game] : null;
  // playable ads have their own body (no art, no effects box)
  const promo = !!game;
  // with a picture behind it, the category icon shrinks to a badge so it doesn't cover the art
  const art = promo ? undefined : postArt(post);
  // (a post with no picture yet: its category icon, smaller than it used to be so the hand strip below it stays clear)
  const iconSize = art !== undefined ? Math.min(width * 0.16, 64) : Math.min(width * 0.36, 140);
  const lastTap = useRef(0);
  const heart = useRef(new Animated.Value(0)).current;
  const [heartShown, setHeartShown] = useState(false);
  /** where the heart pops: the double tap's spot on the card (null: the middle, e.g. the rail's like button) */
  const [heartAt, setHeartAt] = useState<{ x: number; y: number; tilt: number } | null>(null);
  const cardRef = useRef<ViewRef>(null);

  // a hashtag that just went on this post (an object): it pops in
  const sealWas = useRef({ id: post.id, seal: post.seal });
  const sealAdded = sealWas.current.id === post.id && !sealWas.current.seal && !!post.seal;
  useEffect(() => {
    sealWas.current = { id: post.id, seal: post.seal };
  });
  const { canLike, locked } = likeState(post, counts);
  // liked (its button, or a double tap): the heart pops, where it was tapped
  const tapAt = useRef<{ x: number; y: number } | null>(null);
  const likedWas = useRef(post.liked);
  useEffect(() => {
    const was = likedWas.current;
    likedWas.current = post.liked;
    if (!post.liked || was) return;
    // a little random tilt, so each heart looks hand-placed
    setHeartAt(tapAt.current && { ...tapAt.current, tilt: Math.random() * 30 - 15 });
    setHeartShown(true);
    heart.setValue(0);
    Animated.sequence([
      Animated.spring(heart, { toValue: 1, useNativeDriver: true, friction: 4 }),
      Animated.timing(heart, { toValue: 0, duration: 250, delay: 250, useNativeDriver: true }),
    ]).start(() => setHeartShown(false));
  }, [post.liked, heart]);
  const like = (at: { x: number; y: number } | null = null) => {
    if (locked) p.onLocked?.();
    if (!canLike) return;
    tapAt.current = at;
    p.onLike();
  };
  useEffect(() => () => heart.stopAnimation(), [heart]);

  const onTap = (e: GestureResponderEvent) => {
    const now = Date.now();
    if (now - lastTap.current < 300) {
      lastTap.current = 0;
      // the tap in screen coordinates, made relative to the card (locationX/Y is relative to whichever child was hit)
      const { pageX, pageY } = e.nativeEvent;
      const card = cardRef.current;
      if (!card) return like();
      card.measureInWindow((cx: number, cy: number) => like({ x: pageX - cx, y: pageY - cy }));
    } else lastTap.current = now;
  };


  return (
    <Pressable haptic={null} ref={cardRef} onPress={onTap} style={{ width, height }} testID={`post-${post.index}`}>
      <FeedLook art={art} colors={post.colors} rarity={post.rarity} filter={post.filter} post={post.card ?? post.id} caption={post.caption} width={width} height={height} shadeTop={topOffset + 40} shadeBottom={200 + bottomInset} />

      {/* The post's icon is the background art; the effects sit in front of it */}
      {!promo && (
        <View style={[styles.bgArt, { top: topOffset, bottom: bottomInset + 90 }]} pointerEvents="none">
          {/* the post's big icon (none on a post with a picture: its art and colour say the category) */}
            {art === undefined && (
            <View style={[styles.bigIcon, { alignItems: 'center', justifyContent: 'center' }]} testID="post-big-icon">
              {/* Gold Hour: a halo bigger than the icon, centred on it */}
              {post.filter && FILTER_LOOK[post.filter].halo && <GoldHalo size={iconSize * 1.45} />}
              <TypeIcon type={post.type} bad={post.bad} size={iconSize} strokeWidth={1.6} color="rgba(255,255,255,0.9)" />
            </View>
            )}
        </View>
      )}

      {/* a bad post: what it does, under your hand */}
      {post.bad && (
        <Animated.View style={[styles.badLayer, { top: topOffset + 112, marginTop: p.push ?? 0 }]} pointerEvents="none">
          <BadBanner bad={post.bad} width={width} />
        </Animated.View>
      )}
      {/* Effects, in front of the art */}
      <View style={[styles.center, promo ? { paddingTop: topOffset + 30, paddingBottom: bottomInset + 120 } : { justifyContent: 'flex-start', paddingTop: topOffset + 14, paddingHorizontal: 12 }]} pointerEvents="box-none">

        {game && post.playable ? (
          <View style={styles.promoBox} testID="playable-ad">
            <View style={{ marginBottom: 4 }}>
              <Icon name={game.glyph} size={84} color="#fff" strokeWidth={1.8} />
            </View>
            <Text style={styles.promoName}>{game.name}</Text>
            <RichText text={game.rules(getBalance())} size={15} center />
            <View style={styles.stakes}>
              <View style={styles.stakeRow}>
                <Icon name="tap" size={18} />
                <Text style={styles.stakeLabel}>{tr('Play')}</Text>
                <RichText text={describePlayable(post.playable.play)} size={14} />
              </View>
              <View style={styles.stakeRow}>
                <Icon name="trophy" size={18} color={colors.gold} />
                <Text style={styles.stakeLabel}>{tr('Win')}</Text>
                <Text style={styles.stakeText}>{tr`Pick ${getBalance().playables.winPicks} of ${getBalance().playables.winOffers} free offers`}</Text>
              </View>
              <View style={styles.stakeRow}>
                <Icon name="skull" size={18} color={colors.danger} />
                <Text style={styles.stakeLabel}>{tr('Lose')}</Text>
                <RichText text={describePlayable(post.playable.lose)} size={14} />
              </View>
            </View>
            <Pressable onPress={p.onPlay} disabled={!!post.playable.result} style={[styles.getBtn, styles.playBtn, !!post.playable.result && styles.getBtnDone]} testID="play-ad">
              <Text style={styles.getText}>{post.playable.result === 'won' ? tr('✓ Won') : post.playable.result === 'lost' ? tr('Lost') : tr('PLAY')}</Text>
            </Pressable>
            <Text style={styles.promoNote}>{post.playable.result ? tr('One play per ad') : tr('No ad to watch: the game is the ad')}</Text>
          </View>
        ) : null}

      </View>

      {/* Bottom: avatar + channel, what it is, then a one-line description */}
      <View style={[styles.bottom, { paddingBottom: bottomInset + 16 }]} pointerEvents="box-none">
        <PostWords
          post={{ ...post, user: interactive ? post.user : post.playable ? tr('Sponsored · Game') : tr('Sponsored') }}
          plain={promo}
          dopamine={interactive ? post.viewReward : null}
          scrolls={p.scrolls}
          likes={p.likes}
          sealAdded={sealAdded}
          clear={p.foresee ? 60 : 0}
        />
      </View>

      {heartShown && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.heartPop,
            heartAt && { top: heartAt.y - HEART_POP / 2, left: heartAt.x - HEART_POP / 2, alignSelf: undefined },
            { opacity: heart, transform: [{ scale: heart.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1.2] }) }, { rotate: `${heartAt?.tilt ?? 0}deg` }] },
          ]}
          testID="heart-pop"
        >
          <Icon name="heart" size={HEART_POP} fill={ICON_COLOR.heart} outline="#fff" strokeWidth={1.2} />
        </Animated.View>
      )}

    </Pressable>
  );
}

/** Can this post be liked now: once, with likes left, and not while Rage bait or a boss locks it (`locked`: its lock shakes when you try) */
function likeState(post: Post, counts: Counts) {
  const likeable = isInteractive(post) && !post.liked && !post.skipped && counts.likes > 0;
  const locked = likeable && (!!counts.rage?.n || !!counts.rage?.old);
  return { locked, canLike: likeable && !locked };
}

/** The buttons on the right, for the post on screen: they stay put while the posts scroll under them */
export function PostRail(p: RailProps) {
  const { post, width, bottomInset, counts } = p;
  const interactive = isInteractive(post);
  const promo = !!post.playable;
  const { canLike, locked } = likeState(post, counts);
  // for how many good posts more Rage bait locks the button: the number goes with the lock
  const raging = counts.rage?.n;
  // the save button held: your saved posts, in a popover over it
  const saveRef = useRef<ViewRef>(null);
  const saveY = useRef<{ rail?: number; button?: number; feed?: number }>({});
  const saveMoved = (y: { rail?: number; button?: number; feed?: number }) => {
    const { rail, button, feed } = Object.assign(saveY.current, y);
    if (p.feedAt && rail !== undefined && feed !== undefined) p.feedAt.current = { x: width - 8 - RAIL_W / 2, y: rail + feed + 15 };
    // (15: half the icon)
    if (p.saveAt && rail !== undefined && button !== undefined) p.saveAt.current = { x: width - 8 - RAIL_W / 2, y: rail + button + 15 };
  };
  const feedRef = useRef<ViewRef>(null);
  useGuideSpot('save', saveRef);
  useGuideSpot('feed', feedRef);
  const [savesAt, setSavesAt] = useState<Anchor | null>(null);
  const closeSaves = () => setSavesAt(null);
  // the info button: this post's info, in a popover over it
  const infoRef = useRef<ViewRef>(null);
  const [infoAt, setInfoAt] = useState<Anchor | null>(null);
  // (both are about the post you had on screen)
  useEffect(() => {
    setSavesAt(null);
    setInfoAt(null);
  }, [post.id]);
  return (
    <>
      {/* Right column: the scrolls left, like (per-night), save, your feed, this post's info, then options. */}
      <View style={[styles.rail, { bottom: bottomInset + 14 }]} onLayout={(e) => saveMoved({ rail: e.nativeEvent.layout.y })}>
        {counts.scrolls !== undefined && <ScrollsLeft left={counts.scrolls} />}
        {/* (a bad post can't be liked: it's there, off; Rage bait's own has the lock and its number from the start) */}
        <View>
          <RailButton icon="heart" activeFill="#ff3b5c" count={counts.likes} countNode={raging ? <RageCount n={raging} /> : undefined} active={post.liked} disabled={!canLike && !locked} dim={!!raging || locked} empty={counts.likes <= 0} onPress={() => (locked ? p.onLocked() : canLike && p.onLike())} haptic={locked ? null : undefined} label={tr('Like')} testID="like-button" />
          {counts.rage && <LikeLock on={!!counts.rage.n || !!counts.rage.old} was={counts.rage.was} tries={p.tries} />}
        </View>
        {/* tap: save it for later; hold: your saved posts, to pick one to bring back */}
        {p.onSave && (
          <View ref={saveRef} collapsable={false} onLayout={(e) => saveMoved({ button: e.nativeEvent.layout.y })}>
            <RailButton icon="bookmark" activeFill={ICON_COLOR.bookmark} count={counts.saves} active={!!post.saved} disabled={!interactive || post.liked || !!post.skipped || (!post.saved && counts.saves <= 0)} onPress={p.onSave} onLongPress={p.saved ? () => tapAnchor(saveRef, setSavesAt) : undefined} lit={counts.saved > 0} empty={counts.saves <= 0 && !counts.saved} badge={counts.saved} label={tr('Save')} testID="save-button" />
          </View>
        )}
        {p.onFeed && <View ref={feedRef} collapsable={false} onLayout={(e) => saveMoved({ feed: e.nativeEvent.layout.y })}><RailButton icon={FEED_ICON} count={p.feedCount} disabled={false} onPress={p.onFeed} label={tr('Your feed')} testID="feed-button" /></View>}
        {!promo && p.info && (
          <View ref={infoRef} collapsable={false}>
            <RailButton icon="info" countNode="info" disabled={false} onPress={() => tapAnchor(infoRef, setInfoAt)} label={tr('About this post')} testID="info-button" />
          </View>
        )}
        <RailButton icon="more" countNode={tr('more')} disabled={false} onPress={p.onOptions} label={tr('Options')} testID="options-button" />
      </View>

      <Popover anchor={p.saved ? savesAt : null} onClose={closeSaves} prefer="above" width={savedWidth(Math.max(1, counts.saved))} testID="saved-popover">
        {p.saved?.(closeSaves)}
      </Popover>

      <Popover anchor={p.info ? infoAt : null} onClose={() => setInfoAt(null)} prefer="above" testID="info-popover">
        {infoAt && p.info?.()}
      </Popover>
    </>
  );
}

/** where the foresee column goes: beside the buttons, low on the post (`bottom`: from the safe area) */
export const FORESEE_AT = { right: RAIL_W + 18, bottom: 46 };

export const PostCard = memo(PostCardBase);

const shadow = { textShadowColor: 'rgba(0,0,0,0.6)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4 };

const styles = StyleSheet.create({
  railTag: { position: 'absolute', top: -8, right: -10, width: 24, height: 24, borderRadius: 12, backgroundColor: '#ff9ec4', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: '#1a1426' },
  railTagText: { fontSize: 14, lineHeight: 18 },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, gap: 10 },
  bgArt: { position: 'absolute', left: 0, right: 0, alignItems: 'center', justifyContent: 'center', opacity: 0.9 },
  bigIcon: { opacity: 0.85 },
  stakes: { alignSelf: 'stretch', gap: 8, marginTop: 6, backgroundColor: 'rgba(0,0,0,0.3)', borderRadius: 16, padding: 12 },
  stakeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stakeLabel: { color: '#fff', fontWeight: '800', fontSize: 14, width: 38 },
  stakeText: { color: '#fff', fontSize: 14, flexShrink: 1 },
  playBtn: { backgroundColor: colors.accent },
  promoBox: { alignItems: 'center', gap: 6, backgroundColor: 'rgba(0,0,0,0.35)', padding: 20, borderRadius: 26, maxWidth: 300 },
  promoName: { color: '#fff', fontSize: 26, fontWeight: '900', marginTop: 6 },
  getBtn: { marginTop: 8, backgroundColor: '#0a84ff', paddingHorizontal: 34, paddingVertical: 10, borderRadius: 20 },
  getBtnDone: { backgroundColor: 'rgba(255,255,255,0.25)' },
  getText: { color: '#fff', fontWeight: '900', fontSize: 16 },
  promoNote: { color: 'rgba(255,255,255,0.7)', fontSize: 12 },
  rail: { position: 'absolute', right: 8, gap: 12, alignItems: 'center', width: RAIL_W },
  railBtn: { alignItems: 'center' },
  railBtnDisabled: { opacity: 0.4 },
  railBadge: { position: 'absolute', top: -6, right: -4, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: '#ffd23f', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: '#1a1426' },
  railBadgeText: { color: '#1a1426', fontWeight: '900', fontSize: 11 },
  rage: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 2, backgroundColor: '#e0241b', borderRadius: 6, paddingHorizontal: 5, paddingVertical: 1 },
  rageText: { color: '#fff', fontWeight: '900', fontSize: 13, fontVariant: ['tabular-nums'] },
  railCount: { color: '#fff', fontSize: 13, fontWeight: '800', marginTop: 2, ...shadow },
  bottom: { position: 'absolute', left: 0, right: RAIL_W + 8, bottom: 0, paddingHorizontal: 14, gap: 8 },
  heartPop: { position: 'absolute', alignSelf: 'center', top: '35%' },
  badLayer: { position: 'absolute', left: 0, right: 0 },
});
