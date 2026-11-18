import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { APP_MAP } from '../game/apps';
import { FRIEND_MAP } from '../game/friends';
import { colors } from '../theme';
import { AppIcon, AppsDock } from './AppsDock';
import { FriendAvatar, FriendsRow } from './Friends';

const RARITY_COLOR = { common: colors.textDim, uncommon: '#5ec8ff', rare: '#ffcc33' } as const;

function SectionHeader({ title, count, slots, expanded, onToggle, testID }: { title: string; count: number; slots: number; expanded: boolean; onToggle: () => void; testID: string }) {
  return (
    <View style={styles.header}>
      <Text style={styles.title}>
        {title} <Text style={styles.count}>{count}/{slots}</Text>
      </Text>
      <Pressable onPress={onToggle} style={styles.toggle} testID={testID} hitSlop={6}>
        <Text style={styles.toggleText}>{expanded ? '▴ Quick view' : '▾ Details'}</Text>
      </Pressable>
    </View>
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
  width: number;
  sellValue?: (id: string) => number;
  onReorder: (order: string[]) => void;
  /** Omit to hide (e.g. during the night) */
  onUninstall?: (id: string) => void;
  help?: string;
}

export function AppsSection({ apps, slots, width, sellValue, onReorder, onUninstall, help }: AppsProps) {
  const [expanded, setExpanded] = useState(true);
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= apps.length) return;
    const next = apps.slice();
    [next[i], next[j]] = [next[j], next[i]];
    onReorder(next);
  };
  return (
    <View style={styles.section} testID="apps-section">
      <SectionHeader title="📲 Apps" count={apps.length} slots={slots} expanded={expanded} onToggle={() => setExpanded(!expanded)} testID="toggle-apps" />
      <Text style={styles.help}>{help ?? 'They apply in order, top → bottom (1 → 5). Put flat bonuses (+) before multipliers (×). Get new ones from promoted posts in your feed.'}</Text>
      {apps.length === 0 ? (
        <Empty slots={slots} text="No apps installed yet" />
      ) : expanded ? (
        <View style={{ gap: 8 }}>
          {apps.map((id, i) => {
            const a = APP_MAP[id];
            return (
              <View key={id} style={styles.row} testID={`app-row-${id}`}>
                <Text style={styles.slot}>{i + 1}</Text>
                <AppIcon id={id} size={48} showName={false} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>
                    {a.name} <Text style={[styles.rarity, { color: RARITY_COLOR[a.rarity] }]}>{a.rarity.toUpperCase()}</Text>
                  </Text>
                  <Text style={styles.desc}>{a.description}</Text>
                </View>
                <View style={styles.actions}>
                  <View style={styles.arrows}>
                    <Pressable onPress={() => move(i, -1)} disabled={i === 0} style={[styles.arrow, i === 0 && styles.disabled]} testID={`app-up-${id}`}>
                      <Text style={styles.arrowText}>▲</Text>
                    </Pressable>
                    <Pressable onPress={() => move(i, 1)} disabled={i === apps.length - 1} style={[styles.arrow, i === apps.length - 1 && styles.disabled]} testID={`app-down-${id}`}>
                      <Text style={styles.arrowText}>▼</Text>
                    </Pressable>
                  </View>
                  {onUninstall && sellValue && (
                    <Pressable onPress={() => onUninstall(id)} testID={`uninstall-${id}`}>
                      <Text style={styles.remove}>Uninstall +{sellValue(id)}🧠</Text>
                    </Pressable>
                  )}
                </View>
              </View>
            );
          })}
        </View>
      ) : (
        <AppsDock apps={apps} slots={slots} width={width} onReorder={onReorder} />
      )}
    </View>
  );
}

// ---------------- Friends ----------------
interface FriendsProps {
  friends: string[];
  slots: number;
  width: number;
  unfriendValue?: (id: string) => number;
  /** Omit to hide (e.g. during the night) */
  onUnfriend?: (id: string) => void;
  help?: string;
}

export function FriendsSection({ friends, slots, width, unfriendValue, onUnfriend, help }: FriendsProps) {
  const [expanded, setExpanded] = useState(true);
  return (
    <View style={styles.section} testID="friends-section">
      <SectionHeader title="🫂 Friends" count={friends.length} slots={slots} expanded={expanded} onToggle={() => setExpanded(!expanded)} testID="toggle-friends" />
      <Text style={styles.help}>{help ?? "Their perks are always on. Order doesn't matter. Make new friends with Friend Request packs."}</Text>
      {friends.length === 0 ? (
        <Empty slots={slots} text="No friends yet 🥲" />
      ) : expanded ? (
        <View style={{ gap: 8 }}>
          {friends.map((id) => {
            const f = FRIEND_MAP[id];
            return (
              <View key={id} style={styles.row} testID={`friend-row-${id}`}>
                <FriendAvatar id={id} size={44} showName={false} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>
                    {f.name} <Text style={styles.sub}>{f.title}</Text>
                  </Text>
                  <Text style={styles.desc}>{f.description}</Text>
                </View>
                {onUnfriend && unfriendValue && (
                  <Pressable onPress={() => onUnfriend(id)} testID={`unfriend-${id}`}>
                    <Text style={styles.remove}>Unfriend +{unfriendValue(id)}🧠</Text>
                  </Pressable>
                )}
              </View>
            );
          })}
        </View>
      ) : (
        <FriendsRow friends={friends} slots={slots} width={width} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  title: { color: colors.text, fontWeight: '900', fontSize: 18 },
  count: { color: colors.textDim, fontWeight: '700', fontSize: 15 },
  toggle: { backgroundColor: colors.surface, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
  toggleText: { color: colors.textDim, fontWeight: '800', fontSize: 12 },
  help: { color: colors.textDim, fontSize: 12, lineHeight: 17 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface, borderRadius: 16, padding: 10 },
  slot: { color: colors.textDim, fontWeight: '900', width: 12, textAlign: 'center' },
  name: { color: colors.text, fontWeight: '900', fontSize: 15 },
  rarity: { fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  sub: { color: colors.textDim, fontWeight: '600', fontSize: 12 },
  desc: { color: colors.text, fontSize: 13, marginTop: 2 },
  actions: { alignItems: 'flex-end', gap: 6 },
  arrows: { flexDirection: 'row', gap: 4 },
  arrow: { backgroundColor: colors.surface2, borderRadius: 8, width: 28, height: 26, alignItems: 'center', justifyContent: 'center' },
  arrowText: { color: '#fff', fontSize: 11 },
  disabled: { opacity: 0.3 },
  remove: { color: colors.danger, fontSize: 11, fontWeight: '800' },
  emptyBox: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, alignItems: 'center', borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.border },
  emptyText: { color: colors.text, fontWeight: '700' },
  emptySub: { color: colors.textDim, fontSize: 12, marginTop: 2 },
});
