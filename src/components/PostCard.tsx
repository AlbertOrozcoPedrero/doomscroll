import { LinearGradient } from 'expo-linear-gradient';
import { memo, useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { APP_MAP } from '../game/apps';
import { TAG_MAP, TYPE_MAP } from '../game/content';
import { describeCombo, isInteractive } from '../game/engine';
import { Post } from '../game/types';
import { colors, fmt } from '../theme';
import { AppIcon } from './AppsDock';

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
  appInstalled?: boolean;
  onLike: () => void;
  onReport: () => void;
  onFollow: () => void;
  onSave: () => void;
  onInstall?: () => void;
}

const RARITY_COLOR = { common: 'transparent', rare: colors.gold, viral: '#ff4dd2' } as const;
const APP_RARITY = { common: colors.textDim, uncommon: '#5ec8ff', rare: '#ffcc33' } as const;
const RAIL_W = 58;

function RailButton(props: { icon: string; count: number; active?: boolean; disabled: boolean; onPress: () => void; label: string; testID: string }) {
  const { icon, count, active, disabled, onPress, label, testID } = props;
  return (
    <Pressable onPress={onPress} disabled={disabled} style={[styles.railBtn, disabled && !active && styles.railBtnDisabled]} accessibilityLabel={`${label}, ${count} left`} testID={testID} hitSlop={6}>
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

/** Full-screen post, Instagram Reels layout. */
function PostCardBase(p: Props) {
  const { post, width, height, topOffset, bottomInset, counts } = p;
  const def = TYPE_MAP[post.type];
  const interactive = isInteractive(post);
  const app = post.appAd ? APP_MAP[post.appAd] : null;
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

  const isText = post.kind === 'text' && !app;

  return (
    <Pressable onPress={onTap} style={{ width, height }} testID={`post-${post.index}`}>
      <LinearGradient colors={post.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <LinearGradient colors={['rgba(0,0,0,0.55)', 'rgba(0,0,0,0)']} style={[styles.shade, { top: 0, height: topOffset + 40 }]} pointerEvents="none" />
      <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.65)']} style={[styles.shade, { bottom: 0, height: 200 + bottomInset }]} pointerEvents="none" />
      {post.rarity !== 'common' && <View pointerEvents="none" style={[styles.rarityFrame, { borderColor: RARITY_COLOR[post.rarity] }]} />}

      {/* Asset + its effects right below it */}
      <View style={[styles.center, { paddingTop: topOffset + 10, paddingBottom: bottomInset + 120 }]} pointerEvents="box-none">
        {(post.rarity !== 'common' || post.boost > 1) && (
          <View style={styles.badges} pointerEvents="none">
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

        {app ? (
          <View style={styles.appAd} testID="app-ad">
            <AppIcon id={app.id} size={104} showName={false} />
            <Text style={styles.appName}>{app.name}</Text>
            <Text style={[styles.appRarity, { color: APP_RARITY[app.rarity] }]}>{app.rarity.toUpperCase()} APP</Text>
            <Text style={styles.appDesc}>{app.description}</Text>
            <Pressable
              onPress={p.onInstall}
              disabled={p.appInstalled}
              style={[styles.getBtn, p.appInstalled && styles.getBtnDone]}
              testID="install-app"
            >
              <Text style={styles.getText}>{p.appInstalled ? '✓ Installed' : 'GET'}</Text>
            </Pressable>
            <Text style={styles.appNote}>{p.appInstalled ? 'Now in your dock: pull down to see it' : 'Installing plays a short ad'}</Text>
          </View>
        ) : isText ? (
          <View style={styles.textBubble} pointerEvents="none">
            <Text style={styles.textEmoji}>{post.emoji}</Text>
            <Text style={styles.textCaption}>{post.caption}</Text>
          </View>
        ) : (
          <Text style={styles.bigEmoji} pointerEvents="none">
            {post.emoji}
          </Text>
        )}

        {!app && (
          <View style={[styles.effects, { maxWidth: width - RAIL_W * 2 - 8 }]} pointerEvents="none" testID="effects">
            <View style={styles.metaRow}>
              <Text style={styles.typeText}>
                {def.icon} {def.label}
              </Text>
              {post.tags.map((t) => (
                <Text key={t} style={[styles.tag, { color: TAG_MAP[t].color }]}>
                  {TAG_MAP[t].label}
                </Text>
              ))}
            </View>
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
        )}
      </View>

      {/* Right column: like, report, save (counts left) */}
      {interactive && (
        <View style={[styles.rail, { bottom: bottomInset + 96 }]}>
          <RailButton icon={post.liked ? '❤️' : '🤍'} count={counts.likes} active={post.liked} disabled={!canLike} onPress={like} label="Like" testID="like-button" />
          <RailButton icon={post.reported ? '🚫' : '🚩'} count={counts.reports} active={post.reported} disabled={!canReport} onPress={p.onReport} label="Report" testID="report-button" />
          <RailButton icon="🔖" count={counts.saves} active={post.saved} disabled={!canSave} onPress={p.onSave} label="Save for later" testID="save-button" />
        </View>
      )}

      {/* Bottom: avatar + channel + Follow, then a one-line description */}
      <View style={[styles.bottom, { paddingBottom: bottomInset + 16 }]} pointerEvents="box-none">
        <View style={styles.channelRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{post.avatar}</Text>
          </View>
          <Text style={styles.handle} numberOfLines={1}>
            {interactive ? post.user : post.appAd ? 'Sponsored · App' : 'Sponsored'}
          </Text>
          {interactive &&
            (p.isFollowing ? (
              <View style={[styles.followBtn, styles.followingBtn]}>
                <Text style={styles.followText}>Following</Text>
              </View>
            ) : (
              <Pressable onPress={p.onFollow} disabled={!p.canFollow} style={[styles.followBtn, !p.canFollow && styles.followDisabled]} testID="follow-button">
                <Text style={styles.followText}>Follow</Text>
                <View style={styles.followCount}>
                  <Text style={styles.followCountText}>{counts.follows}</Text>
                </View>
              </Pressable>
            ))}
        </View>
        <Text style={styles.caption} numberOfLines={1}>
          {post.caption}
        </Text>
      </View>

      {heartShown && (
        <Animated.Text
          pointerEvents="none"
          style={[styles.heartPop, { opacity: heart, transform: [{ scale: heart.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1.2] }) }] }]}
        >
          ❤️
        </Animated.Text>
      )}
    </Pressable>
  );
}

export const PostCard = memo(PostCardBase);

const shadow = { textShadowColor: 'rgba(0,0,0,0.6)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4 };

const styles = StyleSheet.create({
  shade: { position: 'absolute', left: 0, right: 0 },
  rarityFrame: { ...StyleSheet.absoluteFill, borderWidth: 5 },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, gap: 10 },
  badges: { flexDirection: 'row', gap: 8 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  badgeText: { color: '#1a1a1a', fontWeight: '900', fontSize: 12, letterSpacing: 0.5 },
  bigEmoji: { fontSize: 128 },
  textBubble: { backgroundColor: 'rgba(0,0,0,0.3)', padding: 18, borderRadius: 20, alignItems: 'center', maxWidth: 300 },
  textEmoji: { fontSize: 44, marginBottom: 8 },
  textCaption: { color: '#fff', fontSize: 22, fontWeight: '800', textAlign: 'center', ...shadow },
  effects: { alignSelf: 'center', minWidth: 210, backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8, gap: 4 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8, rowGap: 2, marginBottom: 2 },
  typeText: { color: '#fff', fontWeight: '800', fontSize: 12 },
  tag: { fontWeight: '800', fontSize: 12 },
  effectRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  effectIcon: { fontSize: 15, width: 20, textAlign: 'center' },
  effectLabel: { color: 'rgba(255,255,255,0.85)', flexShrink: 1, flexGrow: 1, fontSize: 13, fontWeight: '600' },
  effectValue: { fontWeight: '900', fontSize: 14, fontVariant: ['tabular-nums'] },
  appAd: { alignItems: 'center', gap: 6, backgroundColor: 'rgba(0,0,0,0.35)', padding: 20, borderRadius: 26, maxWidth: 300 },
  appName: { color: '#fff', fontSize: 26, fontWeight: '900', marginTop: 6 },
  appRarity: { fontSize: 11, fontWeight: '900', letterSpacing: 1.5 },
  appDesc: { color: '#fff', fontSize: 15, textAlign: 'center' },
  getBtn: { marginTop: 8, backgroundColor: '#0a84ff', paddingHorizontal: 34, paddingVertical: 10, borderRadius: 20 },
  getBtnDone: { backgroundColor: 'rgba(255,255,255,0.25)' },
  getText: { color: '#fff', fontWeight: '900', fontSize: 16 },
  appNote: { color: 'rgba(255,255,255,0.7)', fontSize: 12 },
  rail: { position: 'absolute', right: 8, gap: 16, alignItems: 'center', width: RAIL_W },
  railBtn: { alignItems: 'center' },
  railBtnDisabled: { opacity: 0.4 },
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
  heartPop: { position: 'absolute', alignSelf: 'center', top: '35%', fontSize: 110 },
});
