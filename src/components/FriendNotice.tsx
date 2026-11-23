/**
 * What friends did outside a night (in the shop, a pack, the morning, a skip, unfriending): one toast at a
 * time at the top ("[avatar] The Dreamer · Trending Pack"), and an item they gave flies into the bag.
 * Notices queue in the save (`friendNotices`) and are dismissed once shown. `paused`: wait (a pack is
 * being opened, the morning animation plays) so the toast never hides under another animation.
 */
import { useEffect, useRef } from 'react';
import { Animated, Platform, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FRIEND_MAP } from '../game/friends';
import { useRunStore } from '../state/runStore';
import { colors } from '../theme';
import { RichText } from './Chips';
import { flyItem } from './ItemFly';

const ND = Platform.OS !== 'web';
/** How long a toast stays */
export const NOTICE_MS = 2200;

export function FriendNoticeLayer({ paused = false }: { paused?: boolean }) {
  const notice = useRunStore((s) => s.save?.friendNotices?.[0] ?? null);
  const insets = useSafeAreaInsets();
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!notice || paused) return;
    a.setValue(0);
    Animated.timing(a, { toValue: 1, duration: 220, useNativeDriver: ND }).start();
    if (notice.item) flyItem(notice.item, null, 250);
    const t = setTimeout(() => {
      Animated.timing(a, { toValue: 0, duration: 200, useNativeDriver: ND }).start(() => useRunStore.getState().dismissNotice(notice.id));
    }, NOTICE_MS);
    return () => clearTimeout(t);
  }, [notice?.id, paused]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!notice || paused) return null;
  const f = FRIEND_MAP[notice.friend];
  const ty = a.interpolate({ inputRange: [0, 1], outputRange: [-20, 0] });
  return (
    <View pointerEvents="none" style={[styles.wrap, { top: insets.top + 10 }]}>
      <Animated.View style={[styles.toast, { opacity: a, transform: [{ translateY: ty }] }]} testID="friend-notice">
        <Text style={styles.avatar}>{f?.avatar ?? ''}</Text>
        <View style={{ flexShrink: 1 }}>
          <Text style={styles.name} numberOfLines={1}>
            {f?.title ?? notice.friend}
          </Text>
          <RichText text={notice.text} size={13} color={colors.textDim} />
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: 50, elevation: 50 },
  toast: { flexDirection: 'row', alignItems: 'center', gap: 10, maxWidth: 340, backgroundColor: colors.surface2, borderColor: colors.border, borderWidth: 1, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10 },
  avatar: { fontSize: 26 },
  name: { color: '#fff', fontWeight: '900', fontSize: 14 },
});
