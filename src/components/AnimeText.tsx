/**
 * The feed's anime / gacha type: a rounded heavy font (M PLUS Rounded 1c, loaded in App.tsx) with a dark
 * outline, for numbers, hand names and pop-ups; and the manga screen-tone dots over a post's picture.
 *
 * React Native has no text stroke, so the outline is the same text drawn 8 times behind, nudged a few
 * pixels in each direction. Unit tests skip those copies (one text per label, so queries find it once).
 */
import { ReactNode } from 'react';
import { StyleProp, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Mask, Pattern, Rect, Stop } from 'react-native-svg';

export const FONT = {
  /** numbers, hand names, big pop-ups */
  black: 'MPLUSRounded1c_900Black',
  /** labels */
  heavy: 'MPLUSRounded1c_800ExtraBold',
  /** handwriting (an Instant's phrase) */
  hand: 'Caveat_700Bold',
} as const;

/** the outline's default colour: a very dark purple (softer than black on the art) */
export const INK = '#1a1426';

const DRAW_OUTLINE = process.env.NODE_ENV !== 'test';
const DIRS = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
  [0.71, 0.71], [-0.71, 0.71], [0.71, -0.71], [-0.71, -0.71],
] as const;

/** Text in the anime font with a dark outline (`stroke` px wide). Style it like a <Text>; fontWeight is ignored. */
export function OutlinedText({
  children, style, stroke = 2.5, ink = INK, numberOfLines, testID, wrapStyle,
}: {
  children: ReactNode; style?: StyleProp<TextStyle>; stroke?: number; ink?: string; numberOfLines?: number; testID?: string;
  wrapStyle?: StyleProp<ViewStyle>;
}) {
  // (a custom font carries its own weight: a fontWeight on top makes iOS fall back to the system font)
  const { fontWeight: _w, ...flat } = StyleSheet.flatten(style) ?? {};
  const base: TextStyle = { fontFamily: FONT.black, ...flat };
  return (
    <View style={wrapStyle}>
      {/* (an inner box the size of the text: the copies line up with it however the outer box aligns its content) */}
      <View>
        {DRAW_OUTLINE &&
          DIRS.map(([dx, dy], i) => (
            <Text
              key={i}
              accessible={false}
              importantForAccessibility="no"
              numberOfLines={numberOfLines}
              style={[base, styles.copy, { color: ink, transform: [{ translateX: dx * stroke }, { translateY: dy * stroke }] }]}
            >
              {children}
            </Text>
          ))}
        <Text style={base} numberOfLines={numberOfLines} testID={testID}>
          {children}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // (as wide as the text, and a hair more: a copy never wraps where the text itself doesn't)
  copy: { position: 'absolute', left: 0, top: 0, right: -4, textShadowColor: 'transparent' },
});

/**
 * Manga screen-tone: a grid of small white dots over the post's picture, strongest in the top-left corner
 * and gone by the middle (a light touch: it never hides the art).
 */
export function Halftone({ width, height, opacity = 0.22 }: { width: number; height: number; opacity?: number }) {
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <Pattern id="tone" width={9} height={9} patternUnits="userSpaceOnUse">
          <Circle cx={4.5} cy={4.5} r={1.3} fill="#fff" />
        </Pattern>
        <LinearGradient id="toneFade" x1="0" y1="0" x2="0.75" y2="0.6">
          <Stop offset="0" stopColor="#fff" stopOpacity={1} />
          <Stop offset="1" stopColor="#fff" stopOpacity={0} />
        </LinearGradient>
        <Mask id="toneMask">
          <Rect width={width} height={height} fill="url(#toneFade)" />
        </Mask>
      </Defs>
      <Rect width={width} height={height} fill="url(#tone)" mask="url(#toneMask)" opacity={opacity} />
    </Svg>
  );
}
