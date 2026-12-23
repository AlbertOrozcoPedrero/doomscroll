/**
 * What a girl says (the cash out's chibi): her words in a burst ("BOOM!"-style, spikes all round, no tail), up and to
 * the right of her. It pops in as she lands.
 */
import { useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { FONT } from './AnimeText';

const INK = '#1a1030';
/** room past the words for the outline, and how far its spikes stick out */
const PAD = 7;
const SPIKE = 17;
/** how square the burst's body is (2: an ellipse) */
const N = 2.4;

/** how far the burst reaches past a w × h box of words, sideways and up/down (spikes included) */
export function burstReach(w: number, h: number) {
  const grow = 2 ** (1 / N);
  return { x: Math.ceil((w / 2) * (grow - 1) + PAD + SPIKE), y: Math.ceil((h / 2) * (grow - 1) + PAD + SPIKE) };
}

/**
 * The burst around a w × h box of words at (x0, y0): a rounded body just big enough to hold the box, and spikes
 * evenly spaced along its outline (every other point pushed out along the outline's normal).
 */
export function burstPath(x0: number, y0: number, w: number, h: number) {
  const cx = x0 + w / 2;
  const cy = y0 + h / 2;
  const grow = 2 ** (1 / N);
  const a = (w / 2) * grow + PAD;
  const b = (h / 2) * grow + PAD;
  // the curve, densely, then evenly spaced along its length (so the spikes are even on the long sides too)
  const dense: { x: number; y: number }[] = [];
  for (let i = 0; i < 720; i++) {
    const t = (i / 720) * Math.PI * 2;
    const c = Math.cos(t);
    const si = Math.sin(t);
    dense.push({ x: cx + a * Math.sign(c) * Math.abs(c) ** (2 / N), y: cy + b * Math.sign(si) * Math.abs(si) ** (2 / N) });
  }
  const len = [0];
  for (let i = 1; i <= dense.length; i++) {
    const p = dense[i % dense.length];
    const q = dense[i - 1];
    len.push(len[i - 1] + Math.hypot(p.x - q.x, p.y - q.y));
  }
  const perim = len[len.length - 1];
  const M = 2 * Math.max(9, Math.round(perim / 56));
  const out: string[] = [];
  for (let j = 0, i = 0; j < M; j++) {
    const at = (j / M) * perim;
    while (len[i + 1] < at) i++;
    const p = dense[i];
    const ux = (p.x - cx) / a;
    const uy = (p.y - cy) / b;
    const nx = (Math.sign(ux) * Math.abs(ux) ** (N - 1)) / a;
    const ny = (Math.sign(uy) * Math.abs(uy) ** (N - 1)) / b;
    const nl = Math.hypot(nx, ny) || 1;
    const k = j % 2 ? SPIKE : 0;
    out.push(`${(p.x + (nx / nl) * k).toFixed(1)},${(p.y + (ny / nl) * k).toFixed(1)}`);
  }
  return `M${out.join('L')}Z`;
}

export function SpeechBubble({ text, shout, v, left, bottom, maxWidth, testID }: { text: string; shout: boolean; v: Animated.Value; left: number; bottom: number; maxWidth: number; testID?: string }) {
  // the words' box, once laid out (the burst is drawn around it)
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  const reach = burstReach(box?.w ?? 150, box?.h ?? 44);
  const W = (box?.w ?? 0) + reach.x * 2;
  const H = (box?.h ?? 0) + reach.y * 2;
  // it pops in after her (the spring that brings her in), fades in faster
  const scale = v.interpolate({ inputRange: [0.45, 1], outputRange: [0.4, 1] });
  const opacity = v.interpolate({ inputRange: [0.45, 0.6], outputRange: [0, 1], extrapolate: 'clamp' });
  return (
    <Animated.View pointerEvents="none" style={[s.wrap, { left, bottom, maxWidth, paddingHorizontal: reach.x, paddingVertical: reach.y, opacity, transform: [{ scale }, { rotate: '-4deg' }] }]}>
      {box && (
        <Svg width={W} height={H} style={StyleSheet.absoluteFill}>
          {/* its shadow, a little down-right (a sticker, like her), then the burst */}
          <Path d={burstPath(reach.x + 4, reach.y + 5, box.w, box.h)} fill="rgba(0,0,0,0.35)" />
          <Path d={burstPath(reach.x, reach.y, box.w, box.h)} fill="#fff" stroke={INK} strokeWidth={3.5} strokeLinejoin="round" />
        </Svg>
      )}
      <View onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        <Text style={[s.text, shout && s.shout]} testID={testID}>
          {text}
        </Text>
      </View>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  wrap: { position: 'absolute', zIndex: 211 },
  text: { color: INK, fontFamily: FONT.black, fontSize: 17, lineHeight: 22, textAlign: 'center' },
  shout: { fontSize: 19, lineHeight: 24 },
});
