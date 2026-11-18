import { useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';
import { AppDetails } from './AppDetails';
import { AppsDock } from './AppsDock';

interface Props {
  y: Animated.Value | Animated.AnimatedInterpolation<number>;
  width: number;
  height: number;
  topInset: number;
  apps: string[];
  slots: number;
  onReorder: (order: string[]) => void;
  onClose: () => void;
}

/** Pulled down from the top of the feed, like a phone's home screen. */
export function AppsDrawer({ y, width, height, topInset, apps, slots, onReorder, onClose }: Props) {
  const [selected, setSelected] = useState<string | null>(null);
  return (
    <Animated.View style={[styles.root, { height, transform: [{ translateY: y }] }]} testID="apps-drawer">
      <View style={[styles.inner, { paddingTop: topInset + 18 }]}>
        <Text style={styles.title}>📱 Your apps</Text>
        <Text style={styles.sub}>They apply left → right, so put flat bonuses (+) before multipliers (×).</Text>
        <View style={{ marginTop: 18 }}>
          <AppsDock apps={apps} slots={slots} width={width - 32} onReorder={onReorder} onPressApp={(id) => setSelected(id === selected ? null : id)} selected={selected} />
        </View>
        {selected && apps.includes(selected) && (
          <View style={{ marginTop: 10 }}>
            <AppDetails id={selected} position={apps.indexOf(selected)} />
          </View>
        )}
      </View>
      <Pressable style={styles.close} onPress={onClose} testID="close-drawer">
        <View style={styles.grabber} />
        <Text style={styles.closeText}>Back to the feed</Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { position: 'absolute', left: 0, right: 0, top: 0, backgroundColor: 'rgba(14,12,30,0.97)' },
  inner: { flex: 1, paddingHorizontal: 16 },
  title: { color: colors.text, fontSize: 26, fontWeight: '900' },
  sub: { color: colors.textDim, marginTop: 4 },
  close: { alignItems: 'center', paddingVertical: 22, gap: 8 },
  grabber: { width: 44, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.4)' },
  closeText: { color: colors.textDim, fontWeight: '700' },
});
