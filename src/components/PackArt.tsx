import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { PackDef, PackKind } from '../game/shop';

/**
 * A booster-pack look. Everything about the pack is implicit in the design:
 *  - colour  = what's inside (friends / phone / feed / perks)
 *  - foil edge = tier (none = standard, silver = Jumbo, gold = Mega: keep 2)
 * The price hangs from the top on a tag.
 */

const KIND_STYLE: Record<PackKind, { from: string; to: string; label: string }> = {
  friends: { from: '#ff5fa2', to: '#6a3df0', label: 'Friends' },
  phone: { from: '#55b6ff', to: '#2b3a9e', label: 'Likes & more' },
  feed: { from: '#ffb03a', to: '#e8336f', label: 'Feed' },
  perk: { from: '#4fe39a', to: '#11806a', label: 'Perks' },
  items: { from: '#c084fc', to: '#5b21b6', label: 'Items' },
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
}

export function PackArt({ def, price, state, width, onPress, testID }: Props) {
  const k = KIND_STYLE[def.kind];
  const foil = def.picks > 1 ? '#ffd23f' : def.size > 3 ? '#e6edf5' : null;
  const height = width * (VB_H / VB_W);
  const id = `${def.id}`;
  const opened = state === 'sold';

  return (
    <Pressable onPress={onPress} disabled={state !== 'buy'} style={{ width, height: height + 26 + 22 }} testID={testID}>
      {/* Price tag hanging from the top (gone once the pack is opened) */}
      {!opened && (
        <View style={styles.tagWrap} pointerEvents="none">
          <View style={styles.string} />
          <View style={[styles.tag, state === 'poor' && styles.tagPoor]}>
            <View style={styles.hole} />
            <Text style={[styles.tagText, width < 80 && { fontSize: 11 }]} numberOfLines={1}>
              🧠 {price}
            </Text>
          </View>
        </View>
      )}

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
          {opened ? (
            <G>
              {/* empty, torn-open pack */}
              <Path d={OPEN_BODY} fill={`url(#g-${id})`} stroke={foil ?? 'rgba(255,255,255,0.35)'} strokeWidth={foil ? 2.6 : 1} />
              {/* dark empty inside, seen through the tear */}
              <Path d={`M${tearLine()} L96 46 Q50 58 4 46 Z`} fill="rgba(0,0,0,0.55)" />
              <Rect x={4} y={143} width={92} height={5} fill="rgba(0,0,0,0.18)" />
              <Path d="M10 152 L38 58 L52 58 L26 152 Z" fill={`url(#shine-${id})`} />
              {/* dim the whole thing a little: it's spent */}
              <Path d={OPEN_BODY} fill="rgba(11,11,18,0.35)" />
              {/* torn-off strip, lifted and tilted */}
              <G transform="translate(3 -11) rotate(-8 50 30)">
                <Path d={FLAP} fill={`url(#g-${id})`} stroke={foil ?? 'rgba(255,255,255,0.35)'} strokeWidth={foil ? 2.2 : 1} />
                <Rect x={4} y={26} width={92} height={4} fill="rgba(0,0,0,0.18)" />
              </G>
            </G>
          ) : (
            <G>
              {/* pack body */}
              <Path d={BODY} fill={`url(#g-${id})`} stroke={foil ?? 'rgba(255,255,255,0.35)'} strokeWidth={foil ? 2.6 : 1} />
              {/* seal bands */}
              <Rect x={4} y={26} width={92} height={5} fill="rgba(0,0,0,0.18)" />
              <Rect x={4} y={143} width={92} height={5} fill="rgba(0,0,0,0.18)" />
              {/* diagonal shine */}
              <Path d="M10 152 L48 22 L64 22 L26 152 Z" fill={`url(#shine-${id})`} />
              {foil && <Path d="M70 152 L92 70 L96 70 L96 90 L80 152 Z" fill={foil} opacity={0.25} />}
            </G>
          )}
        </Svg>
        {/* label art */}
        <View style={[styles.art, opened && styles.artOpened]} pointerEvents="none">
          <Text style={[styles.icon, { fontSize: width * 0.38 }]}>{def.icon}</Text>
          <Text style={[styles.name, { fontSize: Math.max(11, width * 0.12) }]} numberOfLines={2}>
            {k.label}
          </Text>
          {foil && <View style={[styles.foilBar, { backgroundColor: foil }]} />}
        </View>
      </View>
      {/* what you get */}
      <Text style={[styles.pick, { top: height + 30 }, opened && { opacity: 0.4 }]} testID={`${testID}-pick`}>
        {def.picks} out of {def.size}
      </Text>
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
  hole: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#0b0b12' },
  tagText: { color: '#1a1a1a', fontWeight: '900', fontSize: 13, fontVariant: ['tabular-nums'] },
  art: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', paddingTop: 22, paddingHorizontal: 8, gap: 4 },
  icon: { textShadowColor: 'rgba(0,0,0,0.35)', textShadowRadius: 6, textShadowOffset: { width: 0, height: 2 } },
  name: { color: '#fff', fontWeight: '900', textAlign: 'center', textShadowColor: 'rgba(0,0,0,0.4)', textShadowRadius: 3, letterSpacing: 0.3 },
  artOpened: { opacity: 0.45, paddingTop: 44 },
  pick: { position: 'absolute', left: 0, right: 0, textAlign: 'center', color: 'rgba(255,255,255,0.75)', fontWeight: '800', fontSize: 12 },
  foilBar: { width: '50%', height: 3, borderRadius: 2, opacity: 0.9, marginTop: 2 },
});
