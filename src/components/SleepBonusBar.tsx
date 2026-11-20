/**
 * The "go to sleep" bonus, shown on the sleep bar itself: four quarters, each labelled with its
 * bonus (+5% … +20% 🧠); the quarter you're in is lit, and the face sits where you are now.
 */
import { StyleSheet, Text, View } from 'react-native';
import { Icon, IconText } from './Icons';
import { sleepFace } from './Hud';
import type { Balance } from '../game/balance';
import { colors } from '../theme';

export function SleepBonusBar({ sleepiness, b }: { sleepiness: number; b: Balance }) {
  const tiers = b.night.goSleepBonus;
  const at = Math.min(100, Math.max(0, sleepiness));
  return (
    <View style={styles.wrap} testID="sleep-bonus-bar">
      <View style={styles.trackWrap}>
        <View style={styles.track}>
          {tiers.map((t, i) => {
            const from = i ? tiers[i - 1].below : 0;
            const on = at >= from && at < t.below;
            return <View key={i} style={[styles.seg, on && styles.segOn, i > 0 && styles.segGap]} />;
          })}
          <View pointerEvents="none" style={[styles.fill, { width: `${at}%` }]} />
        </View>
        <View pointerEvents="none" style={[styles.face, { left: `${at}%` }]}>
          <Icon name={sleepFace(at)} size={16} color="#fff" />
        </View>
      </View>
      <View style={styles.labels}>
        {tiers.map((t, i) => {
          const from = i ? tiers[i - 1].below : 0;
          const on = at >= from && at < t.below;
          return (
            <View key={i} style={styles.label}>
              <IconText style={[styles.labelText, on && styles.labelOn]}>{`+${Math.round(t.pct * 100)}% 🧠`}</IconText>
            </View>
          );
        })}
      </View>
      <Text style={styles.note}>Fall asleep and you get nothing.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6, marginVertical: 4 },
  trackWrap: { height: 24, justifyContent: 'center', marginHorizontal: 4 },
  track: { height: 10, borderRadius: 5, flexDirection: 'row', overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.08)' },
  seg: { flex: 1, backgroundColor: 'rgba(255,255,255,0.12)' },
  segOn: { backgroundColor: 'rgba(255,210,63,0.35)' },
  segGap: { borderLeftWidth: 2, borderLeftColor: colors.surface },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: colors.sleep, opacity: 0.55 },
  face: { position: 'absolute', top: 0, width: 24, height: 24, marginLeft: -12, borderRadius: 12, backgroundColor: '#2b3561', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: colors.sleep },
  labels: { flexDirection: 'row' },
  label: { flex: 1, alignItems: 'center' },
  labelText: { color: colors.textDim, fontSize: 12, fontWeight: '700' },
  labelOn: { color: colors.dopamine, fontWeight: '900', fontSize: 13 },
  note: { color: colors.textDim, fontSize: 12, textAlign: 'center' },
});
