import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { colors } from '../theme';
import { AppsSection, FriendsSection } from './PhoneCollection';

/**
 * Night-time Friends / Apps tabs (like Instagram's Reels → Friends). They sit under the HUD,
 * so the status bar, sleep bar and tabs stay put, and they reuse the My phone list UI.
 */
export function FriendsPanel({ friends, slots, width, topOffset, onReorder, onUnfriend, unfriendValue }: { friends: string[]; slots: number; width: number; topOffset: number; onReorder: (order: string[]) => void; onUnfriend?: (id: string) => void; unfriendValue?: (id: string) => number }) {
  const [dragging, setDragging] = useState(false);
  return (
    <View style={[StyleSheet.absoluteFill, styles.panel, { paddingTop: topOffset }]} testID="friends-panel">
      <ScrollView scrollEnabled={!dragging} contentContainerStyle={styles.content}>
        <FriendsSection
          friends={friends}
          slots={slots}
          width={width - 32}
          onReorder={onReorder}
          onUnfriend={onUnfriend}
          unfriendValue={unfriendValue}
          onDragStateChange={setDragging}
          help="Their effects are always on. Drag ≡ to rearrange; Remove gives some 👑 clout back. Get more friends in the morning shop."
        />
      </ScrollView>
    </View>
  );
}

export function AppsPanel({ apps, slots, width, topOffset, onReorder, onUninstall, sellValue }: { apps: string[]; slots: number; width: number; topOffset: number; onReorder: (order: string[]) => void; onUninstall?: (id: string) => void; sellValue?: (id: string) => number }) {
  const [dragging, setDragging] = useState(false);
  return (
    <View style={[StyleSheet.absoluteFill, styles.panel, { paddingTop: topOffset }]} testID="apps-panel">
      <ScrollView scrollEnabled={!dragging} contentContainerStyle={styles.content}>
        <AppsSection
          apps={apps}
          slots={slots}
          width={width - 32}
          onReorder={onReorder}
          onUninstall={onUninstall}
          sellValue={sellValue}
          onDragStateChange={setDragging}
          help="They apply top → bottom. Drag ≡ to reorder, swipe ← to uninstall; changes count from the next post."
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { backgroundColor: 'rgba(11,11,18,0.98)' },
  content: { paddingHorizontal: 16, paddingBottom: 40 },
  _unused: { color: colors.text },
});
