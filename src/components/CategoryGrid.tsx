/**
 * Seen / liked / shared by category, as a grid of tiles (tonight or the whole run).
 * The top category of each column glows gold: that's what "most seen / liked / shared" effects will read.
 */
import { StyleSheet, Text, View } from 'react-native';
import { TYPES_DISPLAY } from '../game/content';
import { TypeId } from '../game/types';
import { getBalance } from '../game/balance';
import { colors, short } from '../theme';
import { Icon, ICON_COLOR, IconName, TypeIcon } from './Icons';

type Counts = Partial<Record<TypeId, number>>;

// the Shared column only with the Share feature on (balance → features)
const STATS: { key: 'seen' | 'liked' | 'shared'; icon: IconName }[] = [
  { key: 'seen', icon: 'eye' },
  { key: 'liked', icon: 'heart' },
  ...(getBalance().features.share ? [{ key: 'shared' as const, icon: 'share' as IconName }] : []),
];

/** The category with the most of a stat (null when it's all zero or a tie for first). */
export function topCategory(c: Counts): TypeId | null {
  const e = (Object.entries(c) as [TypeId, number][]).filter(([, n]) => n > 0).sort((a, z) => z[1] - a[1]);
  if (!e.length || (e[1] && e[1][1] === e[0][1])) return null;
  return e[0][0];
}

export function CategoryGrid({ seen = {}, liked = {}, shared = {}, testID }: { seen?: Counts; liked?: Counts; shared?: Counts; testID?: string }) {
  const data = { seen, liked, shared };
  const top = { seen: topCategory(seen), liked: topCategory(liked), shared: topCategory(shared) };
  return (
    <View style={styles.grid} testID={testID}>
      {TYPES_DISPLAY.map((t) => {
        const any = STATS.some((s) => (data[s.key][t.id] ?? 0) > 0);
        return (
          <View key={t.id} style={[styles.tile, !any && { opacity: 0.4 }]} testID={testID ? `${testID}-${t.id}` : undefined}>
            <View style={[styles.head, { backgroundColor: t.colors[0][1] }]}>
              <TypeIcon type={t.id} size={18} strokeWidth={2.2} />
            </View>
            {STATS.map((s) => {
              const n = data[s.key][t.id] ?? 0;
              const best = top[s.key] === t.id;
              return (
                <View key={s.key} style={[styles.stat, best && styles.best]}>
                  <Icon name={s.icon} size={11} color={ICON_COLOR[s.icon]} fill={s.icon === 'heart' ? ICON_COLOR.heart : undefined} strokeWidth={2.4} shadow={false} />
                  <Text style={[styles.n, best && { color: colors.gold }]}>{short(n)}</Text>
                </View>
              );
            })}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tile: { width: '23.5%', backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 10, padding: 5, gap: 2, alignItems: 'stretch' },
  head: { alignSelf: 'center', width: 30, height: 30, borderRadius: 9, alignItems: 'center', justifyContent: 'center', marginBottom: 2 },
  stat: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4, borderRadius: 6 },
  best: { backgroundColor: 'rgba(255,204,51,0.14)' },
  n: { color: colors.text, fontWeight: '800', fontSize: 12 },
});
