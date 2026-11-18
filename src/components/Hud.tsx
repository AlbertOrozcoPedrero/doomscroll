import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MatchChip } from './Chips';
import { NightState } from '../game/types';
import { colors } from '../theme';

export type NightTab = 'foryou' | 'friends' | 'apps';

/** Height the HUD occupies below the safe-area top inset. */
export const HUD_HEIGHT = 96;

function Battery({ pct }: { pct: number }) {
  const low = pct <= 20;
  const fill = low ? colors.batteryLow : '#ffffff';
  return (
    <View style={styles.batteryRow} testID="hud-battery">
      <Text style={[styles.batteryPct, low && { color: colors.batteryLow }]}>{Math.max(0, Math.round(pct))}%</Text>
      <View style={styles.batteryBody}>
        <View style={[styles.batteryFill, { width: `${Math.max(0, Math.min(100, pct))}%`, backgroundColor: fill }]} />
      </View>
      <View style={styles.batteryCap} />
    </View>
  );
}

interface Props {
  night: NightState;
  topInset: number;
  onOpenSaved: () => void;
  tab: NightTab;
  friendsCount: number;
  appsCount: number;
  onTab: (tab: NightTab) => void;
}

export function Hud({ night, topInset, onOpenSaved, tab, onTab, friendsCount, appsCount }: Props) {
  const met = night.earned >= night.target;
  const batteryPct = (night.battery / night.batteryMax) * 100;
  return (
    <View style={[styles.wrap, { paddingTop: topInset + 4 }]} pointerEvents="box-none">
      {/* Phone-style status bar: dopamine left, battery right */}
      <View style={styles.statusRow} pointerEvents="none">
        {/* 🧠 dopamine / target */}
        <View style={styles.leftRow}>
          <Text style={styles.earned} testID="hud-earned">
            🧠 {night.earned}
          </Text>
          <Text style={[styles.target, met && styles.targetMet]} testID="hud-target">
            / {night.target}
            {met ? ' ✓' : ''}
          </Text>
        </View>
        <Battery pct={batteryPct} />
      </View>

      {/* Sleepiness */}
      <View style={styles.sleepRow} pointerEvents="none" testID="hud-sleep">
        <Text style={styles.sleepIcon}>😴</Text>
        <View style={styles.sleepTrack}>
          <View style={[styles.sleepFill, { width: `${night.sleepiness}%` }]} />
        </View>
      </View>

      {/* Instagram-style tabs */}
      <View style={styles.tabs} pointerEvents="box-none">
        <Pressable onPress={() => onTab('foryou')} hitSlop={8} testID="tab-foryou">
          <Text style={[styles.tab, tab === 'foryou' && styles.tabActive]}>DoomScroll</Text>
        </Pressable>
        <Pressable onPress={() => onTab('friends')} hitSlop={8} testID="tab-friends">
          <View style={styles.friendsTab}>
            <Text style={[styles.tab, tab === 'friends' && styles.tabActive]}>Friends</Text>
            <View style={styles.countBadge}>
              <Text style={styles.countText}>{friendsCount}</Text>
            </View>
          </View>
        </Pressable>
        <Pressable onPress={() => onTab('apps')} hitSlop={8} testID="tab-apps">
          <View style={styles.friendsTab}>
            <Text style={[styles.tab, tab === 'apps' && styles.tabActive]}>Apps</Text>
            <View style={styles.countBadge}>
              <Text style={styles.countText}>{appsCount}</Text>
            </View>
          </View>
        </Pressable>
      </View>

      {/* Active combos + saved tray */}
      <View style={styles.chips} pointerEvents="box-none">
        {night.activeCombos.map((c) => (
          <View key={c.key} style={styles.comboChip} pointerEvents="none">
            <Text style={styles.comboText}>🔗</Text>
            <MatchChip match={c.match} small />
            <Text style={styles.comboText}>
              ×{c.mult} · {c.remaining} left
            </Text>
          </View>
        ))}
        {night.saved.length > 0 && (
          <Pressable onPress={onOpenSaved} style={styles.savedChip} testID="open-saved">
            <Text style={styles.savedText}>🔖 Saved {night.saved.length}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 18 },
  statusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 22 },
  leftRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  target: { color: 'rgba(255,255,255,0.75)', fontWeight: '800', fontSize: 14 },
  targetMet: { color: '#3ddc84' },
  earned: { color: colors.dopamine, fontWeight: '900', fontSize: 16, fontVariant: ['tabular-nums'] },
  batteryRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  batteryPct: { color: '#fff', fontWeight: '700', fontSize: 14, fontVariant: ['tabular-nums'] },
  batteryBody: { width: 26, height: 13, borderRadius: 4, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.7)', padding: 1.5 },
  batteryFill: { height: '100%', borderRadius: 2 },
  batteryCap: { width: 2, height: 5, borderRadius: 1, backgroundColor: 'rgba(255,255,255,0.7)', marginLeft: -3 },
  sleepRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  sleepIcon: { fontSize: 12 },
  sleepTrack: { flex: 1, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.15)', overflow: 'hidden' },
  sleepFill: { height: '100%', backgroundColor: colors.sleep },
  tabs: { flexDirection: 'row', justifyContent: 'center', gap: 18, marginTop: 6 },
  tab: { color: 'rgba(255,255,255,0.6)', fontSize: 16, fontWeight: '800', textShadowColor: 'rgba(0,0,0,0.5)', textShadowRadius: 3 },
  friendsTab: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  countBadge: { minWidth: 18, height: 18, borderRadius: 9, backgroundColor: 'rgba(255,255,255,0.25)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  countText: { color: '#fff', fontWeight: '900', fontSize: 11 },
  tabActive: { color: '#fff', textDecorationLine: 'underline' },
  chips: { flexDirection: 'row', flexWrap: 'nowrap', gap: 6, marginTop: 6, height: 24, overflow: 'hidden' },
  comboChip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(0,0,0,0.45)', borderColor: colors.dopamine, borderWidth: 1, borderRadius: 10, paddingHorizontal: 6 },
  comboText: { color: colors.dopamine, fontSize: 11, fontWeight: '800' },
  savedChip: { backgroundColor: colors.surface2, borderRadius: 10, paddingHorizontal: 8, justifyContent: 'center' },
  savedText: { color: '#fff', fontSize: 11, fontWeight: '800' },
});
