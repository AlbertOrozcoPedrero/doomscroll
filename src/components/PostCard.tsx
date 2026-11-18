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
  hint?: string;
  onLike: () => void;
  onReport: () => void;
  onFollow: () => void;
  onSave: () => void;
}

const RARITY_BORDER = { common: colors.border, rare: colors.gold, viral: '#ff4dd2' } as const;

function RailButton({
  icon,
  count,
  active,
  disabled,
  onPress,
  label,
  testID,
}: {
  icon: string;
  count: number;
  active?: boolean;
  disabled: boolean;
  onPress: () => void;
  label: string;
  testID: string;
}) {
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
      <Text style={[styles.effectLabel, highlight && { color: colors.dopamine }]} numberOfLines={2}>
        {label}
      </Text>
      {value !== undefined && (
        <Text style={[styles.effectValue, { color: value >= 0 ? colors.dopamine : colors.danger }]}>{fmt(value)} 🧠</Text>
      )}
    </View>
  );
}

function PostCardBase(p: Props) {
  const { post, width, height, topOffset, bottomInset, counts } = p;
  const def = TYPE_MAP[post.type];
  const lastTap = useRef(0);
  const heart = useRef(new Animated.Value(0)).current;
  const [heartShown, setHeartShown] = useState(false);

  const interactive = isInteractive(post);
  const canLike = interactive && !post.liked && !post.reported && !post.saved && counts.likes > 0;
  const canReport = interactive && !post.liked && !post.reported && !post.saved && counts.reports > 0;
  const canSave = interactive && !post.liked && !post.reported && !post.saved && counts.saves > 0;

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

  const onImageTap = () => {
    const now = Date.now();
    if (now - lastTap.current < 300) {
      like();
      lastTap.current = 0;
    } else lastTap.current = now;
  };

  const isText = post.kind === 'text';

  return (
    <View style={{ width, height, backgroundColor: colors.bg }} testID={`post-${post.index}`}>
      <View
        style={[
          styles.frame,
          { top: topOffset, bottom: bottomInset + 10, borderColor: RARITY_BORDER[post.rarity] },
          post.rarity !== 'common' && styles.frameGlow,
        ]}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{post.avatar}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.handle} numberOfLines={1}>
              {post.type === 'ads' ? 'Sponsored' : post.user}
            </Text>
            {p.isFollowing && <Text style={styles.following}>Following ✓</Text>}
          </View>
          <View style={styles.typeChip}>
            <Text style={styles.typeChipText}>
              {def.icon} {def.label}
            </Text>
          </View>
        </View>

        {/* Image */}
        <Pressable onPress={onImageTap} style={styles.imageWrap} testID="post-image">
          <LinearGradient colors={post.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          <View style={styles.imageCenter} pointerEvents="none">
            {isText ? (
              <View style={styles.textBubble}>
                <Text style={styles.textEmoji}>{post.emoji}</Text>
                <Text style={styles.textCaption}>{post.caption}</Text>
              </View>
            ) : (
              <Text style={styles.bigEmoji}>{post.emoji}</Text>
            )}
            {post.kind === 'video' && (
              <View style={styles.playPill}>
                <Text style={styles.playText}>▶︎ 0:{10 + (post.index % 49)}</Text>
              </View>
            )}
          </View>
          {post.rarity !== 'common' && (
            <View style={[styles.rarityTag, { backgroundColor: RARITY_BORDER[post.rarity] }]} pointerEvents="none">
              <Text style={styles.rarityText}>{post.rarity === 'viral' ? '🔥 VIRAL' : '✨ RARE'}</Text>
            </View>
          )}
          {post.boost > 1 && (
            <View style={styles.boostTag} pointerEvents="none">
              <Text style={styles.boostText}>⚡ COMBO ×{post.boost}</Text>
            </View>
          )}
          {p.hint && (
            <View style={styles.hint} pointerEvents="none">
              <Text style={styles.hintText}>{p.hint}</Text>
            </View>
          )}
          {heartShown && (
            <Animated.Text
              pointerEvents="none"
              style={[
                styles.heartPop,
                { opacity: heart, transform: [{ scale: heart.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1.2] }) }] },
              ]}
            >
              ❤️
            </Animated.Text>
          )}

          {/* Action rail: counts only (ads get none) */}
          {interactive && (
          <View style={styles.rail}>
            <RailButton icon={post.liked ? '❤️' : '🤍'} count={counts.likes} active={post.liked} disabled={!canLike} onPress={like} label="Like" testID="like-button" />
            <RailButton icon="🚩" count={counts.reports} active={post.reported} disabled={!canReport} onPress={p.onReport} label="Report" testID="report-button" />
            <RailButton icon={p.isFollowing ? '✅' : '➕'} count={counts.follows} active={p.isFollowing} disabled={!p.canFollow} onPress={p.onFollow} label="Follow" testID="follow-button" />
            <RailButton icon="🔖" count={counts.saves} active={post.saved} disabled={!canSave} onPress={p.onSave} label="Save for later" testID="save-button" />
          </View>
          )}
        </Pressable>

        {/* Body: caption, tags, effects */}
        <View style={styles.body}>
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
          <View style={styles.effects} testID="effects">
            <EffectRow icon="👀" label="Seen" value={post.viewReward} />
            {interactive ? (
              <EffectRow icon={post.liked ? '❤️' : '🤍'} label={post.liked ? 'Liked' : 'Like'} value={post.likeReward} />
            ) : (
              <>
                <EffectRow icon="😴" label="Makes you sleepier" />
                <EffectRow icon="📢" label="Ad · can't be liked, reported, saved or followed" />
              </>
            )}
            {post.combo && <EffectRow icon="🔗" label={`On like · ${describeCombo(post.combo)}`} highlight />}
            {post.reported && <EffectRow icon="🚩" label={`Reported · less ${def.label}`} />}
            {post.saved && <EffectRow icon="🔖" label="Saved · like it later from the tray" />}
          </View>
        </View>
      </View>
    </View>
  );
}

export const PostCard = memo(PostCardBase);

const shadow = { textShadowColor: 'rgba(0,0,0,0.55)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4 };

const styles = StyleSheet.create({
  frame: {
    position: 'absolute',
    left: 10,
    right: 10,
    borderRadius: 22,
    borderWidth: 2,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  frameGlow: { shadowColor: '#ffcc33', shadowOpacity: 0.6, shadowRadius: 12, shadowOffset: { width: 0, height: 0 } },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10, gap: 10 },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 20 },
  handle: { color: colors.text, fontWeight: '800', fontSize: 15 },
  following: { color: colors.battery, fontSize: 11, fontWeight: '700' },
  typeChip: { backgroundColor: colors.surface2, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  typeChipText: { color: colors.text, fontWeight: '700', fontSize: 12 },
  imageWrap: { flex: 1, overflow: 'hidden' },
  imageCenter: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, paddingRight: 70 },
  bigEmoji: { fontSize: 120 },
  playPill: { marginTop: 10, backgroundColor: 'rgba(0,0,0,0.4)', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12 },
  playText: { color: '#fff', fontWeight: '700' },
  textBubble: { backgroundColor: 'rgba(0,0,0,0.35)', padding: 18, borderRadius: 20, alignItems: 'center', maxWidth: 300 },
  textEmoji: { fontSize: 44, marginBottom: 8 },
  textCaption: { color: '#fff', fontSize: 22, fontWeight: '800', textAlign: 'center', ...shadow },
  rarityTag: { position: 'absolute', top: 10, left: 10, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  rarityText: { color: '#1a1a1a', fontWeight: '900', fontSize: 12, letterSpacing: 1 },
  boostTag: { position: 'absolute', top: 10, alignSelf: 'center', backgroundColor: colors.dopamine, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 10 },
  boostText: { color: '#1a1a1a', fontWeight: '900', fontSize: 13 },
  hint: { position: 'absolute', bottom: 10, left: 10, right: 76, backgroundColor: 'rgba(0,0,0,0.7)', padding: 10, borderRadius: 12 },
  hintText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  heartPop: { position: 'absolute', alignSelf: 'center', top: '35%', fontSize: 110 },
  rail: { position: 'absolute', right: 8, bottom: 10, gap: 10, alignItems: 'center' },
  railBtn: { alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: 24, paddingVertical: 6, width: 52 },
  railBtnActive: { backgroundColor: 'rgba(255,255,255,0.25)' },
  railBtnDisabled: { opacity: 0.4 },
  railIcon: { fontSize: 24 },
  railCount: { color: '#fff', fontSize: 13, fontWeight: '800', ...shadow },
  body: { paddingHorizontal: 12, paddingTop: 10, paddingBottom: 12, gap: 6 },
  caption: { color: colors.text, fontSize: 15, lineHeight: 20 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tag: { fontWeight: '800', fontSize: 13 },
  effects: { backgroundColor: colors.surface2, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 8, gap: 4, marginTop: 2 },
  effectRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  effectIcon: { fontSize: 15, width: 20, textAlign: 'center' },
  effectLabel: { color: colors.textDim, flex: 1, fontSize: 13, fontWeight: '600' },
  effectValue: { fontWeight: '900', fontSize: 14, fontVariant: ['tabular-nums'] },
});
