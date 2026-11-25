import { boxFill } from './boxFill';
import { levelLabel } from '../game/economy';
import { LinearGradient } from 'expo-linear-gradient';
import { getBalance } from '../game/balance';
import { memo, ReactNode, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { lockPagerScroll } from './scrollLock';
import { APP_MAP, appMaxLevel } from '../game/apps';
import { TYPE_MAP } from '../game/content';
import { describePlayable, isInteractive } from '../game/engine';
import { itemInfo } from '../game/items';
import { PACK_NAMES } from '../game/packNames';
import { FRIEND_MAP, FRIENDS, MUM_ID } from '../game/friends';
import { TipChip } from './TipChip';
import { StreakBadge } from './StreakFire';
import { UpcomingStrip } from './UpcomingStrip';
import { FriendRow } from './Friends';
import { PACK_MAP } from '../game/shop';
import { FILTERS, SEALS } from '../game/deck';
import { CrossoverStar, FilterChip, FilterLook, filterColors, GoldHalo } from './FilterLook';
import { MINIGAME_MAP } from '../game/minigames';
import { Combo, Post, ShareEffect, Step, TypeId } from '../game/types';
import { breakdownLines, lineText } from '../game/breakdown';
import { usePrefs } from '../state/prefs';
import { Anchor, anchorFor, Popover, ViewRef } from './Popover';
import { colors, fmt, RARITY } from '../theme';
import { AppIcon } from './AppsDock';
import { AppGlyph, Brain, Icon, ICON_COLOR, IconName, IconText, TypeIcon } from './Icons';
import { ActionChip, ComboText, RichText, TagChip, TypeChip } from './Chips';
import { tourNotify, tourRef } from '../tour/tour';

export interface Counts {
  likes: number;
  reports: number;
  follows: number;
  saves: number;
}

interface Props {
  post: Post;
  width: number;
  height: number;
  topOffset: number;
  bottomInset: number;
  counts: Counts;
  canFollow: boolean;
  isFollowing: boolean;
  /** this promo was already claimed (installed / levelled up) */
  appInstalled?: boolean;
  /** your level of the promoted app (0 = you don't have it): a promo for an app you have levels it up */
  appLevel?: number;
  onLike: () => void;
  onReport: () => void;
  onFollow: () => void;
  onUnfollow: () => void;
  onSave: () => void;
  /** Bento layout: the 'what's active' tile at the top of the bento (only on the post on screen) */
  activeTile?: React.ReactNode;
  /** The next posts (only on the post on screen): shown under the big icon */
  upcoming?: Post[];
  onInstall?: () => void;
  /** Playable ad: open its minigame */
  onPlay?: () => void;
  /** the share button is usable (post shareable, not shared yet, some friend still free tonight) */
  canShare: boolean;
  /** only your mum can take this share (she passes on just its 🧠): the button says so */
  shareOnlyMum?: boolean;
  /** Shares left tonight (one per friend) */
  sharesLeft: number;
  onShare: () => void;
  itemsCount: number;
  /** Rendered right under the effects box (e.g. the active-combo pile) */
  footer?: React.ReactNode;
  onOpenItems: () => void;
  onOptions: () => void;
}

const RARITY_COLOR = { common: 'transparent', rare: colors.gold, trending: '#4fd1ff', viral: '#ff4dd2' } as const;
const APP_RARITY = { common: RARITY.common.color, uncommon: RARITY.uncommon.color, rare: RARITY.rare.color } as const;
const RAIL_W = 48;
/** Rare/viral card: inset from the screen edge and corner radius (close to the iPhone's own corners) */
const CARD_INSET = 5;
const CARD_R = 40;
/** How far the rare/viral glow fades in from the edge */
const GLOW = 18; // how far the rare/viral edge colour fades inwards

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
      ref={tourRef(testID)} testID={testID}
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
      {/* a word on the button: e.g. "Mum" when only your mum can take this share */}
      {!!tag && !disabled && (
        // a small avatar on the button (your mum's face when only she can take this share)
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
        // one flowing line: "🤣 MemeDex: Mult ×1.5 (+3)" · "👩 The Hype Friend: +3 🧠" · "⚡ If the next post is [Pets]: Mult ×2 (+2)"
        <View key={i} style={styles.bRow}>
          <SourceLine line={l} />
        </View>
      ))}
    </View>
  );
}

/** A friend / app this breakdown line comes from, as a tappable chip (its effect at that level in the tooltip) */
function sourceChip(source: string): ReactNode | null {
  const lv = source.match(/^(.*?)(?: Lvl (\d+))?$/);
  const base = lv?.[1] ?? source;
  const level = lv?.[2] ? Number(lv[2]) : 1;
  const app = base.match(/^\[app:([a-z0-9]+)\] (.+)$/);
  if (app && APP_MAP[app[1]]) {
    const a = APP_MAP[app[1]];
    return <TipChip icon={<AppGlyph id={a.id} size={16} />} label={app[2]} title={`${a.name}${level > 1 ? ` · Lvl ${level}` : ''}`} text={a.at(level).description} />;
  }
  const f = FRIENDS.find((x) => `${x.avatar} ${x.title}` === base);
  // the tooltip is the friend item itself (avatar, rarity, categories, effect), as everywhere else
  if (f) return <TipChip icon={<Text style={{ fontSize: 13 }}>{f.avatar}</Text>} label={f.title} card={<FriendRow id={f.id} style={{ paddingVertical: 0, paddingHorizontal: 0, backgroundColor: 'transparent' }} />} />;
  return null;
}

/** One breakdown line; a friend or an app is a chip you can tap */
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

/** The Share row's value: only its 🧠 (+0 when it gives none); everything else (next post, item, pack, sleepiness…) is listed under it */
export function shareValue(e: ShareEffect, up = 0): string {
  const brains = (x: ShareEffect): number => (x.kind === 'dopamine' ? x.amount : x.kind === 'next' || x.kind === 'combo' ? x.brains ?? 0 : 0);
  return `+${brains(e) + (e.also ? brains(e.also) : 0) + up} 🧠`;
}

/** What a pack's cards are, for "5 items, pick 1" */
const PACK_NOUN: Record<string, string> = { friends: 'friends', items: 'items', phone: 'account upgrades', feed: 'feed tweaks', category: 'category upgrades' };

type BonusLine = { icon: IconName; color?: string; node: React.ReactNode };
/** The details of a bonus, one line each: the next-post effect, the item, the pack, the sleepiness (likes) */
function bonusLines(e: ShareEffect | null | undefined, opts: { sleep?: boolean; where: string; skipNext?: boolean }): BonusLine[] {
  if (!e) return [];
  const out: BonusLine[] = [];
  (e.also ? [e, e.also] : [e]).forEach((x, i) => {
    if (x.kind === 'next' && x.next && !opts.skipNext) out.push({ icon: 'link', node: <ComboText combo={{ match: { kind: 'type', id: x.next.type }, mult: x.next.mult ?? 1, add: x.next.add, window: 1, untilHit: true }} size={14} iconTypes /> });
    if (x.kind === 'item' && x.item) {
      const it = itemInfo(x.item);
      out.push({ icon: 'plus', node: <TipChip icon={<Icon name="bag" size={14} color="#fff" shadow={false} />} label={it.name} text={it.description} testID={`gift-item-${x.item}`} /> });
    }
    if (x.kind === 'pack' && x.pack) {
      const pk = PACK_MAP[x.pack];
      const tip = pk ? `${pk.size} ${PACK_NOUN[pk.kind]}, pick ${pk.picks}` : 'A free pack';
      out.push({ icon: 'plus', node: <TipChip icon={<Icon name="pack" size={14} color="#fff" shadow={false} />} label={`Free ${PACK_NAMES[x.pack] ?? 'pack'}`} text={tip} testID={`gift-pack-${x.pack}`} /> });
    }
    if (x.kind === 'sleep') out.push({ icon: 'zzz', node: <RichText size={14} text={`−${x.amount}% sleepiness`} iconTypes /> });
    // old saved posts can still carry these
    if (x.kind === 'battery') out.push({ icon: 'battery', node: <RichText size={14} text={`+${x.amount}% battery`} iconTypes /> });
    if (x.kind === 'likes') out.push({ icon: 'heart', node: <RichText size={14} text={`+${x.amount} [icon:heart] tonight`} iconTypes /> });
  });
  return out;
}

/** The 🧠 a share gives right away (+ its post upgrades) */
function shareBrains(e: ShareEffect, up = 0): number {
  const brains = (x: ShareEffect): number => (x.kind === 'dopamine' ? x.amount : x.kind === 'next' || x.kind === 'combo' ? x.brains ?? 0 : 0);
  return brains(e) + (e.also ? brains(e.also) : 0) + up;
}

/** A linked effect, compact: [link] [Pets] ×2 (or +3) */
function linkText(c: { type: TypeId; mult?: number; add?: number }): string {
  return `[icon:link] [type:${c.type}] ${c.add ? `[+${c.add}]` : `[mult:${c.mult ?? 1}]`}`;
}

/**
 * One box of the effects bento (Seen / Like / Share), stacked one under the other: tinted in its action's
 * colour, on one line the icon and name, a linked effect it starts (its combo, the share's next post), and
 * the 🧠 on the right. A combo that landed: a bolt after the name. Under the line: its own extras, and (with
 * the maths shown) a tap opens its own breakdown.
 */
function StatBox({
  icon, label, value, base, done, tint, hits = [], link, steps, children, testID,
}: {
  icon: IconName; label: string; value: number; base?: number; done: boolean; tint: string; hits?: Combo[]; link?: React.ReactNode;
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
      onPress={(e) => anchorFor(e, ref, size.current, setAnchor)}
      onLayout={(e) => (size.current = { w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      style={[styles.statBox, { backgroundColor: boxFill(tint), borderColor: `${tint}${done ? 'cc' : '59'}` }, anchor && styles.statBoxOpen]} testID={testID}>
      {/* (the line takes no touches: a tap lands on the box itself, so the popover knows where the box is) */}
      <View style={styles.statLine} pointerEvents="none">
        <Icon name={icon} size={16} color={tint} fill={done ? tint : undefined} strokeWidth={2.4} shadow={false} />
        <Text style={[styles.statLabel, { color: tint }]}>{label}</Text>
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
        <Text style={[styles.statNum, { color: value >= 0 ? colors.dopamine : colors.danger }]}>{fmt(value)}</Text>
        <Brain size={18} />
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
        <Popover anchor={anchor} onClose={() => setAnchor(null)} color={boxFill(tint, 'fa')} border={`${tint}${done ? 'cc' : '59'}`} attached framed testID={`${testID}-maths`}>
          <Breakdown steps={steps!} hits={hits} />
        </Popover>
      )}
    </Pressable>
  );
}

/** Indented bullet under a row */
function Bullet({ children, text }: { children?: React.ReactNode; text?: string }) {
  return (
    <View style={styles.bullet}>
      <Text style={styles.bulletDot}>•</Text>
      {text ? <Text style={styles.bulletText}>{text}</Text> : <View style={{ flexShrink: 1 }}>{children}</View>}
    </View>
  );
}

/** Full-screen post, Instagram Reels layout. */
function PostCardBase(p: Props) {
  const { post, width, height, topOffset, bottomInset, counts } = p;
  const def = TYPE_MAP[post.type];
  const interactive = isInteractive(post);
  const app = post.appAd ? APP_MAP[post.appAd] : null;
  const game = post.playable ? MINIGAME_MAP[post.playable.game] : null;
  // app promos and playable ads have their own body (no art, no effects box)
  const promo = !!app || !!game;
  const lastTap = useRef(0);
  const heart = useRef(new Animated.Value(0)).current;
  const [heartShown, setHeartShown] = useState(false);

  // keep the effects box (and the combo pile under it) above the right-column buttons
  const [railTop, setRailTop] = useState(height);
  const [footerH, setFooterH] = useState(0);
  const [boxContentH, setBoxContentH] = useState(0);
  const boxMax = Math.max(140, railTop - (topOffset + 14) - footerH - 16);
  const [boxViewH, setBoxViewH] = useState(0);
  // Scroll only when the content is taller than the visible scroll area.
  const boxOverflows = boxViewH > 0 && boxContentH > boxViewH + 1;

  // like: not after a report or a save · report: rules out everything else · save: only not after a report
  // (share: not after a report or a save, worked out in shareTargets)
  const features = getBalance().features;
  const canLike = interactive && !post.liked && !post.reported && counts.likes > 0;
  const canReport = interactive && !post.reported && !post.liked && !post.shared && counts.reports > 0;
  const canSave = interactive && !post.saved && !post.reported && !post.comeback && counts.saves > 0;

  const like = () => {
    if (!canLike) return;
    p.onLike();
    setHeartShown(true);
    heart.setValue(0);
    Animated.sequence([
      Animated.spring(heart, { toValue: 1, useNativeDriver: true, friction: 4 }),
      Animated.timing(heart, { toValue: 0, duration: 250, delay: 250, useNativeDriver: true }),
    ]).start(() => setHeartShown(false));
  };
  useEffect(() => () => heart.stopAnimation(), [heart]);

  const onTap = () => {
    const now = Date.now();
    if (now - lastTap.current < 300) {
      like();
      lastTap.current = 0;
    } else lastTap.current = now;
  };

  // (older saved posts may lack breakdown data)
  const viewSteps = post.viewSteps ?? [];
  const likeSteps = post.likeSteps ?? [];
  const special = post.rarity !== 'common';
  const layout = usePrefs((pr) => pr.effectsLayout);
  const showCalc = usePrefs((pr) => pr.calcMode) === 'show';
  const [breakdown, setBreakdown] = useState(false);
  const comboHit = viewSteps.some((st) => st.source === '🔗 Combo') || post.boost > 1;

  // Linked lines sit right under the row they belong to (Seen / Like / Share); status lines go last.
  type Extra = { icon: IconName; color?: string; fill?: string; node: React.ReactNode };
  const line = (text: string, color?: string) => <RichText size={14} color={color} text={text} iconTypes />;
  const seenExtras: Extra[] = [];
  const likeExtras: Extra[] = [];
  const shareExtras: Extra[] = [];
  const statusExtras: Extra[] = [];
  // linked effects (a combo the post starts, the share's next post): in the bento they sit on their box's line;
  // in the classic box they're lines under their row
  if (layout === 'box' && post.seenCombo) seenExtras.push({ icon: 'link', node: <ComboText combo={post.seenCombo} size={14} iconTypes /> });
  if (layout === 'box' && interactive && post.combo) likeExtras.push({ icon: 'link', node: <ComboText combo={post.combo} size={14} iconTypes /> });
  // a like's extra (sleepiness, the next [X] post, an item, a pack) and the share's details
  if (interactive) likeExtras.push(...bonusLines(post.likeBonus, { sleep: true, where: 'like' }));
  if (interactive && post.share) shareExtras.push(...bonusLines(post.share, { where: 'share', skipNext: layout === 'bento' }));
  // a report shows in tonight's active effects (banner), not in the effects box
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
  if (post.comeback) statusExtras.push({ icon: 'bookmark', color: ICON_COLOR.bookmark, fill: ICON_COLOR.bookmark, node: line('Back again: you saved it last night') });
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
    <Pressable onPress={onTap} style={{ width, height }} testID={`post-${post.index}`}>
      {/* Rare / viral posts float as a rounded card with a coloured glow */}
      <View style={[StyleSheet.absoluteFill, special && styles.specialBg]} pointerEvents="none">
        <View style={[StyleSheet.absoluteFill, special && styles.specialCard]}>
          <LinearGradient colors={filterColors(post.filter, post.colors)} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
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
          {/* the post's big icon, with the Seen streak on its left and the Like streak on its right (on fire from 2 in a row) */}
          <View style={styles.iconRow}>
            <View style={styles.streakSlot}>
              <StreakBadge kind="seen" count={post.streak ?? 0} lit maxHeat={getBalance().streak.seen.maxMult} testID="streak-seen" />
            </View>
            <View style={[styles.bigIcon, { alignItems: 'center', justifyContent: 'center' }]}>
              {/* Gold Hour: a halo bigger than the icon, centred on it */}
              {post.filter === 'goldhour' && <GoldHalo size={Math.min(width * 0.5, 200) * 1.45} />}
              {/* Crossover: a 4-colour star instead of the category icon (it counts as every category) */}
              {post.filter === 'crossover' ? (
                <CrossoverStar size={Math.min(width * 0.5, 200) * 1.1} />
              ) : (
                <TypeIcon type={post.type} size={Math.min(width * 0.5, 200)} strokeWidth={1.6} color="rgba(255,255,255,0.9)" />
              )}
            </View>
            <View style={styles.streakSlot}>
              {/* the like streak liking it makes: dim until you like it */}
              <StreakBadge kind="like" count={post.likeStreak ?? 0} lit={post.liked} maxHeat={getBalance().streak.like.maxMult} testID="streak-like" />
            </View>
          </View>
          {!!p.upcoming?.length && <UpcomingStrip posts={p.upcoming} width={Math.min(width * 0.62, 240)} />}
        </View>
      )}

      {/* Effects, in front of the art */}
      <View style={[styles.center, promo ? { paddingTop: topOffset + 30, paddingBottom: bottomInset + 120 } : { justifyContent: 'flex-start', paddingTop: topOffset + 14, paddingHorizontal: 12 }]} pointerEvents="box-none">

        {app ? (
          <View style={styles.appAd} testID="app-ad">
            <AppIcon id={app.id} size={104} showName={false} badge />
            <Text style={styles.appName}>{app.name}</Text>
            {(p.appLevel ?? 0) > 0 && (
              <Text style={styles.appLevelUp}>{p.appInstalled ? levelLabel(p.appLevel ?? 1, appMaxLevel(app.id)) : `LEVEL UP · ${levelLabel((p.appLevel ?? 0) + 1, appMaxLevel(app.id))}`}</Text>
            )}
            <RichText text={app.at(p.appInstalled ? p.appLevel || 1 : (p.appLevel ?? 0) + 1).description} size={15} />
            <Pressable
              onPress={p.onInstall}
              disabled={p.appInstalled}
              style={[styles.getBtn, p.appInstalled && styles.getBtnDone]}
              ref={tourRef("install-app")} testID="install-app"
            >
              <IconText style={styles.getText}>{p.appInstalled ? (p.appLevel && p.appLevel > 1 ? '✓ Levelled up' : '✓ Installed') : (p.appLevel ?? 0) > 0 ? 'LEVEL UP' : 'GET'}</IconText>
            </Pressable>
            <Text style={styles.appNote}>{p.appInstalled ? 'See it in the Apps tab' : (p.appLevel ?? 0) > 0 ? 'You have it: getting it again makes it stronger (plays a short ad)' : 'Installing plays a short ad'}</Text>
          </View>
        ) : null}

        {game && post.playable ? (
          <View style={styles.appAd} testID="playable-ad">
            <View style={{ marginBottom: 4 }}>
              <Icon name={game.glyph} size={84} color="#fff" strokeWidth={1.8} />
            </View>
            <Text style={styles.appName}>{game.name}</Text>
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
            <Text style={styles.appNote}>{post.playable.result ? 'One play per ad' : 'No ad to watch: the game is the ad'}</Text>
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
          {/* what the post itself gives (Balatro-style: friends, apps and combos aren't added in; the number that pops up is what you got) */}
          <View style={styles.effectsInner} ref={tourRef("effects")} testID="effects">
            {(() => {
              const hits = post.hitCombos ?? [];
              const likeHits = hits.filter((c) => !c.add);
              // the maths shown: what you actually get (base → total, tap to see why); hidden: what the post itself gives
              const seenVal = showCalc ? post.viewReward : post.ownView ?? post.viewReward;
              const likeVal = showCalc ? post.likeReward : post.ownLike ?? post.likeReward;
              const seenBase = showCalc ? post.baseView ?? post.viewReward : seenVal;
              const likeBase = showCalc ? post.baseLike ?? post.likeReward : likeVal;
              const shareVal = post.share ? shareBrains(post.share, post.shareUp ?? 0) : 0;
              if (layout === 'bento') {
                const comboLink = (c: Combo | null | undefined) => (c ? <ComboText combo={c} size={13} iconTypes /> : undefined);
                const nextOf = (e: ShareEffect | null | undefined) => (e?.kind === 'next' && e.next ? e.next : e?.also?.kind === 'next' && e.also.next ? e.also.next : null);
                const shareNext = nextOf(post.share);
                return (
                  <View style={styles.bento}>
                    {/* what's active tonight: the HUD banner moves here in the bento */}
                    {p.activeTile}
                    <StatBox icon="eye" label="Seen" tint={ICON_COLOR.eye ?? '#6aa8ff'} value={seenVal} base={seenBase} done={post.seen} hits={hits} link={comboLink(post.seenCombo)} steps={showCalc ? viewSteps : undefined} testID="box-seen">
                      {extras(seenExtras, true)}
                    </StatBox>
                    {interactive && (
                      <StatBox icon="heart" label="Like" tint={ICON_COLOR.heart ?? '#ff3b5c'} value={likeVal} base={likeBase} done={post.liked} hits={likeHits} link={comboLink(post.combo)} steps={showCalc ? likeSteps : undefined} testID="box-like">
                        {extras(likeExtras, true)}
                      </StatBox>
                    )}
                    {interactive && post.share && (
                      <StatBox icon="share" label="Share" tint={ICON_COLOR.share ?? '#5ec8ff'} value={shareVal} done={post.shared} link={shareNext ? <ComboText combo={{ match: { kind: 'type', id: shareNext.type }, mult: shareNext.mult ?? 1, add: shareNext.add, window: 1, untilHit: true }} size={13} iconTypes /> : undefined} testID="box-share">
                        {extras(shareExtras, true)}
                      </StatBox>
                    )}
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
                      {post.share && (
                        <>
                          <View style={styles.valueRow}>
                            <View style={styles.effectIcon}>
                              <Icon name="share" size={20} fill={post.shared ? ICON_COLOR.share : undefined} />
                            </View>
                            <Text style={styles.effectLabel}>Share</Text>
                            <View style={styles.leaderBox}>
                              <Text style={styles.leader}>{LEADER}</Text>
                            </View>
                            <RichText text={shareValue(post.share, post.shareUp ?? 0)} size={16} iconTypes />
                          </View>
                          {extras(shareExtras, true)}
                        </>
                      )}
                    </>
                  )}
                  {showCalc && viewSteps.length + likeSteps.length > 0 && (
                    <Pressable onPress={() => { setBreakdown(!breakdown); tourNotify('effects'); }} hitSlop={8} style={{ alignSelf: 'center' }} testID="effects-why">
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


      {/* Right column: like, share, report (per-night actions), then save and items (used up for good), then options.
          Share, Report, Save and Follow only show with their feature flag on (balance → features). */}
      <View style={[styles.rail, { bottom: bottomInset + 14 }]} onLayout={(e) => setRailTop(e.nativeEvent.layout.y)}>
        {interactive && (
          <>
            <RailButton icon="heart" activeFill="#ff3b5c" count={counts.likes} active={post.liked} disabled={!canLike} onPress={like} label="Like" testID="like-button" />
            {features.share && <RailButton icon="share" activeFill="#5ec8ff" count={p.sharesLeft} active={post.shared} disabled={!p.canShare || post.shared} onPress={p.onShare} tag={p.shareOnlyMum ? FRIEND_MAP[MUM_ID].avatar : undefined} label="Share" testID="share-button" />}
            {features.report && <RailButton icon="flag" activeFill="#ff8a3d" count={counts.reports} active={post.reported} disabled={!canReport} onPress={p.onReport} label="Report" testID="report-button" />}
          </>
        )}
        {/* hidden on ads, like the other post actions */}
        {interactive && features.save && (
          <RailButton icon="bookmark" activeFill="#ffd23f" count={counts.saves} active={post.saved} disabled={!canSave && !post.saved} onPress={p.onSave} label="Save for later" testID="save-button" />
        )}
        <RailButton icon="bag" count={p.itemsCount} disabled={p.itemsCount === 0} onPress={p.onOpenItems} label="Items" testID="open-items" />
        <RailButton icon="more" disabled={false} onPress={p.onOptions} label="Options" testID="options-button" />
      </View>

      {/* Bottom: avatar + channel + Follow, then a one-line description */}
      <View style={[styles.bottom, { paddingBottom: bottomInset + 16 }]} pointerEvents="box-none">
        <View style={styles.channelRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{post.avatar}</Text>
          </View>
          <Text style={styles.handle} numberOfLines={1}>
            {interactive ? post.user : post.appAd ? 'Sponsored · App' : post.playable ? 'Sponsored · Game' : 'Sponsored'}
          </Text>
          {interactive && features.follow &&
            (p.isFollowing ? (
              // tap again to unfollow (frees the follow)
              <Pressable onPress={p.onUnfollow} style={[styles.followBtn, styles.followingBtn]} testID="unfollow-button">
                <Text style={styles.followText}>Following</Text>
              </Pressable>
            ) : (
              <Pressable onPress={p.onFollow} disabled={!p.canFollow} style={[styles.followBtn, !p.canFollow && styles.followDisabled]} ref={tourRef("follow-button")} testID="follow-button">
                <Text style={styles.followText}>{`Follow (${counts.follows})`}</Text>
              </Pressable>
            ))}
        </View>
        {/* Category first, tags right next to it; wraps to a new line only if needed */}
        {!app && (
          <View style={styles.categoryRow} testID="post-type">
            {special && (
              <View style={[styles.rarityChip, { backgroundColor: RARITY_COLOR[post.rarity] }]} testID="rarity-badge">
                <Icon name={post.rarity === 'viral' ? 'flame' : post.rarity === 'trending' ? 'bolt' : 'sparkle'} size={16} color="#1a1426" strokeWidth={2.6} shadow={false} />
                {/* the edition, on both values: Rare +Points, Trending +Mult, Viral ×Mult */}
                <ActionChip action="both" small />
                {post.rarity === 'rare' ? (
                  <Text style={styles.editionText}>+{getBalance().editions.rarePoints}</Text>
                ) : post.rarity === 'trending' ? (
                  <Text style={styles.editionText}>+{getBalance().editions.trendingMult} Mult</Text>
                ) : (
                  <Text style={styles.editionText}>×{getBalance().editions.viralXMult}</Text>
                )}
              </View>
            )}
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
          style={[styles.heartPop, { opacity: heart, transform: [{ scale: heart.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1.2] }) }] }]}
        >
          <Icon name="heart" size={120} fill={ICON_COLOR.heart} strokeWidth={1.2} />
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
  innerGlow: { position: 'absolute', borderWidth: 6 },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, gap: 10 },
  extras: { gap: 4, marginTop: 2, paddingTop: 7, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.18)' },
  subExtras: { gap: 2, marginTop: -2, marginBottom: 2, paddingLeft: 0 },
  extraRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, minHeight: 22 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  badgeText: { color: '#1a1a1a', fontWeight: '900', fontSize: 12, letterSpacing: 0.5 },
  bgArt: { position: 'absolute', left: 0, right: 0, alignItems: 'center', justifyContent: 'center', opacity: 0.9 },
  bigIcon: { opacity: 0.85 },
  iconRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  streakSlot: { width: 76, alignItems: 'center' },
  bigEmoji: { textAlign: 'center', textShadowColor: 'rgba(0,0,0,0.25)', textShadowRadius: 30, textShadowOffset: { width: 0, height: 10 } },
  textBubble: { backgroundColor: 'rgba(0,0,0,0.3)', padding: 18, borderRadius: 20, alignItems: 'center', maxWidth: 300 },
  textEmoji: { fontSize: 44, marginBottom: 8 },
  textCaption: { color: '#fff', fontSize: 22, fontWeight: '800', textAlign: 'center', ...shadow },
  effectsInner: { gap: 6 },
  // the bento: no grey box around it (its boxes are enough)
  effectsBare: { backgroundColor: 'transparent', borderWidth: 0, paddingHorizontal: 0, paddingVertical: 0, shadowOpacity: 0 },
  statLinkLine: { paddingLeft: 2 },
  bento: { gap: 6 },
  statBoxOpen: { borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
  statBox: { borderRadius: 12, borderWidth: 1.5, paddingHorizontal: 10, paddingVertical: 7, gap: 4 },
  statLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statLabel: { fontSize: 14, fontWeight: '900' },
  statHit: { flexDirection: 'row', alignItems: 'center', gap: 1 },
  statLink: { flex: 1, alignItems: 'flex-start', paddingLeft: 4 },
  statNum: { fontSize: 18, fontWeight: '900', fontVariant: ['tabular-nums'] },
  effects: { alignSelf: 'center', backgroundColor: 'rgba(14,12,24,0.42)', borderRadius: 22, paddingHorizontal: 16, paddingVertical: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 18, shadowOffset: { width: 0, height: 6 } },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  valueRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  effectIcon: { width: 24, alignItems: 'center' },
  subIcon: { width: 24, height: 22, alignItems: 'flex-end', justifyContent: 'center', paddingRight: 1 },
  extraIcon: { width: 24, height: 22, alignItems: 'center', justifyContent: 'center' },
  effectLabel: { color: '#fff', fontSize: 17, fontWeight: '800', textShadowColor: 'rgba(0,0,0,0.75)', textShadowRadius: 5, textShadowOffset: { width: 0, height: 1 } },
  leaderBox: { flex: 1, height: 20, overflow: 'hidden', justifyContent: 'center' },
  leader: { color: 'rgba(255,255,255,0.35)', fontSize: 13, letterSpacing: 2, width: 1000 },
  bullet: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, paddingLeft: 6, marginTop: 1 },
  bulletDot: { color: 'rgba(255,255,255,0.7)', fontSize: 14, lineHeight: 22 },
  bulletText: { color: 'rgba(255,255,255,0.95)', fontSize: 14, fontWeight: '600', flexShrink: 1, lineHeight: 22, textShadowColor: 'rgba(0,0,0,0.75)', textShadowRadius: 5, textShadowOffset: { width: 0, height: 1 } },
  baseValue: { color: 'rgba(255,255,255,0.6)', fontWeight: '700', fontSize: 14, fontVariant: ['tabular-nums'], textShadowColor: 'rgba(0,0,0,0.75)', textShadowRadius: 5, textShadowOffset: { width: 0, height: 1 } },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 8, marginTop: 1 },
  stepValue: { fontWeight: '900', fontSize: 13, width: 44, fontVariant: ['tabular-nums'], textShadowColor: 'rgba(0,0,0,0.75)', textShadowRadius: 5, textShadowOffset: { width: 0, height: 1 } },
  stepSource: { color: 'rgba(255,255,255,0.9)', fontSize: 13, flexShrink: 1, textShadowColor: 'rgba(0,0,0,0.75)', textShadowRadius: 5, textShadowOffset: { width: 0, height: 1 } },
  why: { color: 'rgba(255,255,255,0.6)', fontSize: 12, textAlign: 'center', marginTop: 4, textShadowColor: 'rgba(0,0,0,0.75)', textShadowRadius: 5, textShadowOffset: { width: 0, height: 1 } },
  rarityChip: { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1.5, borderRadius: 8, paddingHorizontal: 5, paddingVertical: 2, alignSelf: 'center', borderColor: 'rgba(255,255,255,0.85)' },
  rarityChipText: { fontWeight: '900', fontSize: 13, letterSpacing: 0.5 },
  categoryRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  hitMark: { flexDirection: 'row', alignItems: 'center', gap: 2, marginLeft: 4 },
  hitDot: { color: 'rgba(255,255,255,0.35)', fontSize: 13, marginRight: 2 },
  // starts where the linked-effect icons start (so ⚡ and 🔗 line up)
  breakdown: { gap: 4, marginTop: 4, marginBottom: 4, paddingLeft: 9 },
  bRow: { alignSelf: 'stretch' }, // column parent: the wrapping line gets the full width (a row parent made iOS wrap early)
  bRule: { alignItems: 'flex-start' },
  bAdd: { fontWeight: '900', fontSize: 13, fontVariant: ['tabular-nums'], textShadowColor: 'rgba(0,0,0,0.75)', textShadowRadius: 5 },
  bSource: { flexShrink: 1 },
  bDelta: { width: 40, textAlign: 'right', fontWeight: '900', fontSize: 13, fontVariant: ['tabular-nums'], textShadowColor: 'rgba(0,0,0,0.75)', textShadowRadius: 5 },
  hitStep: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  hitValue: { color: '#3ddc84', fontWeight: '900', fontSize: 13, fontVariant: ['tabular-nums'], textShadowColor: 'rgba(0,0,0,0.75)', textShadowRadius: 5 },
  hitCount: { color: colors.dopamine, fontWeight: '900', fontSize: 14 },
  valueBox: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  effectValue: { fontWeight: '900', fontSize: 17, fontVariant: ['tabular-nums'], textShadowColor: 'rgba(0,0,0,0.7)', textShadowRadius: 4, textShadowOffset: { width: 0, height: 1 } },
  gameIcon: { fontSize: 88 },
  stakes: { alignSelf: 'stretch', gap: 8, marginTop: 6, backgroundColor: 'rgba(0,0,0,0.3)', borderRadius: 16, padding: 12 },
  stakeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stakeLabel: { color: '#fff', fontWeight: '800', fontSize: 14, width: 38 },
  stakeText: { color: '#fff', fontSize: 14, flexShrink: 1 },
  playBtn: { backgroundColor: colors.accent },
  appAd: { alignItems: 'center', gap: 6, backgroundColor: 'rgba(0,0,0,0.35)', padding: 20, borderRadius: 26, maxWidth: 300 },
  appName: { color: '#fff', fontSize: 26, fontWeight: '900', marginTop: 6 },
  appRarity: { fontSize: 11, fontWeight: '900', letterSpacing: 1.5 },
  editionText: { color: '#1a1426', fontWeight: '900', fontSize: 13 },
  appLevelUp: { color: '#0b0a12', backgroundColor: colors.dopamine, fontWeight: '900', fontSize: 12, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, overflow: 'hidden' },
  appDesc: { color: '#fff', fontSize: 15, textAlign: 'center' },
  getBtn: { marginTop: 8, backgroundColor: '#0a84ff', paddingHorizontal: 34, paddingVertical: 10, borderRadius: 20 },
  getBtnDone: { backgroundColor: 'rgba(255,255,255,0.25)' },
  getText: { color: '#fff', fontWeight: '900', fontSize: 16 },
  appNote: { color: 'rgba(255,255,255,0.7)', fontSize: 12 },
  rail: { position: 'absolute', right: 8, gap: 12, alignItems: 'center', width: RAIL_W },
  leftRail: { position: 'absolute', left: 14, alignItems: 'center', minWidth: RAIL_W },
  leftRailLabel: { fontSize: 11, fontWeight: '900', letterSpacing: 1, marginTop: 3, backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: 6, paddingHorizontal: 5, paddingVertical: 1, overflow: 'hidden' },
  leftRailSub: { color: '#fff', fontSize: 13, fontWeight: '900', textShadowColor: 'rgba(0,0,0,0.7)', textShadowRadius: 4 },
  edge: { position: 'absolute', left: 0, right: 0 },
  edgeV: { position: 'absolute', top: 0, bottom: 0 },
  railBtn: { alignItems: 'center' },
  railBtnDisabled: { opacity: 0.4 },
  railBadge: { position: 'absolute', top: -6, right: -4, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: '#ffd23f', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: '#1a1426' },
  railBadgeText: { color: '#1a1426', fontWeight: '900', fontSize: 11 },
  railIcon: { fontSize: 30, ...shadow },
  railCount: { color: '#fff', fontSize: 13, fontWeight: '800', marginTop: 2, ...shadow },
  bottom: { position: 'absolute', left: 0, right: RAIL_W + 8, bottom: 0, paddingHorizontal: 14, gap: 8 },
  channelRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.7)' },
  avatarText: { fontSize: 18 },
  handle: { color: '#fff', fontWeight: '800', fontSize: 15, flexShrink: 1, ...shadow },
  followBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1.5, borderColor: '#fff', borderRadius: 9, paddingHorizontal: 10, paddingVertical: 4 },
  followingBtn: { borderColor: 'rgba(255,255,255,0.5)' },
  followDisabled: { opacity: 0.45 },
  followText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  followCount: { backgroundColor: 'rgba(255,255,255,0.25)', borderRadius: 7, paddingHorizontal: 5 },
  followCountText: { color: '#fff', fontWeight: '900', fontSize: 11 },
  caption: { color: '#fff', fontSize: 14, ...shadow },
  heartPop: { position: 'absolute', alignSelf: 'center', top: '35%' },
});
