import { LinearGradient } from 'expo-linear-gradient';
import { memo, useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { TAG_MAP, TYPE_MAP } from '../game/content';
import { describeCombo, isInteractive } from '../game/engine';
import { Post } from '../game/types';
import { colors, fmt } from '../theme';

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
  onLike: () => void;
  onReport: () => void;
  onFollow: () => void;
  onSave: () => void;
}

const RARITY_COLOR = { common: 'transparent', rare: colors.gold, viral: '#ff4dd2' } as const;
const RAIL_W = 60;

function RailButton(props: { icon: string; count: number; active?: boolean; disabled: boolean; onPress: () => void; label: string; testID: string }) {
  const { icon, count, active, disabled, onPress, label, testID } = props;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[styles.railBtn, active && styles.railBtnActive, disabled && !active && styles.railBtnDisabled]}
      accessibilityLabel={`${label}, ${count} left`}
      testID={testID}
      hitSlop={4}
    >
      <Text style={styles.railIcon}>{icon}</Text>
      <Text style={styles.railCount}>{count}</Text>
    </Pressable>
  );
}

function EffectRow({ icon, label, value, highlight }: { icon: string; label: string; value?: number; highlight?: boolean }) {
  return (
    <View style={styles.effectRow}>
      <Text style={styles.effectIcon}>{icon}</Text>
      <Text style={[styles.effectLabel, highlight && { color: colors.dopamine }]}>{label}</Text>
      {value !== undefined && <Text style={[styles.effectValue, { color: value >= 0 ? colors.dopamine : colors.danger }]}>{fmt(value)} 🧠</Text>}
    </View>
  );
}

/** Full-bleed post: the post IS the screen. */
function PostCardBase(p: Props) {
  const { post, width, height, topOffset, bottomInset, counts } = p;
  const def = TYPE_MAP[post.type];
  const interactive = isInteractive(post);
  const lastTap = useRef(0);
  const heart = useRef(new Animated.Value(0)).current;
  const [heartShown, setHeartShown] = useState(false);

  const free = interactive && !post.liked && !post.reported && !post.saved;
  const canLike = free && counts.likes > 0;
  const canReport = free && counts.reports > 0;
  const canSave = free && counts.saves > 0;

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

  const isText = post.kind === 'text';

  return (
    <Pressable onPress={onTap} style={{ width, height }} testID={`post-${post.index}`}>
      <LinearGradient colors={post.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      {/* darken top & bottom so HUD and captions stay readable */}
      <LinearGradient colors={['rgba(0,0,0,0.55)', 'rgba(0,0,0,0)']} style={[styles.shade, { top: 0, height: topOffset + 70 }]} pointerEvents="none" />
      <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.6)']} style={[styles.shade, { bottom: 0, height: 220 + bottomInset }]} pointerEvents="none" />
      {post.rarity !== 'common' && <View pointerEvents="none" style={[styles.rarityFrame, { borderColor: RARITY_COLOR[post.rarity] }]} />}

      {/* Channel header */}
      <View style={[styles.header, { top: topOffset }]} pointerEvents="none">
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{post.avatar}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.handle} numberOfLines={1}>
            {interactive ? post.user : 'Sponsored'}
          </Text>
          {p.isFollowing && <Text style={styles.following}>Following ✓</Text>}
        </View>
        <View style={styles.typeChip}>
          <Text style={styles.typeChipText}>
            {def.icon} {def.label}
          </Text>
        </View>
      </View>

      {/* Asset with its effects right below it */}
      <View style={[styles.center, { paddingTop: topOffset + 50, paddingBottom: bottomInset + 110 }]} pointerEvents="none">
        {(post.rarity !== 'common' || post.boost > 1) && (
          <View style={styles.badges}>
            {post.rarity !== 'common' && (
              <View style={[styles.badge, { backgroundColor: RARITY_COLOR[post.rarity] }]}>
                <Text style={styles.badgeText}>{post.rarity === 'viral' ? '🔥 VIRAL' : '✨ RARE'}</Text>
              </View>
            )}
            {post.boost > 1 && (
              <View style={[styles.badge, { backgroundColor: colors.dopamine }]}>
                <Text style={styles.badgeText}>⚡ COMBO ×{post.boost}</Text>
              </View>
            )}
          </View>
        )}
        {isText ? (
          <View style={styles.textBubble}>
            <Text style={styles.textEmoji}>{post.emoji}</Text>
            <Text style={styles.textCaption}>{post.caption}</Text>
          </View>
        ) : (
          <Text style={styles.bigEmoji}>{post.emoji}</Text>
        )}
        <View style={[styles.effects, { maxWidth: width - RAIL_W * 2 - 16 }]} testID="effects">
          <EffectRow icon="👀" label="Seen" value={post.viewReward} />
          {interactive ? (
            <EffectRow icon={post.liked ? '❤️' : '🤍'} label={post.liked ? 'Liked' : 'Like'} value={post.likeReward} />
          ) : (
            <>
              <EffectRow icon="😴" label="Makes you sleepier" />
              <EffectRow icon="📢" label="Ad · no likes, reports, saves or follows" />
            </>
          )}
          {post.combo && <EffectRow icon="🔗" label={`On like · ${describeCombo(post.combo)}`} highlight />}
          {post.reported && <EffectRow icon="🚩" label={`Reported · less ${def.label}`} />}
          {post.saved && <EffectRow icon="🔖" label="Saved for later" />}
        </View>
      </View>

      {/* Caption + tags */}
      <View style={[styles.bottom, { paddingBottom: bottomInset + 18 }]} pointerEvents="none">
        {!isText && (
          <Text style={styles.caption} numberOfLines={2}>
            {post.caption}
          </Text>
        )}
        {post.tags.length > 0 && (
          <View style={styles.tags}>
            {post.tags.map((t) => (
              <Text key={t} style={[styles.tag, { color: TAG_MAP[t].color }]}>
                {TAG_MAP[t].label}
              </Text>
            ))}
          </View>
        )}
      </View>

      {heartShown && (
        <Animated.Text
          pointerEvents="none"
          style={[styles.heartPop, { opacity: heart, transform: [{ scale: heart.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1.2] }) }] }]}
        >
          ❤️
        </Animated.Text>
      )}

      {/* Action rail: counts only (ads get none) */}
      {interactive && (
        <View style={[styles.rail, { bottom: bottomInset + 24 }]}>
          <RailButton icon={post.liked ? '❤️' : '🤍'} count={counts.likes} active={post.liked} disabled={!canLike} onPress={like} label="Like" testID="like-button" />
          <RailButton icon="🚩" count={counts.reports} active={post.reported} disabled={!canReport} onPress={p.onReport} label="Report" testID="report-button" />
          <RailButton icon={p.isFollowing ? '✅' : '➕'} count={counts.follows} active={p.isFollowing} disabled={!p.canFollow} onPress={p.onFollow} label="Follow" testID="follow-button" />
          <RailButton icon="🔖" count={counts.saves} active={post.saved} disabled={!canSave} onPress={p.onSave} label="Save for later" testID="save-button" />
        </View>
      )}
    </Pressable>
  );
}

export const PostCard = memo(PostCardBase);

const shadow = { textShadowColor: 'rgba(0,0,0,0.6)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4 };

const styles = StyleSheet.create({
  shade: { position: 'absolute', left: 0, right: 0 },
  rarityFrame: { ...StyleSheet.absoluteFill, borderWidth: 5 },
  header: { position: 'absolute', left: 14, right: 14, flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.6)' },
  avatarText: { fontSize: 20 },
  handle: { color: '#fff', fontWeight: '800', fontSize: 15, ...shadow },
  following: { color: '#9dffb7', fontSize: 11, fontWeight: '800', ...shadow },
  typeChip: { backgroundColor: 'rgba(0,0,0,0.35)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  typeChipText: { color: '#fff', fontWeight: '700', fontSize: 12 },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, gap: 10 },
  badges: { flexDirection: 'row', gap: 8 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  badgeText: { color: '#1a1a1a', fontWeight: '900', fontSize: 12, letterSpacing: 0.5 },
  bigEmoji: { fontSize: 128 },
  textBubble: { backgroundColor: 'rgba(0,0,0,0.3)', padding: 18, borderRadius: 20, alignItems: 'center', maxWidth: 300 },
  textEmoji: { fontSize: 44, marginBottom: 8 },
  textCaption: { color: '#fff', fontSize: 22, fontWeight: '800', textAlign: 'center', ...shadow },
  effects: { alignSelf: 'center', minWidth: 200, backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8, gap: 4 },
  effectRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  effectIcon: { fontSize: 15, width: 20, textAlign: 'center' },
  effectLabel: { color: 'rgba(255,255,255,0.85)', flexShrink: 1, flexGrow: 1, fontSize: 13, fontWeight: '600' },
  effectValue: { fontWeight: '900', fontSize: 14, fontVariant: ['tabular-nums'] },
  bottom: { position: 'absolute', left: 0, right: RAIL_W + 16, bottom: 0, paddingHorizontal: 16, gap: 6 },
  caption: { color: '#fff', fontSize: 15, lineHeight: 20, ...shadow },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tag: { fontWeight: '800', fontSize: 13, ...shadow },
  heartPop: { position: 'absolute', alignSelf: 'center', top: '35%', fontSize: 110 },
  rail: { position: 'absolute', right: 10, gap: 12, alignItems: 'center', width: RAIL_W },
  railBtn: { alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.35)', borderRadius: 26, paddingVertical: 6, width: 54 },
  railBtnActive: { backgroundColor: 'rgba(255,255,255,0.3)' },
  railBtnDisabled: { opacity: 0.4 },
  railIcon: { fontSize: 24 },
  railCount: { color: '#fff', fontSize: 13, fontWeight: '800', ...shadow },
});
