import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { PackDef, PackKind } from '../game/shop';

/**
 * A booster-pack look. Everything about the pack is implicit in the design:
 *  - colour  = what's inside (friends / phone / feed / perks)
 *  - cards peeking out of the top = how many cards (3 or 5)
 *  - foil edge = tier (none = standard, silver = Jumbo, gold = Mega: keep 2)
 * The price hangs from the top on a tag.
 */

const KIND_STYLE: Record<PackKind, { from: string; to: string; label: string }> = {
  friends: { from: '#ff5fa2', to: '#6a3df0', label: 'Friend Requests' },
  phone: { from: '#55b6ff', to: '#2b3a9e', label: 'Phone' },
  feed: { from: '#ffb03a', to: '#e8336f', label: 'Feed' },
  perk: { from: '#4fe39a', to: '#11806a', label: 'Perks' },
};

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

interface Props {
  def: PackDef;
  price: number;
  state: 'buy' | 'poor' | 'sold';
  width: number;
  onPress: () => void;
  testID?: string;
}

export function PackArt({ def, price, state, width, onPress, testID }: Props) {
  const k = KIND_STYLE[def.kind];
  const foil = def.picks > 1 ? '#ffd23f' : def.size > 3 ? '#e6edf5' : null;
  const height = width * (VB_H / VB_W);
  const id = `${def.id}`;
  // cards peeking above the crimp, fanned
  const cards = Array.from({ length: def.size }, (_, i) => {
    const mid = (def.size - 1) / 2;
    return { x: 38 + (i - mid) * 7, rot: (i - mid) * 6 };
  });

  return (
    <Pressable onPress={onPress} disabled={state !== 'buy'} style={[{ width, height: height + 26 }, state === 'sold' && { opacity: 0.35 }]} testID={testID}>
      {/* Price tag hanging from the top */}
      <View style={styles.tagWrap} pointerEvents="none">
        <View style={styles.string} />
        <View style={[styles.tag, state === 'poor' && styles.tagPoor, state === 'sold' && styles.tagSold]}>
          <View style={styles.hole} />
          <Text style={styles.tagText}>{state === 'sold' ? 'OPENED' : `🧠 ${price}`}</Text>
        </View>
      </View>

      <View style={{ position: 'absolute', top: 26, width, height }}>
        <Svg width={width} height={height} viewBox={`0 0 ${VB_W} ${VB_H}`}>
          <Defs>
            <LinearGradient id={`g-${id}`} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={k.from} />
              <Stop offset="1" stopColor={k.to} />
            </LinearGradient>
            <LinearGradient id={`shine-${id}`} x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor="#fff" stopOpacity="0" />
              <Stop offset="0.5" stopColor="#fff" stopOpacity="0.28" />
              <Stop offset="1" stopColor="#fff" stopOpacity="0" />
            </LinearGradient>
          </Defs>
          {/* cards peeking out */}
          <G>
            {cards.map((c, i) => (
              <Rect key={i} x={c.x} y={6} width={24} height={30} rx={3} fill="#fbf7ff" stroke="#c9c2dd" strokeWidth={0.8} transform={`rotate(${c.rot} ${c.x + 12} 36)`} />
            ))}
          </G>
          {/* pack body */}
          <Path d={BODY} fill={`url(#g-${id})`} stroke={foil ?? 'rgba(255,255,255,0.35)'} strokeWidth={foil ? 2.6 : 1} />
          {/* seal bands */}
          <Rect x={4} y={26} width={92} height={5} fill="rgba(0,0,0,0.18)" />
          <Rect x={4} y={143} width={92} height={5} fill="rgba(0,0,0,0.18)" />
          {/* diagonal shine */}
          <Path d="M10 152 L48 22 L64 22 L26 152 Z" fill={`url(#shine-${id})`} />
          {foil && <Path d="M70 152 L92 70 L96 70 L96 90 L80 152 Z" fill={foil} opacity={0.25} />}
        </Svg>
        {/* label art */}
        <View style={styles.art} pointerEvents="none">
          <Text style={[styles.icon, { fontSize: width * 0.38 }]}>{def.icon}</Text>
          <Text style={[styles.name, { fontSize: Math.max(11, width * 0.12) }]} numberOfLines={2}>
            {k.label}
          </Text>
          {foil && <View style={[styles.foilBar, { backgroundColor: foil }]} />}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tagWrap: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center', zIndex: 2 },
  string: { width: 1.5, height: 10, backgroundColor: 'rgba(255,255,255,0.6)' },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#fff6d6',
    borderRadius: 6,
    paddingLeft: 6,
    paddingRight: 8,
    paddingVertical: 3,
    transform: [{ rotate: '-4deg' }],
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 2 },
  },
  tagPoor: { backgroundColor: '#bdbdc7' },
  tagSold: { backgroundColor: '#8a8a95' },
  hole: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#0b0b12' },
  tagText: { color: '#1a1a1a', fontWeight: '900', fontSize: 13, fontVariant: ['tabular-nums'] },
  art: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', paddingTop: 22, paddingHorizontal: 8, gap: 4 },
  icon: { textShadowColor: 'rgba(0,0,0,0.35)', textShadowRadius: 6, textShadowOffset: { width: 0, height: 2 } },
  name: { color: '#fff', fontWeight: '900', textAlign: 'center', textShadowColor: 'rgba(0,0,0,0.4)', textShadowRadius: 3, letterSpacing: 0.3 },
  foilBar: { width: '50%', height: 3, borderRadius: 2, opacity: 0.9, marginTop: 2 },
});
