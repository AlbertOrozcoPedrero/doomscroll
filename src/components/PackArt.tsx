import { useEffect, useRef } from 'react';
import { Clout, Glyph, IconText } from './Icons';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { ClipPath, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { PackDef, PackKind, packTier } from '../game/shop';

/**
 * A booster-pack look. Everything about the pack is implicit in the design:
 *  - colour  = what's inside (friends / account / feed / category / items)
 *  - aura = tier (none = basic, silver = Trending: more cards, gold = Viral: keep 2)
 * The price hangs from the top on a tag.
 */

export const KIND_STYLE: Record<PackKind, { from: string; to: string; label: string }> = {
  friends: { from: '#ff5fa2', to: '#6a3df0', label: 'Friends' },
  phone: { from: '#55b6ff', to: '#2b3a9e', label: 'Account' },
  category: { from: '#4fe39a', to: '#11806a', label: 'Boost' },
  items: { from: '#c084fc', to: '#5b21b6', label: 'Items' },
  edits: { from: '#ffb86b', to: '#d9468f', label: 'Edits' },
  tags: { from: '#7af0ff', to: '#3b2fd1', label: 'Hashtags' },
};

/** Tier aura: silver for big packs, gold when you keep 2. Also tints the opening animation. */
export function packAura(def: PackDef): { color: string; tier: 'gold' | 'silver' } | null {
  const tier = packTier(def);
  if (tier === 'viral') return { color: '#ffcf3a', tier: 'gold' };
  if (tier === 'trending') return { color: '#dfe8f5', tier: 'silver' };
  return null;
}

/** Soft pulsing glow behind the pack (stacked translucent layers = a fake blur). */
export function Aura({ color, width, height, dim }: { color: string; width: number; height: number; dim: boolean }) {
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (dim) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: Platform.OS !== 'web' }),
        Animated.timing(pulse, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: Platform.OS !== 'web' }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [dim, pulse]);
  const opacity = dim ? 0.25 : pulse.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] });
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

/** Jagged tear line across the pack (used once it's opened). */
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
  price: number;
  state: 'buy' | 'poor' | 'sold';
  width: number;
  onPress: () => void;
  testID?: string;
  /** Just the pack: no price pill, no "N out of M" line (used by the opening animation). */
  bare?: boolean;
  /**
   * Opening animation: draw only one half of the pack, split on the same jagged tear line
   * the opened pack shows ('flap' = the seal strip that flies off, 'body' = the rest).
   */
  piece?: 'flap' | 'body';
}

/** the price tag and the "N out of M" line may run this much wider than the pack on each side */
const SPILL = 30;

export function PackArt({ def, price, state, width, onPress, testID, bare, piece }: Props) {
  const k = KIND_STYLE[def.kind];
  const aura = packAura(def);
  const height = width * (VB_H / VB_W);
  const id = `${def.id}`;
  const opened = state === 'sold';

  return (
    <Pressable onPress={onPress} disabled={state !== 'buy' || bare} style={{ width, height: bare ? height : height + 22 }} testID={testID}>
      {aura && !bare && <Aura color={aura.color} width={width} height={height} dim={opened} />}
      <View style={{ position: 'absolute', top: 0, width, height }}>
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
          ) : opened ? (
            <G>
              {/* empty, torn-open pack */}
              <Path d={OPEN_BODY} fill={`url(#g-${id})`} stroke="rgba(255,255,255,0.35)" strokeWidth={1} />
              {/* dark empty inside, seen through the tear */}
              <Path d={`M${tearLine()} L96 46 Q50 58 4 46 Z`} fill="rgba(0,0,0,0.55)" />
              <Rect x={4} y={143} width={92} height={5} fill="rgba(0,0,0,0.18)" />
              <Path d="M10 152 L38 58 L52 58 L26 152 Z" fill={`url(#shine-${id})`} />
              {/* dim the whole thing a little: it's spent */}
              <Path d={OPEN_BODY} fill="rgba(11,11,18,0.35)" />
              {/* torn-off strip, lifted and tilted */}
              <G transform="translate(3 -11) rotate(-8 50 30)">
                <Path d={FLAP} fill={`url(#g-${id})`} stroke="rgba(255,255,255,0.35)" strokeWidth={1} />
                <Rect x={4} y={26} width={92} height={4} fill="rgba(0,0,0,0.18)" />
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
        <View style={[styles.art, opened && styles.artOpened]} pointerEvents="none">
          <Glyph emoji={def.icon} size={width * 0.32} style={styles.icon} mono />
          <Text style={[styles.name, { fontSize: Math.min(13, Math.max(9, width * 0.135)), lineHeight: Math.min(15, Math.max(11, width * 0.16)) }]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7}>
            {k.label}
          </Text>
        </View>
        )}
      </View>
      {/* Price: a small pill on the top seal (gone once the pack is opened) */}
      {!opened && !bare && (
        <View style={[styles.priceWrap, { left: -SPILL, width: width + 2 * SPILL }]} pointerEvents="none">
          {/* the clout icon and the number laid out side by side inside the pill (never spilling out of it) */}
          <View style={[styles.price, state === 'poor' && styles.pricePoor]}>
            <Clout size={11} />
            <Text style={styles.priceText} numberOfLines={1}>
              {price}
            </Text>
          </View>
        </View>
      )}
      {/* what you get */}
      {!bare && (
        // (in its own wider box: on web a one-line text is clamped to its parent's width)
        <View style={[styles.pickWrap, { top: height + 4, left: -SPILL, width: width + 2 * SPILL }]} pointerEvents="none">
          <Text style={[styles.pick, opened && { opacity: 0.4 }]} numberOfLines={1} testID={`${testID}-pick`}>
            {def.picks} out of {def.size}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // wider than the pack, so a long price never gets squeezed
  priceWrap: { position: 'absolute', top: 2, alignItems: 'center', zIndex: 2 },
  price: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: '#fff6d6', borderRadius: 8, paddingHorizontal: 6, paddingVertical: 1.5 },
  pricePoor: { backgroundColor: '#bdbdc7' },
  priceText: { color: '#1a1a1a', fontWeight: '900', fontSize: 11, fontVariant: ['tabular-nums'] },
  art: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', paddingTop: 22, paddingBottom: 14, paddingHorizontal: 5, gap: 3 },
  icon: { textShadowColor: 'rgba(0,0,0,0.35)', textShadowRadius: 6, textShadowOffset: { width: 0, height: 2 } },
  name: { color: '#fff', fontWeight: '900', textAlign: 'center', alignSelf: 'stretch', textShadowColor: 'rgba(0,0,0,0.4)', textShadowRadius: 3, letterSpacing: 0.3 },
  artOpened: { opacity: 0.45, paddingTop: 34 },
  // one line, even under a small pack (it may run wider than the pack)
  pickWrap: { position: 'absolute', alignItems: 'center' },
  pick: { textAlign: 'center', color: 'rgba(255,255,255,0.75)', fontWeight: '800', fontSize: 12 },
});
