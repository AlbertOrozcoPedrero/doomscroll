import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet } from 'react-native';
import Svg, { Defs, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

/**
 * Drowsy vignette: dark at the edges, fading to clear toward the center.
 * It pulses like heavy blinking, stronger above `veryAt`.
 */
export function DrowsyOverlay({ width, height, sleepiness, at, veryAt }: { width: number; height: number; sleepiness: number; at: number; veryAt: number }) {
  const level = sleepiness >= veryAt ? 2 : sleepiness >= at ? 1 : 0;
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!level) return;
    const half = level === 2 ? 900 : 1300;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: half, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: half, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [level, pulse]);

  if (!level) return null;
  // Kept subtle: a soft breathing shadow at the edges, a bit stronger above `veryAt`.
  const opacity = pulse.interpolate({ inputRange: [0, 1], outputRange: level === 2 ? [0.3, 0.65] : [0.1, 0.4] });
  const clear = level === 2 ? 0.45 : 0.6; // radius where darkening starts
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity }]} testID={`drowsy-${level}`}>
      <Svg width={width} height={height}>
        <Defs>
          <RadialGradient id="drowsy" cx="50%" cy="50%" rx="70%" ry="62%" fx="50%" fy="50%">
            <Stop offset={String(clear)} stopColor="#000" stopOpacity="0" />
            <Stop offset="0.85" stopColor="#000" stopOpacity={level === 2 ? '0.6' : '0.45'} />
            <Stop offset="1" stopColor="#000" stopOpacity={level === 2 ? '0.75' : '0.6'} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width={width} height={height} fill="url(#drowsy)" />
      </Svg>
    </Animated.View>
  );
}

/** Almond-shaped opening; everything outside is black. openness 1 = fully open, 0 = closed. */
function eyePath(W: number, H: number, openness: number, grow = 0) {
  const cy = H / 2;
  const h = Math.max(0, openness * H * 0.72 + grow);
  const x0 = -W * 0.6;
  const x1 = W * 1.6;
  const cx = W / 2;
  // outer rect (clockwise) + almond hole; evenodd leaves the almond transparent
  return `M${-10} ${-10} H${W + 10} V${H + 10} H${-10} Z M${x0} ${cy} Q${cx} ${cy - 2 * h} ${x1} ${cy} Q${cx} ${cy + 2 * h} ${x0} ${cy} Z`;
}

export function Eyelids({ width, height, openness }: { width: number; height: number; openness: Animated.Value }) {
  const [o, setO] = useState(1);
  useEffect(() => {
    const id = openness.addListener(({ value }) => setO(value));
    return () => openness.removeListener(id);
  }, [openness]);
  if (o >= 0.999) return null;
  return (
    <Svg pointerEvents="none" width={width} height={height} style={StyleSheet.absoluteFill}>
      {/* soft lash shadow */}
      <Path d={eyePath(width, height, o, -height * 0.04)} fill="#000" fillOpacity={0.35} fillRule="evenodd" />
      <Path d={eyePath(width, height, o)} fill="#000" fillRule="evenodd" />
    </Svg>
  );
}
