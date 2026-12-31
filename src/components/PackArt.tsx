import { useEffect, useRef } from 'react';
import { Glyph } from './Icons';
import { Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';
import Svg, { ClipPath, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { PackDef, PackKind } from '../game/shop';
import { tr } from '../i18n';

/** A booster pack (a won minigame's prize): its colour is what's inside. */
const KIND_STYLE: Record<PackKind, { from: string; to: string; label: string }> = {
  phone: { from: '#55b6ff', to: '#2b3a9e', label: tr('Subscriptions') },
  category: { from: '#4fe39a', to: '#11806a', label: tr('Boost') },
};

/** The glow around it */
export const PACK_GLOW = '#ffcf3a';

/** Soft pulsing glow behind the pack (stacked translucent layers = a fake blur). */
export function Aura({ color, width, height }: { color: string; width: number; height: number }) {
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: Platform.OS !== 'web' }),
        Animated.timing(pulse, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: Platform.OS !== 'web' }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  const opacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] });
  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.04] });
  const layers = [
    { pad: 9, o: 0.14 },
    { pad: 6, o: 0.2 },
    { pad: 3.5, o: 0.32 },
    { pad: 1.5, o: 0.5 },
  ];
  return (
    <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width, height, opacity, transform: [{ scale }] }}>
      {layers.map((l, i) => (
        <View
          key={i}
          style={{
            position: 'absolute',
            left: -l.pad,
            right: -l.pad,
            top: height * 0.12 - l.pad,
            bottom: height * 0.03 - l.pad,
            borderRadius: 6 + l.pad * 1.5,
            backgroundColor: color,
            opacity: l.o,
          }}
        />
      ))}
      {/* real blur where supported (iOS shadow / web box-shadow) */}
      <View style={{ position: 'absolute', left: 2, right: 2, top: height * 0.14, bottom: height * 0.05, borderRadius: 8, backgroundColor: color, opacity: 0.35, shadowColor: color, shadowOpacity: 1, shadowRadius: 14, shadowOffset: { width: 0, height: 0 } }} />
    </Animated.View>
  );
}

const VB_W = 100;
const VB_H = 160;

/** Body outline with crimped (zig-zag) top and bottom seals. */
function bodyPath() {
  const top = 22;
  const bottom = 152;
  const tooth = 4;
  let d = `M4 ${top}`;
  for (let x = 4; x < 96; x += tooth) d += ` L${x + tooth / 2} ${top - 3} L${x + tooth} ${top}`;
  d += ` L96 ${bottom}`;
  for (let x = 96; x > 4; x -= tooth) d += ` L${x - tooth / 2} ${bottom + 3} L${x - tooth} ${bottom}`;
  return d + ' Z';
}
const BODY = bodyPath();

/** Jagged tear line across the pack. */
const TEAR = [
  [4, 36], [10, 33], [15, 38], [22, 34], [28, 39], [35, 33], [41, 37], [48, 32], [55, 38], [61, 34], [68, 39], [74, 33], [81, 37], [88, 34], [96, 37],
];
const tearLine = (dy = 0) => TEAR.map(([x, y]) => `${x} ${y + dy}`).join(' L');

/** What's left of the pack: from the tear down to the bottom crimp. */
function openBodyPath() {
  const bottom = 152;
  const tooth = 4;
  let d = `M${tearLine()} L96 ${bottom}`;
  for (let x = 96; x > 4; x -= tooth) d += ` L${x - tooth / 2} ${bottom + 3} L${x - tooth} ${bottom}`;
  return d + ' Z';
}
/** The torn-off top strip: crimp on top, tear on the bottom. */
function flapPath() {
  const top = 22;
  const tooth = 4;
  let d = `M4 ${top}`;
  for (let x = 4; x < 96; x += tooth) d += ` L${x + tooth / 2} ${top - 3} L${x + tooth} ${top}`;
  const back = [...TEAR].reverse().map(([x, y]) => `${x} ${y}`).join(' L');
  return `${d} L${back} Z`;
}
const OPEN_BODY = openBodyPath();
const FLAP = flapPath();

interface Props {
  def: PackDef;
  width: number;
  /** Opening animation: only one half of the pack, split on the jagged tear line ('flap' = the seal strip that flies off, 'body' = the rest) */
  piece?: 'flap' | 'body';
}

export function PackArt({ def, width, piece }: Props) {
  const k = KIND_STYLE[def.kind];
  const height = width * (VB_H / VB_W);
  const id = `${def.id}`;

  return (
    <View style={{ width, height }}>
      <Svg width={width} height={height} viewBox={`0 0 ${VB_W} ${VB_H}`}>
        <Defs>
          {/* pieces use the whole pack's coordinates so both halves keep the same colours */}
          <LinearGradient id={`g-${id}`} {...(piece ? { gradientUnits: 'userSpaceOnUse', x1: '0', y1: '0', x2: '100', y2: '160' } : { x1: '0', y1: '0', x2: '1', y2: '1' })}>
            <Stop offset="0" stopColor={k.from} />
            <Stop offset="1" stopColor={k.to} />
          </LinearGradient>
          <LinearGradient id={`shine-${id}`} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#fff" stopOpacity="0" />
            <Stop offset="0.5" stopColor="#fff" stopOpacity="0.28" />
            <Stop offset="1" stopColor="#fff" stopOpacity="0" />
          </LinearGradient>
          <ClipPath id={`body-${id}`}>
            <Path d={OPEN_BODY} />
          </ClipPath>
        </Defs>
        {piece === 'flap' ? (
          <G>
            <Path d={FLAP} fill={`url(#g-${id})`} stroke="rgba(255,255,255,0.35)" strokeWidth={1} />
            <Rect x={4} y={26} width={92} height={5} fill="rgba(0,0,0,0.18)" />
          </G>
        ) : piece === 'body' ? (
          <G>
            <Path d={OPEN_BODY} fill={`url(#g-${id})`} stroke="rgba(255,255,255,0.35)" strokeWidth={1} />
            <Rect x={4} y={143} width={92} height={5} fill="rgba(0,0,0,0.18)" />
            <G clipPath={`url(#body-${id})`}>
              <Path d="M10 152 L48 22 L64 22 L26 152 Z" fill={`url(#shine-${id})`} />
            </G>
          </G>
        ) : (
          <G>
            {/* pack body */}
            <Path d={BODY} fill={`url(#g-${id})`} stroke="rgba(255,255,255,0.35)" strokeWidth={1} />
            {/* seal bands */}
            <Rect x={4} y={26} width={92} height={5} fill="rgba(0,0,0,0.18)" />
            <Rect x={4} y={143} width={92} height={5} fill="rgba(0,0,0,0.18)" />
            {/* diagonal shine */}
            <Path d="M10 152 L48 22 L64 22 L26 152 Z" fill={`url(#shine-${id})`} />
          </G>
        )}
      </Svg>
      {/* label art (not on the flying seal strip) */}
      {piece !== 'flap' && (
      <View style={styles.art} pointerEvents="none">
        <Glyph emoji={def.icon} size={width * 0.32} style={styles.icon} mono />
        <Text style={[styles.name, { fontSize: Math.min(13, Math.max(9, width * 0.135)), lineHeight: Math.min(15, Math.max(11, width * 0.16)) }]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7}>
          {k.label}
        </Text>
      </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  art: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', paddingTop: 22, paddingBottom: 14, paddingHorizontal: 5, gap: 3 },
  icon: { textShadowColor: 'rgba(0,0,0,0.35)', textShadowRadius: 6, textShadowOffset: { width: 0, height: 2 } },
  name: { color: '#fff', fontWeight: '900', textAlign: 'center', alignSelf: 'stretch', textShadowColor: 'rgba(0,0,0,0.4)', textShadowRadius: 3, letterSpacing: 0.3 },
});
