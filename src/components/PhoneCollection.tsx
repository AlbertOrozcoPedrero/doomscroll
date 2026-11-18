import { Pressable, StyleSheet, Text, View } from 'react-native';
import { APP_MAP } from '../game/apps';
import { FRIEND_MAP } from '../game/friends';
import { colors } from '../theme';
import { AppIcon } from './AppsDock';
import { DraggableList } from './DraggableList';
import { FriendAvatar } from './Friends';

/**
 * Apps / Friends as vertical lists: picture on the left, effect on the right, ≡ to drag.
 * (The horizontal "quick view" dock lives in AppsDock / FriendsRow; it's unused for now.)
 */

const RARITY_COLOR = { common: colors.textDim, uncommon: '#5ec8ff', rare: '#ffcc33' } as const;
const ROW_H = 78;

function Header({ title, count, slots }: { title: string; count: number; slots: number }) {
  return (
    <Text style={styles.title}>
      {title} <Text style={styles.count}>{count}/{slots}</Text>
    </Text>
  );
}

function Empty({ slots, text }: { slots: number; text: string }) {
  return (
    <View style={styles.emptyBox}>
      <Text style={styles.emptyText}>{text}</Text>
      <Text style={styles.emptySub}>{slots} free slots</Text>
    </View>
  );
}

// ---------------- Apps ----------------
interface AppsProps {
  apps: string[];
  slots: number;
  width?: number;
  sellValue?: (id: string) => number;
  onReorder: (order: string[]) => void;
  /** Omit to hide (e.g. during the night) */
  onUninstall?: (id: string) => void;
  onDragStateChange?: (dragging: boolean) => void;
  help?: string;
}

export function AppsSection({ apps, slots, sellValue, onReorder, onUninstall, onDragStateChange, help }: AppsProps) {
  return (
    <View style={styles.section} testID="apps-section">
      <Header title="📲 Apps" count={apps.length} slots={slots} />
      <Text style={styles.help}>{help ?? 'They apply in order, top → bottom. Put flat bonuses (+) before multipliers (×). Drag ≡ to reorder. New apps come from promoted posts in your feed.'}</Text>
      {apps.length === 0 ? (
        <Empty slots={slots} text="No apps installed yet" />
      ) : (
        <DraggableList
          items={apps}
          rowHeight={ROW_H}
          onReorder={onReorder}
          onDragStateChange={onDragStateChange}
          testID="apps-list"
          renderRow={(id, i, handle, dragging) => {
            const a = APP_MAP[id];
            return (
              <View style={[styles.row, dragging && styles.rowDragging]} testID={`app-row-${id}`}>
                <Text style={styles.slot}>{i + 1}</Text>
                <AppIcon id={id} size={46} showName={false} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.name} numberOfLines={1}>
                    {a.name} <Text style={[styles.rarity, { color: RARITY_COLOR[a.rarity] }]}>{a.rarity.toUpperCase()}</Text>
                  </Text>
                  <Text style={styles.desc} numberOfLines={2}>
                    {a.description}
                  </Text>
                  {onUninstall && sellValue && (
                    <Pressable onPress={() => onUninstall(id)} testID={`uninstall-${id}`} hitSlop={6}>
                      <Text style={styles.remove}>Uninstall · +{sellValue(id)} 🧠</Text>
                    </Pressable>
                  )}
                </View>
                {handle}
              </View>
            );
          }}
        />
      )}
    </View>
  );
}

// ---------------- Friends ----------------
interface FriendsProps {
  friends: string[];
  slots: number;
  width?: number;
  unfriendValue?: (id: string) => number;
  onReorder?: (order: string[]) => void;
  /** Omit to hide (e.g. during the night) */
  onUnfriend?: (id: string) => void;
  onDragStateChange?: (dragging: boolean) => void;
  help?: string;
}

export function FriendsSection({ friends, slots, unfriendValue, onReorder, onUnfriend, onDragStateChange, help }: FriendsProps) {
  return (
    <View style={styles.section} testID="friends-section">
      <Header title="🫂 Friends" count={friends.length} slots={slots} />
      <Text style={styles.help}>{help ?? "Their perks are always on. Make new friends with Friend Request packs."}</Text>
      {friends.length === 0 ? (
        <Empty slots={slots} text="No friends yet 🥲" />
      ) : (
        <DraggableList
          items={friends}
          rowHeight={ROW_H}
          onReorder={onReorder ?? (() => {})}
          onDragStateChange={onDragStateChange}
          testID="friends-list"
          renderRow={(id, _i, handle, dragging) => {
            const f = FRIEND_MAP[id];
            return (
              <View style={[styles.row, dragging && styles.rowDragging]} testID={`friend-row-${id}`}>
                <FriendAvatar id={id} size={42} showName={false} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.name} numberOfLines={1}>
                    {f.name} <Text style={styles.sub}>{f.title}</Text>
                  </Text>
                  <Text style={styles.desc} numberOfLines={2}>
                    {f.description}
                  </Text>
                  {onUnfriend && unfriendValue && (
                    <Pressable onPress={() => onUnfriend(id)} testID={`unfriend-${id}`} hitSlop={6}>
                      <Text style={styles.remove}>Unfriend · +{unfriendValue(id)} 🧠</Text>
                    </Pressable>
                  )}
                </View>
                {onReorder ? handle : null}
              </View>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8, marginTop: 8 },
  title: { color: colors.text, fontWeight: '900', fontSize: 18 },
  count: { color: colors.textDim, fontWeight: '700', fontSize: 15 },
  help: { color: colors.textDim, fontSize: 12, lineHeight: 17, marginBottom: 2 },
  row: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface, borderRadius: 16, paddingLeft: 10, paddingRight: 4 },
  rowDragging: { backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.accent2 },
  slot: { color: colors.textDim, fontWeight: '900', width: 12, textAlign: 'center' },
  name: { color: colors.text, fontWeight: '900', fontSize: 15 },
  rarity: { fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  sub: { color: colors.textDim, fontWeight: '600', fontSize: 12 },
  desc: { color: colors.text, fontSize: 13, marginTop: 1 },
  remove: { color: colors.danger, fontSize: 11, fontWeight: '800', marginTop: 3 },
  emptyBox: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, alignItems: 'center', borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.border },
  emptyText: { color: colors.text, fontWeight: '700' },
  emptySub: { color: colors.textDim, fontSize: 12, marginTop: 2 },
});
