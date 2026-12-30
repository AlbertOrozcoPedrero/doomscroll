/** A volume, from 0 (off) to LEVELS: tap it or drag along it. It ticks at every level */
import { useRef } from 'react';
import { PanResponder, Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { haptic } from '../haptics';
import type { SoundName } from '../sound';
import { LEVELS } from '../state/feel';
import { tr } from '../i18n';
import { FONT, INK } from './AnimeText';
import { S, stickerSm } from './Sticker';

const WIDTH = 150;
/** what the row needs beside it: the screen's edges, its name and its number */
const REST = 216;
const KNOB = 24;

/** `says`: its sound at every level (null: none) */
export function VolumeSlider({ label, value, onChange, says, testID }: { label: string; value: number; onChange: (level: number) => void; says: SoundName | null; testID?: string }) {
  const { width: W } = useWindowDimensions();
  const width = Math.min(WIDTH, W - REST);
  const now = useRef({ value, onChange, says, width });
  now.current = { value, onChange, says, width };
  const to = (level: number) => {
    const next = Math.max(0, Math.min(LEVELS, level));
    if (next === now.current.value) return;
    now.current.value = next;
    now.current.onChange(next);
    haptic('over', now.current.says);
  };
  const at = (x: number) => to(Math.round(((x - KNOB / 2) / (now.current.width - KNOB)) * LEVELS));
  // where it is on the screen: measured at each touch (null: not yet)
  const box = useRef<React.ComponentRef<typeof View>>(null);
  const left = useRef<number | null>(null);
  // (kept here: a quick tap is over, and its gesture emptied, before the measure comes back)
  const finger = useRef(0);
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      // (the list it's in doesn't take the finger)
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (_, g) => {
        left.current = null;
        finger.current = g.x0;
        box.current?.measureInWindow((x) => {
          left.current = x;
          at(finger.current - x);
        });
      },
      onPanResponderMove: (_, g) => {
        finger.current = g.moveX;
        if (left.current !== null) at(g.moveX - left.current);
      },
    }),
  ).current;
  const x = (value / LEVELS) * (width - KNOB);
  return (
    <View style={s.row}>
      <View
        {...pan.panHandlers}
        ref={box}
        collapsable={false}
        style={[s.touch, { width }]}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ min: 0, max: LEVELS, now: value }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => to(now.current.value + (e.nativeEvent.actionName === 'increment' ? 1 : -1))}
        testID={testID}
      >
        <View style={[stickerSm, s.track]} pointerEvents="none">
          <View style={[s.fill, { width: value ? x + KNOB / 2 : 0 }]} />
        </View>
        <View style={[stickerSm, s.knob, { left: x }]} pointerEvents="none" />
      </View>
      <Text style={s.level} testID={testID && `${testID}-level`}>{value || tr('Off')}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  // (on the web a drag would select the texts)
  touch: { height: 40, justifyContent: 'center', ...(Platform.OS === 'web' ? ({ userSelect: 'none' } as object) : {}) },
  track: { height: 16, borderRadius: 8, backgroundColor: INK, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: S.pink },
  knob: { position: 'absolute', width: KNOB, height: KNOB, borderRadius: KNOB / 2, backgroundColor: '#fff' },
  level: { width: 26, textAlign: 'right', color: '#fff', fontFamily: FONT.black, fontSize: 15, lineHeight: 21, fontVariant: ['tabular-nums'] },
});
