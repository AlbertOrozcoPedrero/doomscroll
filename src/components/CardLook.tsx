/**
 * Every card's look by its type (no rarity on the card: tap it for that). Each type has its own colours AND
 * its own silhouette, so they read apart even in the bar:
 *   friend   violet, rounded corners, night-violet window        item     yellow, extra-round corners (a sticker), halftone dots
 *   edit     cream paper, a tarot arch window, violet ink         tag      cyan glow, cut corners, black window (hashtag cards)
 *   boost    navy, a round window (a planet), stars               account  silver chrome, a ticket with side notches
 * The frame, a white inner border and the window are one SVG drawn in a 300 × 426 box (CARD_RATIO); what goes in
 * the window (the name, for now) is laid over it: `CardFrame` takes children and `windowBox` says where.
 */
import { ReactNode, useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { itemDeckChange } from '../game/items';

export type CardType = 'friend' | 'item' | 'edit' | 'tag' | 'boost' | 'account';
type Shape = 'round' | 'pill' | 'arch' | 'chamfer' | 'orbit' | 'ticket';

export const CARD_LOOK: Record<CardType, { frame: [string, string, string]; bg: [string, string]; text: string; shape: Shape }> = {
  friend: { frame: ['#b9a6ff', '#7656e0', '#3f2a9a'], bg: ['#2a1a5c', '#140b2a'], text: '#ffffff', shape: 'round' },
  item: { frame: ['#fff0a0', '#f2c21b', '#a87c00'], bg: ['#fff6cf', '#ffe27a'], text: '#3a2a00', shape: 'pill' },
  edit: { frame: ['#fbf4e2', '#e6d6b0', '#a8916a'], bg: ['#f7efd9', '#eadcb8'], text: '#3b2380', shape: 'arch' },
  tag: { frame: ['#9ffaff', '#1ec8dc', '#0b5a6a'], bg: ['#0f1a2e', '#04060c'], text: '#bff9ff', shape: 'chamfer' },
  boost: { frame: ['#5a6ad8', '#2a3486', '#141a4a'], bg: ['#141a3a', '#04040c'], text: '#ffffff', shape: 'orbit' },
  account: { frame: ['#ffffff', '#b8bfcc', '#6a7282'], bg: ['#eef1f6', '#c4cad6'], text: '#2a303c', shape: 'ticket' },
};

/** A card's type from its offer kind (and, for an item, what it does: filters / Rebrand are edits, seals / editions hashtags) */
export function cardTypeOf(kind: string, key?: string): CardType {
  if (kind === 'friends') return 'friend';
  if (kind === 'category') return 'boost';
  if (kind === 'phone') return 'account';
  if (kind === 'edits') return 'edit';
  if (kind === 'tags') return 'tag';
  const ch = key ? itemDeckChange(key) : null;
  if (ch?.kind === 'filter' || ch?.kind === 'type') return 'edit';
  if (ch?.kind === 'seal' || ch?.kind === 'rarity') return 'tag';
  return 'item';
}

const W = 300, H = 426, INK = '#120c1c';
function outer(shape: Shape): string {
  if (shape === 'chamfer') { const c = 34; return `M${c},0H${W - c}L${W},${c}V${H - c}L${W - c},${H}H${c}L0,${H - c}V${c}Z`; }
  if (shape === 'ticket') return `M22,0H278A22,22 0 0 1 300,22V190A23,23 0 0 0 300,236V404A22,22 0 0 1 278,426H22A22,22 0 0 1 0,404V236A23,23 0 0 0 0,190V22A22,22 0 0 1 22,0Z`;
  const r = shape === 'pill' ? 46 : 26;
  return `M${r},0H${W - r}A${r},${r} 0 0 1 ${W},${r}V${H - r}A${r},${r} 0 0 1 ${W - r},${H}H${r}A${r},${r} 0 0 1 0,${H - r}V${r}A${r},${r} 0 0 1 ${r},0Z`;
}
function windowPath(shape: Shape): string {
  if (shape === 'arch') return 'M36,160A114,114 0 0 1 264,160V386H36Z';
  if (shape === 'orbit') return 'M150,62A112,112 0 1 1 149.9,62Z';
  if (shape === 'chamfer') return 'M56,36H244L264,56V370L244,390H56L36,370V56Z';
  if (shape === 'pill') return 'M74,36H226A38,38 0 0 1 264,74V352A38,38 0 0 1 226,390H74A38,38 0 0 1 36,352V74A38,38 0 0 1 74,36Z';
  return 'M50,36H250A14,14 0 0 1 264,50V376A14,14 0 0 1 250,390H50A14,14 0 0 1 36,376V50A14,14 0 0 1 50,36Z';
}
/** Where the window's content sits, as fractions of the card (left, top, width, height) */
export function windowBox(type: CardType): { left: number; top: number; width: number; height: number } {
  const s = CARD_LOOK[type].shape;
  if (s === 'orbit') return { left: 0.2, top: 0.2, width: 0.6, height: 0.42 };
  if (s === 'arch') return { left: 0.15, top: 0.3, width: 0.7, height: 0.58 };
  return { left: 0.15, top: 0.11, width: 0.7, height: 0.78 };
}

const STARS: [number, number][] = [[80, 100], [210, 90], [230, 300], [70, 310], [150, 120], [120, 300], [190, 230]];
const NAVY_DOTS: [number, number][] = [[50, 340], [250, 330], [60, 60], [240, 50], [150, 360], [40, 200], [262, 220]];
const TAG_DOTS: [number, number][] = [[70, 90], [230, 70], [240, 330], [60, 340], [150, 380], [200, 150]];

function Deco({ type }: { type: CardType }) {
  if (type === 'item') {
    const dots = [];
    for (let j = 0; j < 12; j++) for (let i = 0; i < 9; i++) dots.push(<Circle key={`${i}-${j}`} cx={42 + i * 28 + (j % 2) * 14} cy={44 + j * 30} r={3} fill="#f2c21b" opacity={0.35} />);
    return <>{dots}</>;
  }
  if (type === 'friend') return <>{Array.from({ length: 8 }, (_, i) => <Rect key={i} x={36 + i * 30} y={36} width={12} height={360} fill="#fff" opacity={0.035} />)}</>;
  if (type === 'tag') return <>{TAG_DOTS.map(([x, y]) => <Circle key={`${x}`} cx={x} cy={y} r={2} fill="#9ffaff" />)}</>;
  if (type === 'boost') return <>{STARS.map(([x, y], i) => <Circle key={`${x}`} cx={x} cy={y} r={i % 3 ? 1.6 : 2.6} fill="#fff" />)}</>;
  return null;
}

/** The card's frame, white border and window, `w` wide (CARD_RATIO tall); children are laid over the window */
export function CardFrame({ type, w, children, testID }: { type: CardType; w: number; children?: ReactNode; testID?: string }) {
  const look = CARD_LOOK[type];
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const h = w * (H / W);
  const win = windowPath(look.shape);
  const k = (W - 24) / W, ky = (H - 24) / H;
  const box = windowBox(type);
  return (
    <View style={{ width: w, height: h }} testID={testID}>
      <Svg width={w} height={h} viewBox={`0 0 ${W} ${H}`} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={`f${id}`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={look.frame[0]} />
            <Stop offset="0.5" stopColor={look.frame[1]} />
            <Stop offset="1" stopColor={look.frame[2]} />
          </LinearGradient>
          <LinearGradient id={`b${id}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={look.bg[0]} />
            <Stop offset="1" stopColor={look.bg[1]} />
          </LinearGradient>
          <ClipPath id={`c${id}`}>
            <Path d={win} />
          </ClipPath>
        </Defs>
        <Path d={outer(look.shape)} fill={`url(#f${id})`} />
        <G transform={`translate(12,12) scale(${k},${ky})`}>
          <Path d={outer(look.shape)} fill={look.shape === 'orbit' ? '#0b0d22' : '#fff'} />
        </G>
        {look.shape === 'orbit' && NAVY_DOTS.map(([x, y]) => <Circle key={`n${x}`} cx={x} cy={y} r={2} fill="#8a96ff" />)}
        {look.shape === 'orbit' && <Path d={win} fill="none" stroke="#fff" strokeWidth={10} />}
        <G clipPath={`url(#c${id})`}>
          <Rect width={W} height={H} fill={`url(#b${id})`} />
          <Deco type={type} />
        </G>
        <Path d={win} fill="none" stroke={INK} strokeWidth={3} />
        {look.shape === 'arch' && (
          <>
            <Circle cx={36} cy={400} r={4} fill="#7c5cff" />
            <Circle cx={264} cy={400} r={4} fill="#7c5cff" />
            <Path d="M138,404L150,396L162,404L150,412Z" fill="#7c5cff" />
          </>
        )}
      </Svg>
      {children != null && (
        <View style={[styles.window, { left: box.left * w, top: box.top * h, width: box.width * w, height: box.height * h }]} pointerEvents="box-none">
          {children}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  window: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
});
