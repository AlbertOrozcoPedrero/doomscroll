import { boxFill } from './boxFill';
import { LinearGradient } from 'expo-linear-gradient';
import { getBalance } from '../game/balance';
import { memo, ReactNode, useEffect, useRef, useState } from 'react';
import { Animated, GestureResponderEvent, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { POST_ART } from './postArt.generated';
import { artPick } from '../game/postArt';
import { lockPagerScroll } from './scrollLock';
import { TYPE_MAP } from '../game/content';
import { describePlayable, isInteractive } from '../game/engine';
import { FRIENDS } from '../game/friends';
import { TipChip } from './TipChip';
import { StreakBadge } from './StreakFire';
import { UpcomingStrip } from './UpcomingStrip';
import { FriendRow } from './Friends';
import { FILTERS, SEALS } from '../game/deck';
import { CrossoverStar, FILTER_LOOK, FilterChip, FilterLook, filterColors, GoldHalo } from './FilterLook';
import { MINIGAME_MAP } from '../game/minigames';
import { Combo, Post, Step } from '../game/types';
import { breakdownLines, lineText } from '../game/breakdown';
import { usePrefs } from '../state/prefs';
import { Anchor, anchorFor, Popover, ViewRef } from './Popover';
import { colors, fmt } from '../theme';
import { Brain, Icon, ICON_COLOR, IconName, TypeIcon } from './Icons';
import { ViewsMeter } from './Views';
import { ComboText, RichText, TagChip, TypeChip } from './Chips';
import { FONT, Halftone, OutlinedText } from './AnimeText';

export interface Counts {
  likes: number;
}

interface Props {
  post: Post;
  width: number;
  height: number;
  topOffset: number;
  bottomInset: number;
  counts: Counts;
  onLike: () => void;
  /** Bento layout: the 'what's active' tile at the top of the bento (only on the post on screen) */
  activeTile?: React.ReactNode;
  /** The next posts (only on the post on screen): shown under the big icon */
  upcoming?: Post[];
  /** Playable ad: open its minigame */
  onPlay?: () => void;
  itemsCount: number;
  /** Rendered right under the effects box (e.g. the active-combo pile) */
  footer?: React.ReactNode;
  /** Seen hands: the chain's photo strip, centred at 60% of the post's height (the post on screen only) */
  handSlot?: (slotWidth: number) => React.ReactNode;
  onOptions: () => void;
}

/** The post's background picture: its slot in tonight's pile for its category (none: no slot, or no pictures yet) */
export function postArt(post: Pick<Post, 'art' | 'type'>): number | undefined {
  const list = POST_ART[post.type];
  if (!post.art || !list?.length) return undefined;
  return list[artPick(post.art, post.type, list.length)];
}

const RARITY_COLOR = { common: 'transparent', rare: colors.gold, trending: '#4fd1ff', viral: '#ff4dd2' } as const;
const RAIL_W = 48;
/** Rare/viral card: inset from the screen edge and corner radius (close to the iPhone's own corners) */
const CARD_INSET = 5;
const CARD_R = 40;
/** How far the rare/viral glow fades in from the edge */
const GLOW = 18; // how far the rare/viral edge colour fades inwards
/** the double-tap heart's size */
const HEART_POP = 120;

function RailButton(props: { icon: IconName; activeFill?: string; count?: number; active?: boolean; disabled: boolean; onPress: () => void; onLongPress?: () => void; badge?: number; tag?: string; label: string; testID: string }) {
  const { icon, activeFill, count, active, disabled, onPress, onLongPress, badge, tag, label, testID } = props;
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      onLongPress={onLongPress}
      delayLongPress={300}
      disabled={disabled && !onLongPress}
      style={styles.railBtn}
      accessibilityLabel={`${label}, ${count} left`}
      testID={testID}
      hitSlop={6}
    >
      <View style={disabled && !active ? styles.railBtnDisabled : null}>
        <Icon name={icon} size={30} fill={active ? activeFill : undefined} />
      </View>
      {count !== undefined && <Text style={[styles.railCount, disabled && !active && styles.railBtnDisabled]}>{count}</Text>}
      {!!badge && (
        <View style={styles.railBadge} pointerEvents="none">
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

const LEADER = '·'.repeat(80);

function Breakdown({ steps, hits }: { steps: Step[]; hits: Combo[] }) {
  const lines = breakdownLines(steps, hits);
  return (
    <View style={styles.breakdown}>
      {lines.map((l, i) => (
        // one flowing line: "👩 The Hype Friend: +3 🧠" · "⚡ If the next post is [Pets]: Mult ×2 (+2)"
        <View key={i} style={styles.bRow}>
          <SourceLine line={l} />
        </View>
      ))}
    </View>
  );
}

/** A friend this breakdown line comes from, as a tappable chip (the friend's card in the tooltip) */
function sourceChip(source: string): ReactNode | null {
  const base = source.replace(/ Lvl \d+$/, '');
  const f = FRIENDS.find((x) => `${x.avatar} ${x.title}` === base);
  // the tooltip is the friend item itself (avatar, rarity, categories, effect), as everywhere else
  if (f) return <TipChip icon={<Text style={{ fontSize: 13 }}>{f.avatar}</Text>} label={f.title} card={<FriendRow id={f.id} style={{ paddingVertical: 0, paddingHorizontal: 0, backgroundColor: 'transparent' }} />} />;
  return null;
}

/** One breakdown line; a friend is a chip you can tap */
function SourceLine({ line }: { line: ReturnType<typeof breakdownLines>[number] }) {
  const chip = sourceChip(line.source);
  if (!chip) return <RichText size={13} color="rgba(255,255,255,0.92)" text={lineText(line)} iconTypes />;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4 }}>
      {chip}
      <RichText size={13} color="rgba(255,255,255,0.92)" text={lineText({ ...line, source: '' }).replace(/^: /, '')} iconTypes />
    </View>
  );
}

/** "❤️ Like ·········· 5 → +14 🧠"  (base value dimmed, then what it actually gives) */

/** "❤️ Like ·········· 5 → +14 🧠"  (base value dimmed, then what it actually gives) */
function ValueRow({ icon, fill, label, value, base, steps, expanded, hits = [], showHitMark = false, markTestID = 'combo-hit' }: { hits?: Combo[]; showHitMark?: boolean; markTestID?: string; icon: IconName; fill?: string; label: string; value: number; base: number; steps: Step[]; expanded: boolean }) {
  return (
    <View>
      <View style={styles.valueRow}>
        <View style={styles.effectIcon}>
          <Icon name={icon} size={20} fill={fill} />
        </View>
        <Text style={styles.effectLabel}>{label}</Text>
        {/* combos that landed on this post: one bolt, or "N ⚡" — at least one dot after the label */}
        {showHitMark && hits.length > 0 && (
          <View style={styles.hitMark} testID={markTestID}>
            <Text style={styles.hitDot}>·</Text>
            {hits.length > 1 && <Text style={styles.hitCount}>{hits.length}</Text>}
            <Icon name="bolt" size={16} color={colors.dopamine} fill={colors.dopamine} />
          </View>
        )}
        {/* dotted leader: a long line of dots clipped by its box (same on iOS and web) */}
        <View style={styles.leaderBox}>
          <Text style={styles.leader}>{LEADER}</Text>
        </View>
        <View style={styles.valueBox}>
          {base !== value && (
            <>
              <Text style={styles.baseValue}>{fmt(base)}</Text>
              {/* drawn arrow: sits exactly on the row's centre line */}
              <Icon name="arrow" size={14} color="rgba(255,255,255,0.65)" strokeWidth={2.4} />
            </>
          )}
          <Text style={[styles.effectValue, { color: value >= 0 ? colors.dopamine : colors.danger }]}>{fmt(value)}</Text>
          <Brain size={20} />
        </View>
      </View>
      {expanded && <Breakdown steps={steps} hits={hits} />}
    </View>
  );
}



/**
 * One box of the effects bento (Seen / Like), stacked one under the other: tinted in its action's
 * colour, on one line the icon and name, a linked effect it starts (its combo, the share's next post), and
 * the 🧠 on the right. A combo that landed: a bolt after the name. Under the line: its own extras, and (with
 * the maths shown) a tap opens its own breakdown.
 */
function StatBox({
  icon, label, value, base, done, tint, hits = [], link, steps, children, testID, tilt = 0,
}: {
  icon: IconName; label: string; value: number; base?: number; done: boolean; tint: string; hits?: Combo[]; link?: React.ReactNode;
  /** a sticker's slight tilt (deg) */
  tilt?: number;
  /** the maths shown: tapping the box opens its breakdown in a popover */
  steps?: Step[]; children?: React.ReactNode; testID?: string;
}) {
  const size = useRef({ w: 0, h: 0 });
  const ref = useRef<ViewRef>(null);
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const canOpen = !!steps?.length;
  return (
    <Pressable
      disabled={!canOpen}
      ref={ref}
      onPress={(e) => (anchor ? setAnchor(null) : anchorFor(e, ref, size.current, setAnchor))}
      onLayout={(e) => (size.current = { w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      style={[styles.statBox, { backgroundColor: boxFill(tint), borderColor: done ? '#ffffff' : 'rgba(255,255,255,0.78)', transform: [{ rotate: `${anchor ? 0 : tilt}deg` }] }, anchor && styles.statBoxOpen]} testID={testID}>
      {/* (the line takes no touches: a tap lands on the box itself, so the popover knows where the box is) */}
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
        {base !== undefined && base !== value && (
          <>
            <Text style={styles.baseValue}>{fmt(base)}</Text>
            <Icon name="arrow" size={13} color="rgba(255,255,255,0.65)" strokeWidth={2.4} />
          </>
        )}
        <OutlinedText style={[styles.statNum, { color: value >= 0 ? colors.dopamine : colors.danger }]} stroke={2}>{fmt(value)}</OutlinedText>
        <Brain size={17} />
        {/* it opens (the maths): an arrow like the tonight tile's, up while open */}
        {canOpen && (
          <View style={{ marginLeft: 2, transform: [{ rotate: anchor ? '-90deg' : '90deg' }] }} testID={`${testID}-arrow`}>
            <Icon name="arrow" size={13} color={tint} shadow={false} />
          </View>
        )}
      </View>
      {/* the linked effect it starts, in full, on its own line */}
      {!!link && <View style={styles.statLinkLine} pointerEvents="none">{link}</View>}
      <View pointerEvents="box-none">{children}</View>
      {canOpen && (
        // hangs off the box, in the box's own colours
        <Popover anchor={anchor} onClose={() => setAnchor(null)} color={boxFill(tint, 'fa')} border="#ffffff" attached framed testID={`${testID}-maths`}>
          <Breakdown steps={steps!} hits={hits} />
        </Popover>
      )}
    </Pressable>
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

  // keep the effects box (and the combo pile under it) above the right-column buttons
  const [railTop, setRailTop] = useState(height);
  const [footerH, setFooterH] = useState(0);
  const [boxContentH, setBoxContentH] = useState(0);
  const boxMax = Math.max(140, railTop - (topOffset + 14) - footerH - 16);
  const [boxViewH, setBoxViewH] = useState(0);
  // Scroll only when the content is taller than the visible scroll area.
  const boxOverflows = boxViewH > 0 && boxContentH > boxViewH + 1;

  // like: once
  const canLike = interactive && !post.liked && counts.likes > 0;

  const like = (at: { x: number; y: number } | null = null) => {
    if (!canLike) return;
    p.onLike();
    // a little random tilt, so each heart looks hand-placed
    setHeartAt(at && { ...at, tilt: Math.random() * 30 - 15 });
    setHeartShown(true);
    heart.setValue(0);
    Animated.sequence([
      Animated.spring(heart, { toValue: 1, useNativeDriver: true, friction: 4 }),
      Animated.timing(heart, { toValue: 0, duration: 250, delay: 250, useNativeDriver: true }),
    ]).start(() => setHeartShown(false));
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

  const viewSteps = post.viewSteps ?? [];
  const likeSteps = post.likeSteps ?? [];
  const special = post.rarity !== 'common';
  const layout = usePrefs((pr) => pr.effectsLayout);
  const showCalc = usePrefs((pr) => pr.calcMode) === 'show';
  const [breakdown, setBreakdown] = useState(false);

  // Linked lines sit right under the row they belong to (Seen / Like); status lines go last.
  type Extra = { icon: IconName; color?: string; fill?: string; node: React.ReactNode };
  const line = (text: string, color?: string) => <RichText size={14} color={color} text={text} iconTypes />;
  const seenExtras: Extra[] = [];
  const likeExtras: Extra[] = [];
  const statusExtras: Extra[] = [];
  // linked effects (a combo the post starts): in the bento they sit on their box's line;
  // in the classic box they're lines under their row
  if (layout === 'box' && post.seenCombo) seenExtras.push({ icon: 'link', node: <ComboText combo={post.seenCombo} size={14} iconTypes /> });
  if (layout === 'box' && interactive && post.combo) likeExtras.push({ icon: 'link', node: <ComboText combo={post.combo} size={14} iconTypes /> });
  // (streaks: shown as badges beside the post's big icon, see StreakFire; the breakdown lists their steps)
  // its filter: what it does (and what Sparkle's luck gave, or that Flash broke)
  if (post.filter) {
    const f = FILTERS[post.filter];
    const luck = post.sparkled ? ` · lucky: ${[post.sparkled.mult ? `+${getBalance().filters.sparkleMult} Mult` : '', post.sparkled.clout ? `+${post.sparkled.clout} 👑` : ''].filter(Boolean).join(', ')}` : '';
    const gone = post.flashGone ? ' · it breaks: gone from your feed after tonight' : '';
    statusExtras.push({ icon: 'camera', color: '#ffd166', node: line(`${f.glyph} ${f.name}: ${f.text(getBalance())}${luck}${gone}`) });
  }
  // its seal (a hashtag, Balatro style): what it does
  if (post.seal) statusExtras.push({ icon: 'hash', color: '#c6a7ff', node: line(`[tag:${post.seal}] ${SEALS[post.seal].text(getBalance())}`) });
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
      {/* Rare / viral posts float as a rounded card with a coloured glow */}
      <View style={[StyleSheet.absoluteFill, special && styles.specialBg]} pointerEvents="none">
        <View style={[StyleSheet.absoluteFill, special && styles.specialCard]}>
          <LinearGradient colors={filterColors(post.filter, post.colors)} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          {/* anime art in the category's colours, tinted a little more so the category still reads at a glance */}
          {art !== undefined && (
            <>
              <Image source={art} style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]} resizeMode="cover" testID="post-art" />
              <LinearGradient colors={[`${post.colors[0]}26`, `${post.colors[1]}40`]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
              {/* manga screen-tone dots, fading out from the top-left corner */}
              <Halftone width={width} height={height} />
            </>
          )}
          {/* its filter's motif (Balatro's Enhancements): brackets, dots, stripes, rays, a beam, scanlines, gold, stars */}
          <FilterLook filter={post.filter} width={width} height={height} />
          <LinearGradient colors={['rgba(0,0,0,0.55)', 'rgba(0,0,0,0)']} style={[styles.shade, { top: 0, height: topOffset + 40 }]} />
          <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.65)']} style={[styles.shade, { bottom: 0, height: 200 + bottomInset }]} />
          {special && (
            // inner glow: the edge colour fading inwards over ~40px, like an inset box-shadow
            <>
              <LinearGradient colors={[`${RARITY_COLOR[post.rarity]}b3`, `${RARITY_COLOR[post.rarity]}00`]} style={[styles.edge, { top: 0, height: GLOW }]} />
              <LinearGradient colors={[`${RARITY_COLOR[post.rarity]}00`, `${RARITY_COLOR[post.rarity]}b3`]} style={[styles.edge, { bottom: 0, height: GLOW }]} />
              <LinearGradient colors={[`${RARITY_COLOR[post.rarity]}b3`, `${RARITY_COLOR[post.rarity]}00`]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.edgeV, { left: 0, width: GLOW }]} />
              <LinearGradient colors={[`${RARITY_COLOR[post.rarity]}00`, `${RARITY_COLOR[post.rarity]}b3`]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.edgeV, { right: 0, width: GLOW }]} />
            </>
          )}
        </View>
        {special && (
          <Animated.View
            style={[
              styles.specialCard,
              styles.outerGlow,
              { borderColor: RARITY_COLOR[post.rarity], shadowColor: RARITY_COLOR[post.rarity] },
            ]}
          />
        )}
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
            {/* (Crossover keeps its star on a picture too: it says the post counts as every category) */}
            {(art === undefined || (post.filter && FILTER_LOOK[post.filter].star)) && (
            <View style={[styles.bigIcon, { alignItems: 'center', justifyContent: 'center' }]} testID="post-big-icon">
              {/* Gold Hour: a halo bigger than the icon, centred on it */}
              {post.filter && FILTER_LOOK[post.filter].halo && <GoldHalo size={iconSize * 1.45} />}
              {/* Crossover: a 4-colour star instead of the category icon (it counts as every category) */}
              {post.filter && FILTER_LOOK[post.filter].star ? (
                <CrossoverStar size={iconSize * 1.1} />
              ) : (
                <TypeIcon type={post.type} size={iconSize} strokeWidth={1.6} color="rgba(255,255,255,0.9)" />
              )}
            </View>
            )}
            <View style={styles.streakSlot}>
              {/* the like streak liking it makes: dim until you like it */}
              {getBalance().streak.on && <StreakBadge kind="like" count={post.likeStreak ?? 0} lit={post.liked} maxHeat={getBalance().streak.like.maxMult} testID="streak-like" />}
            </View>
          </View>
          {!!p.upcoming?.length && <UpcomingStrip posts={p.upcoming} width={Math.min(width * 0.62, 240)} />}
        </View>
      )}

      {/* Seen hands: the chain's photo strip, centred, a bit below the middle (x 50%, y 60%) */}
      {!promo && p.handSlot && (
        <View style={[styles.handLayer, { top: height * 0.6 }]} pointerEvents="none">
          {p.handSlot(width - 2 * (RAIL_W + 8))}
        </View>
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
          <View style={[styles.effects, layout === 'bento' && styles.effectsBare, { width: width - 24, maxHeight: boxMax }]}>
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
          {/* what the post itself gives (Balatro-style: friends and combos aren't added in; the number that pops up is what you got) */}
          <View style={styles.effectsInner} testID="effects">
            {(() => {
              const hits = post.hitCombos ?? [];
              const likeHits = hits.filter((c) => !c.add);
              // the maths shown: what you actually get (base → total, tap to see why); hidden: what the post itself gives
              const seenVal = showCalc ? post.viewReward : post.ownView ?? post.viewReward;
              const likeVal = showCalc ? post.likeReward : post.ownLike ?? post.likeReward;
              const seenBase = showCalc ? post.baseView ?? post.viewReward : seenVal;
              const likeBase = showCalc ? post.baseLike ?? post.likeReward : likeVal;
              if (layout === 'bento') {
                const comboLink = (c: Combo | null | undefined) => (c ? <ComboText combo={c} size={13} iconTypes /> : undefined);
                return (
                  <View style={styles.bento}>
                    {/* what's active tonight: the HUD banner moves here in the bento */}
                    {p.activeTile}
                    {/* Seen and Like side by side, 50/50 (Seen alone takes the whole line); each one's extras hang under it */}
                    <View style={styles.statRow}>
                      <View style={styles.statHalf}>
                        <StatBox icon="eye" label="Seen" tilt={interactive ? -1 : 0} tint={ICON_COLOR.eye ?? '#6aa8ff'} value={seenVal} base={seenBase} done={post.seen} hits={hits} link={comboLink(post.seenCombo)} steps={showCalc ? viewSteps : undefined} testID="box-seen">
                          {extras(seenExtras, true)}
                        </StatBox>
                      </View>
                      {interactive && (
                        <View style={styles.statHalf}>
                          <StatBox icon="heart" label="Like" tilt={1} tint={ICON_COLOR.heart ?? '#ff3b5c'} value={likeVal} base={likeBase} done={post.liked} hits={likeHits} link={comboLink(post.combo)} steps={showCalc ? likeSteps : undefined} testID="box-like">
                            {extras(likeExtras, true)}
                          </StatBox>
                        </View>
                      )}
                    </View>
                  </View>
                );
              }
              // the classic box: a row each, extras under it, "tap to see why" opens every row's maths
              return (
                <>
                  <ValueRow icon="eye" fill={post.seen ? ICON_COLOR.eye : undefined} hits={hits} showHitMark label="Seen" value={seenVal} base={seenBase} steps={viewSteps} expanded={showCalc && breakdown} />
                  {extras(seenExtras, true)}
                  {interactive && (
                    <>
                      <ValueRow icon="heart" fill={post.liked ? ICON_COLOR.heart : undefined} label="Like" hits={likeHits} showHitMark={likeHits.length > 0} markTestID="combo-hit-like" value={likeVal} base={likeBase} steps={likeSteps} expanded={showCalc && breakdown} />
                      {extras(likeExtras, true)}
                    </>
                  )}
                  {showCalc && viewSteps.length + likeSteps.length > 0 && (
                    <Pressable onPress={() => { setBreakdown(!breakdown); }} hitSlop={8} style={{ alignSelf: 'center' }} testID="effects-why">
                      <Text style={styles.why}>{breakdown ? '▴ hide breakdown' : 'ⓘ tap to see why'}</Text>
                    </Pressable>
                  )}
                </>
              );
            })()}
            {extras(statusExtras)}
          </View>
          </ScrollView>
          </View>
        )}
        {/* active linked effects (combo pile) right under the box */}
        {!promo && p.footer ? <View style={{ alignSelf: 'flex-start' }} onLayout={(e) => setFooterH(e.nativeEvent.layout.height)}>{p.footer}</View> : null}
      </View>


      {/* Right column: like (per-night), then options. */}
      <View style={[styles.rail, { bottom: bottomInset + 14 }]} onLayout={(e) => setRailTop(e.nativeEvent.layout.y)}>
        {/* its edition (Rare / Trending / Viral): a glowing eye and its bonus, above the heart; not a button */}
        {!promo && <ViewsMeter rarity={post.rarity} />}
        {interactive && (
          <>
            <RailButton icon="heart" activeFill="#ff3b5c" count={counts.likes} active={post.liked} disabled={!canLike} onPress={() => like()} label="Like" testID="like-button" />
          </>
        )}
        {/* (items moved to the bar under the HUD, next to friends: FriendsItemsBar) */}
        <RailButton icon="more" disabled={false} onPress={p.onOptions} label="Options" testID="options-button" />
      </View>

      {/* Bottom: avatar + channel, then a one-line description */}
      <View style={[styles.bottom, { paddingBottom: bottomInset + 16 }]} pointerEvents="box-none">
        <View style={styles.channelRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{post.avatar}</Text>
          </View>
          <Text style={styles.handle} numberOfLines={1}>
            {interactive ? post.user : post.playable ? 'Sponsored · Game' : 'Sponsored'}
          </Text>
        </View>
        {/* Category first, tags right next to it; wraps to a new line only if needed */}
        {!promo && (
          <View style={styles.categoryRow} testID="post-type">
            <TypeChip type={post.type} large center iconOnly={false} />
            {post.filter && <FilterChip filter={post.filter} />}
            {post.tags.map((t) => (
              <TagChip key={t} tag={t} small center />
            ))}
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
          <Icon name="heart" size={HEART_POP} fill={ICON_COLOR.heart} strokeWidth={1.2} />
        </Animated.View>
      )}

    </Pressable>
  );
}

export const PostCard = memo(PostCardBase);

const shadow = { textShadowColor: 'rgba(0,0,0,0.6)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4 };

const styles = StyleSheet.create({
  railTag: { position: 'absolute', top: -8, right: -10, width: 24, height: 24, borderRadius: 12, backgroundColor: '#ff9ec4', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: '#1a1426' },
  railTagText: { fontSize: 14, lineHeight: 18 },
  shade: { position: 'absolute', left: 0, right: 0 },
  specialBg: { backgroundColor: '#07070c' },
  specialCard: { position: 'absolute', top: CARD_INSET, left: CARD_INSET, right: CARD_INSET, bottom: CARD_INSET, borderRadius: CARD_R, overflow: 'hidden' },
  outerGlow: { overflow: 'visible', borderWidth: 2, shadowOpacity: 0.9, shadowRadius: 14, shadowOffset: { width: 0, height: 0 } },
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
  statBoxOpen: { borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
  statRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  statHalf: { flex: 1, minWidth: 0 },
  // a sticker: thick white border, round corners, a hard drop shadow
  statBox: { borderRadius: 16, borderWidth: 2.5, paddingHorizontal: 9, paddingVertical: 6, gap: 4, shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 0, shadowOffset: { width: 0, height: 3 }, elevation: 3 },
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
  why: { color: 'rgba(255,255,255,0.6)', fontSize: 12, textAlign: 'center', marginTop: 4, textShadowColor: 'rgba(0,0,0,0.75)', textShadowRadius: 5, textShadowOffset: { width: 0, height: 1 } },
  categoryRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  hitMark: { flexDirection: 'row', alignItems: 'center', gap: 2, marginLeft: 4 },
  hitDot: { color: 'rgba(255,255,255,0.35)', fontSize: 13, marginRight: 2 },
  // starts where the linked-effect icons start (so ⚡ and 🔗 line up)
  breakdown: { gap: 4, marginTop: 4, marginBottom: 4, paddingLeft: 9 },
  bRow: { alignSelf: 'stretch' }, // column parent: the wrapping line gets the full width (a row parent made iOS wrap early)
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
  edge: { position: 'absolute', left: 0, right: 0 },
  edgeV: { position: 'absolute', top: 0, bottom: 0 },
  railBtn: { alignItems: 'center' },
  railBtnDisabled: { opacity: 0.4 },
  railBadge: { position: 'absolute', top: -6, right: -4, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: '#ffd23f', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: '#1a1426' },
  railBadgeText: { color: '#1a1426', fontWeight: '900', fontSize: 11 },
  railCount: { color: '#fff', fontSize: 13, fontWeight: '800', marginTop: 2, ...shadow },
  bottom: { position: 'absolute', left: 0, right: RAIL_W + 8, bottom: 0, paddingHorizontal: 14, gap: 8 },
  channelRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.7)' },
  avatarText: { fontSize: 18 },
  handle: { color: '#fff', fontWeight: '800', fontSize: 15, flexShrink: 1, ...shadow },
  caption: { color: '#fff', fontSize: 14, ...shadow },
  heartPop: { position: 'absolute', alignSelf: 'center', top: '35%' },
  handLayer: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
});
