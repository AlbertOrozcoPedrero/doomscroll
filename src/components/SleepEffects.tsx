import { useEffect, useState } from 'react';
import { Animated, StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';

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
