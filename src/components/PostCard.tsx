import { boxFill } from './boxFill';
import { Pic } from './Pic';
import { LinearGradient } from 'expo-linear-gradient';
import { getBalance } from '../game/balance';
import { Children, memo, ReactNode, useEffect, useRef, useState } from 'react';
import { Animated, GestureResponderEvent, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PICS } from './postArt.generated';
import { CharacterFace, hasFace } from './Character';
import { FEED_ICON } from './DeckCards';
import { lockPagerScroll } from './scrollLock';
import { TYPE_MAP } from '../game/content';
import { describePlayable, isInteractive } from '../game/engine';
import { StreakBadge } from './StreakFire';
import { BadBanner } from './BadBanner';
import { isWild } from '../game/deck';
import { shownPic } from '../game/postArt';
import { FILTER_LOOK, FilterChip, FilterLook, filterColors, GoldHalo } from './FilterLook';
import { FilterLayer, HashtagSticker, RarityFrame } from './PostLook';
import { ViralFoil } from './ViralFoil';
import { MINIGAME_MAP } from '../game/minigames';
import { Combo, Post } from '../game/types';
import { Anchor, Popover, tapAnchor, ViewRef } from './Popover';
import { savedWidth } from './SavedPosts';
import { colors, fmt } from '../theme';
import { LikeLock } from './LikeLock';
import { EMPTY_GRAY, ScrollsLeft } from './ScrollsLeft';
import { Brain, Icon, ICON_COLOR, IconName, TypeIcon } from './Icons';
import { ComboText, RichText, TagChip, TypeChip } from './Chips';
import { FONT, OutlinedText } from './AnimeText';

export interface Counts {
  /** posts you can still scroll past */
  scrolls?: number;
  /** likes left tonight: 5 per hand, going down with each one */
  likes: number;
  /** saves left tonight */
  saves: number;
  /** Rage bait: how many good posts you still can't like (0: it's just over), and whether it held the post before this one too */
  rage?: { n: number; was: boolean };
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
  /** Playable ad: open its minigame */
  onPlay?: () => void;
  /** Rendered right under the effects box (e.g. the active-combo pile) */
  footer?: React.ReactNode;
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
  /** The feed button: posts left this time through your feed, and all of them */
  feedCount?: { left: number; total: number };
}

/** The post's background picture (none: no picture, the plain gradient) */
export function postArt(post: Pick<Post, 'pic'>): number | undefined {
  return post.pic ? PICS[shownPic(post.pic)] : undefined;
}

const RAIL_W = 48;
/** The rarity frame's corner radius: about a phone screen's own corners */
const RARITY_R = 46;
/** the double-tap heart's size */
const HEART_POP = 120;

function RailButton(props: { icon: IconName; activeFill?: string; count?: number | string; countNode?: ReactNode; active?: boolean; disabled: boolean; /** looks off, though a tap does something */ dim?: boolean; onPress: (e: GestureResponderEvent) => void; onLongPress?: (e: GestureResponderEvent) => void; /** a tap does nothing now, but holding does: it doesn't look off */ lit?: boolean; /** none left: gray at once, whatever else it shows */ empty?: boolean; badge?: number; tag?: string; label: string; testID: string }) {
  const { icon, activeFill, count, countNode, active, disabled, onPress, onLongPress, lit, empty, badge, tag, label, testID } = props;
  const dim = !empty && (props.dim || (disabled && !active && !lit));
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      onLongPress={onLongPress}
      delayLongPress={300}
      disabled={disabled && !onLongPress}
      style={styles.railBtn}
      accessibilityLabel={count === undefined ? label : `${label}, ${count} left`}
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

/** The Seen / Like boxes with their maths and extras: hidden for now (small chips instead, StatChip) */
const SHOW_BENTO = false;

/** Small: the dopamine icon and how much the post gives, nothing else */
function StatChip({ value, testID }: { value: number; testID: string }) {
  return (
    <View style={[styles.chip, { backgroundColor: boxFill('#ff9ec4') }]} testID={testID}>
      <Brain size={16} />
      <OutlinedText style={[styles.chipNum, { color: value >= 0 ? colors.dopamine : colors.danger }]} stroke={2}>{value}</OutlinedText>
    </View>
  );
}

/**
 * One box of the effects bento (Seen / Like): tinted in its action's colour, on one line the icon and name,
 * a linked effect it starts (its combo, the share's next post), and the 🧠 on the right. A combo that
 * landed: a bolt after the name. Under the line: its own extras.
 */
function StatBox({
  icon, label, value, done, tint, hits = [], link, children, testID, tilt = 0,
}: {
  icon: IconName; label: string; value: number; done: boolean; tint: string; hits?: Combo[]; link?: React.ReactNode;
  /** a sticker's slight tilt (deg) */
  tilt?: number;
  children?: React.ReactNode; testID?: string;
}) {
  return (
    <View style={[styles.statBox, { backgroundColor: boxFill(tint), borderColor: done ? '#ffffff' : 'rgba(255,255,255,0.78)', transform: [{ rotate: `${tilt}deg` }] }]} testID={testID}>
      <View style={styles.statLine} pointerEvents="none">
        <Icon name={icon} size={16} color={tint} fill={done ? tint : undefined} strokeWidth={2.4} shadow={false} />
        <Text style={[styles.statLabel, { color: tint }]} numberOfLines={1}>{label}</Text>
        {hits.length > 0 && (
          <View style={styles.statHit} testID={`${testID}-hit`}>
            {hits.length > 1 && <Text style={styles.hitCount}>{hits.length}</Text>}
            <Icon name="bolt" size={14} color={colors.dopamine} fill={colors.dopamine} />
          </View>
        )}
        <View style={{ flex: 1 }} />
        <OutlinedText style={[styles.statNum, { color: value >= 0 ? colors.dopamine : colors.danger }]} stroke={2}>{fmt(value)}</OutlinedText>
        <Brain size={17} />
      </View>
      {/* the linked effect it starts, in full, on its own line */}
      {!!link && <View style={styles.statLinkLine} pointerEvents="none">{link}</View>}
      {/* its extras (only when there are some: an empty one would add a gap at the bottom) */}
      {Children.toArray(children).length > 0 && <View pointerEvents="box-none">{children}</View>}
    </View>
  );
}

/** Full-screen post, Instagram Reels layout. */
function PostCardBase(p: Props) {
  const { post, width, height, topOffset, bottomInset, counts } = p;
  const def = TYPE_MAP[post.type];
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
  // the category chip's height (the hashtag next to it matches it)
  const [chipH, setChipH] = useState<number | null>(null);
  const [footerH, setFooterH] = useState(0);
  const [boxContentH, setBoxContentH] = useState(0);
  const boxMax = Math.max(140, height - (topOffset + 14) - footerH - 16);
  const [boxViewH, setBoxViewH] = useState(0);
  // Scroll only when the content is taller than the visible scroll area.
  const boxOverflows = boxViewH > 0 && boxContentH > boxViewH + 1;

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


  // Linked lines sit right under the row they belong to (Seen / Like). What its filter, hashtag and rarity do: the info button.
  type Extra = { icon: IconName; color?: string; fill?: string; node: React.ReactNode };
  const line = (text: string, color?: string) => <RichText size={14} color={color} text={text} iconTypes />;
  const seenExtras: Extra[] = [];
  const likeExtras: Extra[] = [];
  // (linked effects, a combo the post starts, sit on their box's line)
  // (streaks: shown as badges beside the post's big icon, see StreakFire)
  // categories that change sleepiness a lot say exactly how much (an effect of seeing it)
  // only when it actually moves the bar by 1 or more (posts never lower it below +0)
  const gain = post.sleepGain ?? def.sleep;
  if (!promo && Math.abs(def.sleep) >= getBalance().sleep.showEffectAt && Math.abs(gain) >= 1) {
    seenExtras.push({ icon: 'zzz', node: line(`Sleepiness ${gain > 0 ? '+' : '−'}${Math.abs(gain)}%`) });
  }
  // a plain function, not a component: a component made inside render is a new type on every render,
  // so React would remount its chips each tick and close any open tooltip
  const extras = (list: Extra[], sub?: boolean) =>
    list.length ? (
      <View style={sub ? styles.subExtras : styles.extras}>
        {list.map((x, i) => (
          <View key={i} style={styles.extraRow}>
            <View style={sub ? styles.subIcon : styles.extraIcon}>
              <Icon name={x.icon} size={sub ? 15 : 17} color={x.color} fill={x.fill} />
            </View>
            <View style={{ flex: 1 }}>{x.node}</View>
          </View>
        ))}
      </View>
    ) : null;

  return (
    <Pressable ref={cardRef} onPress={onTap} style={{ width, height }} testID={`post-${post.index}`}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <View style={StyleSheet.absoluteFill}>
          <LinearGradient colors={filterColors(post.filter, post.colors)} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          {/* anime art in the category's colours, tinted a little more so the category still reads at a glance */}
          {art !== undefined && (
            <>
              <Pic source={art} style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]} testID="post-art" />
              <LinearGradient colors={[`${post.colors[0]}26`, `${post.colors[1]}40`]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
            </>
          )}
          {/* Viral: a holo foil in the picture (Skia); Trending: a lighter, icy one */}
          {(post.rarity === 'viral' || post.rarity === 'trending') && <ViralFoil art={art} width={width} height={height} light={post.rarity === 'trending'} />}
          {/* its filter: on a picture it changes the picture itself (a grey manga panel, golden light, sparkles);
              on a plain post, its motif over the colours. Its name is the chip next to the category. */}
          {art !== undefined ? <FilterLayer filter={post.filter} art={art} width={width} height={height} badge={false} /> : <FilterLook filter={post.filter} width={width} height={height} />}
          <LinearGradient colors={['rgba(0,0,0,0.55)', 'rgba(0,0,0,0)']} style={[styles.shade, { top: 0, height: topOffset + 40 }]} />
          <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.65)']} style={[styles.shade, { bottom: 0, height: 200 + bottomInset }]} />
        </View>
        {/* its rarity (Hyped / Trending / Viral): a gacha card frame right at the screen's edge */}
        <RarityFrame rarity={post.rarity} width={width} height={height} inset={0} radius={RARITY_R} badge={false} />
      </View>

      {/* The post's icon is the background art; the effects sit in front of it */}
      {!promo && (
        <View style={[styles.bgArt, { top: topOffset, bottom: bottomInset + 90 }]} pointerEvents="none">
          {/* the post's big icon (none on a post with a picture: its art and colour say the category), with the
              Seen streak on its left and the Like streak on its right (on fire from 2 in a row) */}
          <View style={styles.iconRow}>
            <View style={styles.streakSlot}>
              {getBalance().streak.on && <StreakBadge kind="seen" count={post.streak ?? 0} lit maxHeat={getBalance().streak.seen.maxMult} testID="streak-seen" />}
            </View>
            {art === undefined && (
            <View style={[styles.bigIcon, { alignItems: 'center', justifyContent: 'center' }]} testID="post-big-icon">
              {/* Gold Hour: a halo bigger than the icon, centred on it */}
              {post.filter && FILTER_LOOK[post.filter].halo && <GoldHalo size={iconSize * 1.45} />}
              <TypeIcon type={post.type} bad={post.bad} size={iconSize} strokeWidth={1.6} color="rgba(255,255,255,0.9)" />
            </View>
            )}
            <View style={styles.streakSlot}>
              {/* the like streak liking it makes: dim until you like it */}
              {getBalance().streak.on && <StreakBadge kind="like" count={post.likeStreak ?? 0} lit={post.liked} maxHeat={getBalance().streak.like.maxMult} testID="streak-like" />}
            </View>
          </View>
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
            <RichText text={game.rules(getBalance())} size={15} iconTypes center />
            <View style={styles.stakes}>
              <View style={styles.stakeRow}>
                <Icon name="tap" size={18} />
                <Text style={styles.stakeLabel}>Play</Text>
                <RichText text={describePlayable(post.playable.play)} size={14} iconTypes />
              </View>
              <View style={styles.stakeRow}>
                <Icon name="trophy" size={18} color={colors.gold} />
                <Text style={styles.stakeLabel}>Win</Text>
                <Text style={styles.stakeText}>Pick {getBalance().playables.winPicks} of {getBalance().playables.winOffers} free offers</Text>
              </View>
              <View style={styles.stakeRow}>
                <Icon name="skull" size={18} color={colors.danger} />
                <Text style={styles.stakeLabel}>Lose</Text>
                <RichText text={describePlayable(post.playable.lose)} size={14} iconTypes />
              </View>
            </View>
            <Pressable onPress={p.onPlay} disabled={!!post.playable.result} style={[styles.getBtn, styles.playBtn, !!post.playable.result && styles.getBtnDone]} testID="play-ad">
              <Text style={styles.getText}>{post.playable.result === 'won' ? '✓ Won' : post.playable.result === 'lost' ? 'Lost' : 'PLAY'}</Text>
            </Pressable>
            <Text style={styles.promoNote}>{post.playable.result ? 'One play per ad' : 'No ad to watch: the game is the ad'}</Text>
          </View>
        ) : null}

        {!promo && (
          // The box never grows past the right-column buttons: past that its content scrolls
          // (a drag that starts on it then scrolls it instead of swiping to the next post).
          <View style={[styles.effects, styles.effectsBare, { width: width - 24, maxHeight: boxMax }]}>
          <ScrollView
            // flexShrink lets the ScrollView be squeezed by the box's maxHeight (otherwise it
            // grows to its content, gets clipped, and has nothing to scroll)
            style={{ flexGrow: 0, flexShrink: 1 }}
            onLayout={(e) => setBoxViewH(e.nativeEvent.layout.height)}
            nestedScrollEnabled
            scrollEnabled={boxOverflows}
            showsVerticalScrollIndicator={boxOverflows}
            onContentSizeChange={(_, h) => setBoxContentH(h)}
            onTouchStart={() => boxOverflows && lockPagerScroll(true)}
            onTouchEnd={() => lockPagerScroll(false)}
            onTouchCancel={() => lockPagerScroll(false)}
            onScrollEndDrag={() => lockPagerScroll(false)}
          >
          {/* what the post itself gives (Balatro-style: combos aren't added in; the number that pops up is what you got) */}
          <View style={styles.effectsInner} testID="effects">
            {(() => {
              const hits = post.hitCombos ?? [];
              const likeHits = hits.filter((c) => !c.add);
              // what the post itself gives (the maths behind what you actually get isn't shown)
              const seenVal = post.ownView ?? post.viewReward;
              const likeVal = post.ownLike ?? post.likeReward;
              const comboLink = (c: Combo | null | undefined) => (c ? <ComboText combo={c} size={13} iconTypes /> : undefined);
                // for now: no boxes (small Seen / Like chips at the bottom left instead). As tall as your hand: what's under it stays clear of it
                if (!SHOW_BENTO) return <View style={[styles.bento, { minHeight: 92 }]} />;
                return (
                  <View style={styles.bento}>
                    {/* Seen and Like side by side, 50/50 (Seen alone takes the whole line); each one's extras hang under it */}
                    <View style={styles.statRow}>
                      <View style={styles.statHalf}>
                        <StatBox icon="eye" label="Seen" tint={ICON_COLOR.eye ?? '#6aa8ff'} value={seenVal} done={post.seen} hits={hits} link={comboLink(post.seenCombo)} testID="box-seen">
                          {extras(seenExtras, true)}
                        </StatBox>
                      </View>
                      {interactive && (
                        <View style={styles.statHalf}>
                          <StatBox icon="heart" label="Like" tint={ICON_COLOR.heart ?? '#ff3b5c'} value={likeVal} done={post.liked} hits={likeHits} link={comboLink(post.combo)} testID="box-like">
                            {extras(likeExtras, true)}
                          </StatBox>
                        </View>
                      )}
                    </View>
                  </View>
                );
            })()}
          </View>
          </ScrollView>
          </View>
        )}
        {/* active linked effects (combo pile) right under the box */}
        {!promo && p.footer ? <View style={{ alignSelf: 'flex-start' }} onLayout={(e) => setFooterH(e.nativeEvent.layout.height)}>{p.footer}</View> : null}
      </View>

      {/* Bottom: avatar + channel, then a one-line description */}
      <View style={[styles.bottom, { paddingBottom: bottomInset + 16 }]} pointerEvents="box-none">
        <View style={styles.channelRow}>
          {/* her post: her face (a post with no girl's picture keeps its channel's emoji) */}
          <View style={styles.avatar} testID={post.girl ? `post-avatar-${post.girl}` : undefined}>
            {post.girl && hasFace(post.girl) ? <CharacterFace id={post.girl} size={31} /> : <Text style={styles.avatarText}>{post.avatar}</Text>}
          </View>
          <Text style={styles.handle} numberOfLines={1}>
            {interactive ? post.user : post.playable ? 'Sponsored · Game' : 'Sponsored'}
          </Text>
        </View>
        {/* Category first, tags right next to it; wraps to a new line only if needed */}
        {!promo && (
          <View style={[styles.categoryRow, p.foresee && { marginRight: 60 }]} testID="post-type">
            {/* (a Black & White post is wild, any category: its chip, empty) */}
            <View onLayout={(e) => setChipH(Math.round(e.nativeEvent.layout.height))}>
              <TypeChip type={post.type} bad={post.bad} large center iconOnly={false} empty={isWild(post.filter)} />
            </View>
            {/* its hashtag (seal): right after the category, straight, as tall as the category chip */}
            {post.seal && <HashtagSticker seal={post.seal} height={chipH ?? 28} pop={sealAdded} />}
            {post.tags.filter((t) => t !== post.seal).map((t) => (
              <TagChip key={t} tag={t} small center />
            ))}
          </View>
        )}
        {/* a small chip: the dopamine icon and the dopamine the post gives in a hand (its category's levels and glow-ups in it; what its layers and your friends add plays as it scores), under the category (a like only cashes the pot out: no chip) */}
        {/* (a post that gives no dopamine, a bad one: no chip) */}
        {/* its filter's name next to it */}
        {!promo && ((!SHOW_BENTO && post.viewReward !== 0) || post.filter) && (
          <View style={styles.chipRow} testID="post-stats">
            {!SHOW_BENTO && post.viewReward !== 0 && <StatChip value={post.viewReward} testID="chip-seen" />}
            {post.filter && <FilterChip filter={post.filter} />}
          </View>
        )}
        <Text style={styles.caption} numberOfLines={1}>
          {post.caption}
        </Text>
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

/** Can this post be liked now: once, with likes left, and not while Rage bait locks it (`locked`: its lock shakes when you try) */
function likeState(post: Post, counts: Counts) {
  const likeable = isInteractive(post) && !post.liked && !post.skipped && counts.likes > 0;
  const locked = likeable && !!counts.rage?.n;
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
          <RailButton icon="heart" activeFill="#ff3b5c" count={counts.likes} countNode={raging ? <RageCount n={raging} /> : undefined} active={post.liked} disabled={!canLike && !locked} dim={!!raging} empty={counts.likes <= 0} onPress={() => (locked ? p.onLocked() : canLike && p.onLike())} label="Like" testID="like-button" />
          {counts.rage && <LikeLock on={!!counts.rage.n} was={counts.rage.was} tries={p.tries} />}
        </View>
        {/* tap: save it for later; hold: your saved posts, to pick one to bring back */}
        {p.onSave && (
          <View ref={saveRef} collapsable={false} onLayout={(e) => saveMoved({ button: e.nativeEvent.layout.y })}>
            <RailButton icon="bookmark" activeFill={ICON_COLOR.bookmark} count={counts.saves} active={!!post.saved} disabled={!interactive || post.liked || !!post.skipped || (!post.saved && counts.saves <= 0)} onPress={p.onSave} onLongPress={p.saved ? () => tapAnchor(saveRef, setSavesAt) : undefined} lit={counts.saved > 0} empty={counts.saves <= 0 && !counts.saved} badge={counts.saved} label="Save" testID="save-button" />
          </View>
        )}
        {p.onFeed && <View onLayout={(e) => saveMoved({ feed: e.nativeEvent.layout.y })}><RailButton icon={FEED_ICON} count={p.feedCount ? `${p.feedCount.left} of ${p.feedCount.total}` : undefined} countNode={p.feedCount ? (
          // posts left, a thin slash, the total a bit smaller
          <>
            {p.feedCount.left}
            <Text style={styles.feedSlash}>/</Text>
            <Text style={styles.feedTotal}>{p.feedCount.total}</Text>
          </>
        ) : undefined} disabled={false} onPress={p.onFeed} label="Your feed" testID="feed-button" /></View>}
        {!promo && p.info && (
          <View ref={infoRef} collapsable={false}>
            <RailButton icon="info" countNode="info" disabled={false} onPress={() => tapAnchor(infoRef, setInfoAt)} label="About this post" testID="info-button" />
          </View>
        )}
        <RailButton icon="more" disabled={false} onPress={p.onOptions} label="Options" testID="options-button" />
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
  shade: { position: 'absolute', left: 0, right: 0 },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, gap: 10 },
  extras: { gap: 4, marginTop: 2, paddingTop: 7, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.18)' },
  subExtras: { gap: 2, marginTop: -2, marginBottom: 2, paddingLeft: 0 },
  extraRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, minHeight: 22 },
  bgArt: { position: 'absolute', left: 0, right: 0, alignItems: 'center', justifyContent: 'center', opacity: 0.9 },
  bigIcon: { opacity: 0.85 },
  iconRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  streakSlot: { width: 76, alignItems: 'center' },
  effectsInner: { gap: 6 },
  // the bento: no grey box around it (its boxes are enough)
  effectsBare: { backgroundColor: 'transparent', borderWidth: 0, paddingHorizontal: 0, paddingVertical: 0, shadowOpacity: 0 },
  statLinkLine: { paddingLeft: 2 },
  bento: { gap: 6 },
  statRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  chipRow: { flexDirection: 'row', gap: 6 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 11, borderWidth: 2, borderColor: '#fff', paddingHorizontal: 8, paddingVertical: 2 },
  chipNum: { fontSize: 14, fontVariant: ['tabular-nums'] },
  statHalf: { flex: 1, minWidth: 0 },
  // a sticker: thick white border, round corners, a hard drop shadow
  statBox: { borderRadius: 14, borderWidth: 2.5, paddingHorizontal: 9, paddingVertical: 3, gap: 4, justifyContent: 'center' },
  statLine: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  statLabel: { fontSize: 13.5, fontFamily: FONT.heavy, flexShrink: 1 },
  statHit: { flexDirection: 'row', alignItems: 'center', gap: 1 },
  statNum: { fontSize: 17, fontVariant: ['tabular-nums'] },
  effects: { alignSelf: 'center', backgroundColor: 'rgba(14,12,24,0.42)', borderRadius: 22, paddingHorizontal: 16, paddingVertical: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 18, shadowOffset: { width: 0, height: 6 } },
  valueRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  effectIcon: { width: 24, alignItems: 'center' },
  subIcon: { width: 24, height: 22, alignItems: 'flex-end', justifyContent: 'center', paddingRight: 1 },
  extraIcon: { width: 24, height: 22, alignItems: 'center', justifyContent: 'center' },
  effectLabel: { color: '#fff', fontSize: 17, fontWeight: '800', textShadowColor: 'rgba(0,0,0,0.75)', textShadowRadius: 5, textShadowOffset: { width: 0, height: 1 } },
  leaderBox: { flex: 1, height: 20, overflow: 'hidden', justifyContent: 'center' },
  leader: { color: 'rgba(255,255,255,0.35)', fontSize: 13, letterSpacing: 2, width: 1000 },
  baseValue: { color: 'rgba(255,255,255,0.6)', fontWeight: '700', fontSize: 14, fontVariant: ['tabular-nums'], textShadowColor: 'rgba(0,0,0,0.75)', textShadowRadius: 5, textShadowOffset: { width: 0, height: 1 } },
  categoryRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  hitMark: { flexDirection: 'row', alignItems: 'center', gap: 2, marginLeft: 4 },
  hitDot: { color: 'rgba(255,255,255,0.35)', fontSize: 13, marginRight: 2 },
  // starts where the linked-effect icons start (so ⚡ and 🔗 line up)
  hitCount: { color: colors.dopamine, fontWeight: '900', fontSize: 14 },
  valueBox: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  effectValue: { fontWeight: '900', fontSize: 17, fontVariant: ['tabular-nums'], textShadowColor: 'rgba(0,0,0,0.7)', textShadowRadius: 4, textShadowOffset: { width: 0, height: 1 } },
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
  feedSlash: { fontWeight: '300', fontSize: 12 },
  feedTotal: { fontSize: 10 },
  railBadge: { position: 'absolute', top: -6, right: -4, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: '#ffd23f', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: '#1a1426' },
  railBadgeText: { color: '#1a1426', fontWeight: '900', fontSize: 11 },
  rage: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 2, backgroundColor: '#e0241b', borderRadius: 6, paddingHorizontal: 5, paddingVertical: 1 },
  rageText: { color: '#fff', fontWeight: '900', fontSize: 13, fontVariant: ['tabular-nums'] },
  railCount: { color: '#fff', fontSize: 13, fontWeight: '800', marginTop: 2, ...shadow },
  bottom: { position: 'absolute', left: 0, right: RAIL_W + 8, bottom: 0, paddingHorizontal: 14, gap: 8 },
  channelRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 34, height: 34, borderRadius: 17, overflow: 'hidden', backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.7)' },
  avatarText: { fontSize: 18 },
  handle: { color: '#fff', fontWeight: '800', fontSize: 15, flexShrink: 1, ...shadow },
  caption: { color: '#fff', fontSize: 14, ...shadow },
  heartPop: { position: 'absolute', alignSelf: 'center', top: '35%' },
  badLayer: { position: 'absolute', left: 0, right: 0 },
});
