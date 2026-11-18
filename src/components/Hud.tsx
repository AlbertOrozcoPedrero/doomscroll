import { StyleSheet, Text, View } from 'react-native';
import { clockLabel } from '../game/engine';
import { NightState } from '../game/types';
import { colors } from '../theme';

interface Props {
  night: NightState;
  topInset: number;
}

function Bar({ value, color, label, testID }: { value: number; color: string; label: string; testID?: string }) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <View style={styles.barWrap} testID={testID}>
      <Text style={styles.barLabel}>{label}</Text>
      <View style={styles.barTrack}>
        <View style={[styles.barFill, { width: `${pct}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

export function Hud({ night, topInset }: Props) {
  const batteryPct = (night.battery / night.batteryMax) * 100;
  return (
    <View style={[styles.wrap, { paddingTop: topInset + 6 }]} pointerEvents="none">
      <View style={styles.row}>
        <Text style={styles.clock}>{clockLabel(night.minutes)}</Text>
        <Text style={styles.day}>Night {night.day}</Text>
        <Text style={styles.earned} testID="hud-earned">
          🧠 {night.earned}
        </Text>
      </View>
      <View style={styles.row}>
        <Bar
          label={`🔋 ${Math.max(0, Math.round(batteryPct))}%`}
          value={batteryPct}
          color={batteryPct < 20 ? colors.batteryLow : colors.battery}
          testID="hud-battery"
        />
        <Bar label={`😴 ${Math.round(night.sleepiness)}`} value={night.sleepiness} color={colors.sleep} testID="hud-sleep" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 14,
    paddingBottom: 10,
    backgroundColor: 'rgba(0,0,0,0.35)',
    gap: 6,
  },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  clock: { color: '#fff', fontWeight: '800', fontSize: 16, fontVariant: ['tabular-nums'] },
  day: { color: colors.textDim, fontWeight: '600' },
  earned: { color: colors.dopamine, fontWeight: '900', fontSize: 18, fontVariant: ['tabular-nums'] },
  barWrap: { flex: 1 },
  barLabel: { color: '#fff', fontSize: 11, fontWeight: '700', marginBottom: 2 },
  barTrack: { height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.2)', overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 3 },
});
