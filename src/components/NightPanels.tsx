import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { colors } from '../theme';
import { AppsSection, FriendsSection } from './PhoneCollection';

/**
 * Night-time Friends / Apps tabs (like Instagram's Reels → Friends). They sit under the HUD,
 * so the status bar, sleep bar and tabs stay put, and they reuse the My phone list UI.
 */
export function FriendsPanel({ friends, slots, width, topOffset, onReorder }: { friends: string[]; slots: number; width: number; topOffset: number; onReorder: (order: string[]) => void }) {
  const [dragging, setDragging] = useState(false);
  return (
    <View style={[StyleSheet.absoluteFill, styles.panel, { paddingTop: topOffset }]} testID="friends-panel">
      <ScrollView scrollEnabled={!dragging} contentContainerStyle={styles.content}>
        <FriendsSection
          friends={friends}
          slots={slots}
          width={width - 32}
          onReorder={onReorder}
          onDragStateChange={setDragging}
          help="Their perks are always on. Drag ≡ to rearrange. Get more friends in the morning shop."
        />
      </ScrollView>
    </View>
  );
}

export function AppsPanel({ apps, slots, width, topOffset, onReorder }: { apps: string[]; slots: number; width: number; topOffset: number; onReorder: (order: string[]) => void }) {
  const [dragging, setDragging] = useState(false);
  return (
    <View style={[StyleSheet.absoluteFill, styles.panel, { paddingTop: topOffset }]} testID="apps-panel">
      <ScrollView scrollEnabled={!dragging} contentContainerStyle={styles.content}>
        <AppsSection apps={apps} slots={slots} width={width - 32} onReorder={onReorder} onDragStateChange={setDragging} help="They apply top → bottom. Drag ≡ to reorder; it takes effect on the next post." />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { backgroundColor: 'rgba(11,11,18,0.98)' },
  content: { paddingHorizontal: 16, paddingBottom: 40 },
  _unused: { color: colors.text },
});
