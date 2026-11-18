import { LinearGradient } from 'expo-linear-gradient';
import { memo, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { categoryLabel } from '../game/engine';
import { Post } from '../game/types';
import { colors, fmt } from '../theme';

interface Props {
  post: Post;
  height: number;
  likesLeft: number;
  reportsLeft: number;
  bottomInset: number;
  onLike: () => void;
  onReport: () => void;
}

function PostCardBase({ post, height, likesLeft, reportsLeft, bottomInset, onLike, onReport }: Props) {
  const lastTap = useRef(0);
  const handleTap = () => {
    const now = Date.now();
    if (now - lastTap.current < 300) onLike();
    lastTap.current = now;
  };

  const canLike = post.seen && !post.liked && !post.reported && likesLeft > 0;
  const canReport = !post.liked && !post.reported && reportsLeft > 0;
  const isText = post.kind === 'text';

  return (
    <Pressable onPress={handleTap} style={{ height }} testID={`post-${post.id}`}>
      <LinearGradient colors={post.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      {post.rarity !== 'common' && (
        <View
          pointerEvents="none"
          style={[styles.rarityFrame, { borderColor: post.rarity === 'viral' ? '#ff4dd2' : colors.gold }]}
        />
      )}

      <View style={styles.center} pointerEvents="none">
        {isText ? (
          <View style={styles.textBubble}>
            <Text style={styles.textEmoji}>{post.emoji}</Text>
            <Text style={styles.textCaption}>{post.caption}</Text>
          </View>
        ) : (
          <>
            <Text style={styles.bigEmoji}>{post.emoji}</Text>
            {post.kind === 'video' && (
              <View style={styles.playPill}>
                <Text style={styles.playText}>▶︎ 0:{(10 + (post.caption.length % 49)).toString()}</Text>
              </View>
            )}
          </>
        )}
        {post.rarity !== 'common' && (
          <View style={[styles.rarityTag, { backgroundColor: post.rarity === 'viral' ? '#ff4dd2' : colors.gold }]}>
            <Text style={styles.rarityText}>{post.rarity === 'viral' ? '🔥 VIRAL ×5' : '✨ RARE ×2'}</Text>
          </View>
        )}
      </View>

      {/* Right action rail */}
      <View style={[styles.rail, { bottom: 120 + bottomInset }]}>
        <Pressable
          onPress={onLike}
          disabled={!canLike}
          style={[styles.railBtn, !canLike && !post.liked && styles.railBtnDisabled]}
          accessibilityLabel={`Like, ${likesLeft} likes left`}
          testID="like-button"
        >
          <Text style={styles.railIcon}>{post.liked ? '❤️' : '🤍'}</Text>
          <Text style={[styles.railReward, { color: post.likeReward >= 0 ? colors.dopamine : colors.danger }]}>
            {fmt(post.likeReward)}
          </Text>
          <Text style={styles.railCount}>{likesLeft} left</Text>
        </Pressable>
        <Pressable
          onPress={onReport}
          disabled={!canReport}
          style={[styles.railBtn, !canReport && !post.reported && styles.railBtnDisabled]}
          accessibilityLabel={`Report, ${reportsLeft} reports left`}
          testID="report-button"
        >
          <Text style={styles.railIcon}>{post.reported ? '🚫' : '🚩'}</Text>
          <Text style={styles.railCount}>{reportsLeft} left</Text>
        </Pressable>
      </View>

      {/* Bottom info */}
      <View style={[styles.bottom, { paddingBottom: 24 + bottomInset }]} pointerEvents="none">
        <View style={styles.chipsRow}>
          <View style={styles.chip}>
            <Text style={styles.chipText}>{categoryLabel(post.category)}</Text>
          </View>
          <View style={[styles.chip, { backgroundColor: post.viewReward >= 0 ? 'rgba(0,0,0,0.45)' : 'rgba(120,0,0,0.6)' }]}>
            <Text style={styles.chipText}>👀 {fmt(post.viewReward)} 🧠</Text>
          </View>
        </View>
        <Text style={styles.user}>{post.user}</Text>
        {!isText && <Text style={styles.caption}>{post.caption}</Text>}
        {post.reported && <Text style={styles.reported}>Reported · you'll see less {categoryLabel(post.category)}</Text>}
      </View>
    </Pressable>
  );
}

export const PostCard = memo(PostCardBase);

const shadow = { textShadowColor: 'rgba(0,0,0,0.55)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4 };

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
  bigEmoji: { fontSize: 140 },
  playPill: {
    marginTop: 12,
    backgroundColor: 'rgba(0,0,0,0.4)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  playText: { color: '#fff', fontWeight: '700' },
  textBubble: {
    backgroundColor: 'rgba(0,0,0,0.35)',
    padding: 24,
    borderRadius: 24,
    alignItems: 'center',
    maxWidth: 340,
  },
  textEmoji: { fontSize: 56, marginBottom: 12 },
  textCaption: { color: '#fff', fontSize: 26, fontWeight: '800', textAlign: 'center', ...shadow },
  rarityFrame: { ...StyleSheet.absoluteFill, borderWidth: 6, borderRadius: 4 },
  rarityTag: { marginTop: 16, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 14 },
  rarityText: { color: '#1a1a1a', fontWeight: '900', letterSpacing: 1 },
  rail: { position: 'absolute', right: 10, alignItems: 'center', gap: 18 },
  railBtn: {
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.35)',
    borderRadius: 28,
    paddingVertical: 10,
    width: 64,
  },
  railBtnDisabled: { opacity: 0.45 },
  railIcon: { fontSize: 32 },
  railReward: { fontWeight: '900', fontSize: 15, ...shadow },
  railCount: { color: '#fff', fontSize: 11, fontWeight: '600', ...shadow },
  bottom: { position: 'absolute', left: 0, right: 84, bottom: 0, paddingHorizontal: 16 },
  chipsRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  chip: { backgroundColor: 'rgba(0,0,0,0.45)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  chipText: { color: '#fff', fontWeight: '700', fontSize: 12 },
  user: { color: '#fff', fontWeight: '800', fontSize: 16, ...shadow },
  caption: { color: '#fff', fontSize: 15, marginTop: 4, ...shadow },
  reported: { color: '#ffd0d0', marginTop: 6, fontWeight: '700', ...shadow },
});
