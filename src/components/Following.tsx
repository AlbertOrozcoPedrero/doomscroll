import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { TagChip, TypeChip } from './Chips';
import { FollowedAccount } from '../game/types';
import { colors } from '../theme';

/** One followed account: avatar, handle, and the exact category + tags it always posts with. */
export function FollowedRow({ account }: { account: FollowedAccount }) {
  return (
    <View style={styles.row} testID={`followed-${account.id}`}>
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{account.avatar}</Text>
      </View>
      <View style={{ flex: 1, gap: 5 }}>
        <Text style={styles.handle} numberOfLines={1}>
          {account.user}
        </Text>
        <View style={styles.chips}>
          <TypeChip type={account.type} small />
          {account.tags.map((t) => (
            <TagChip key={t} tag={t} small />
          ))}
        </View>
      </View>
    </View>
  );
}

export function FollowingList({ accounts, slots }: { accounts: FollowedAccount[]; slots: number }) {
  return (
    <View style={{ gap: 10 }}>
      <Text style={styles.title}>
        Following {accounts.length}/{slots}
      </Text>
      {accounts.length === 0 ? (
        <Text style={styles.help}>Nobody yet. Tap Follow on a post you like.</Text>
      ) : (
        accounts.map((a) => <FollowedRow key={a.id} account={a} />)
      )}
    </View>
  );
}

/** Night-time Following tab, under the HUD like Friends / Apps. */
export function FollowingPanel({ accounts, slots, topOffset }: { accounts: FollowedAccount[]; slots: number; topOffset: number }) {
  return (
    <View style={[StyleSheet.absoluteFill, styles.panel, { paddingTop: topOffset }]} testID="following-panel">
      <ScrollView contentContainerStyle={styles.content}>
        <FollowingList accounts={accounts} slots={slots} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { backgroundColor: 'rgba(11,11,18,0.98)' },
  content: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 40 },
  title: { color: colors.text, fontWeight: '900', fontSize: 17 },
  help: { color: colors.textDim, fontSize: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderRadius: 14, padding: 10 },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.7)' },
  avatarText: { fontSize: 22 },
  handle: { color: colors.text, fontWeight: '800', fontSize: 15 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
});
