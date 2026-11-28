/**
 * A used-up card crumbling into little squares (gold, its rarity's colours and a dark one), each flying off its
 * own way, turning and shrinking. Driven by `t` (0 → 1). The night prize packs (PackFloating's UsedCard) and the
 * shop's packs (ShopPack) both use it. Centred on (x, y), over a card of `w` × `h`.
 */
import { useMemo } from 'react';
import { Animated } from 'react-native';
import { edgeOf } from './GameCard';

export function Crumble({ t, x, y, w, h, rarity, cols = 6, rows = 8 }: { t: Animated.Value; x: number; y: number; w: number; h: number; rarity?: string; cols?: number; rows?: number }) {
  const pieces = useMemo(() => {
    const edge = edgeOf(rarity);
    const colors = ['#ffcc33', '#fff1a8', edge[0], edge[1], '#2e2714'];
    return Array.from({ length: cols * rows }, (_, i) => {
      const cx = ((i % cols) + 0.5) * (w / cols) - w / 2;
      const cy = (Math.floor(i / cols) + 0.5) * (h / rows) - h / 2;
      const ang = Math.atan2(cy, cx) + (Math.random() - 0.5) * 1.2;
      const dist = 50 + Math.random() * 110;
      return { cx, cy, dx: Math.cos(ang) * dist, dy: Math.sin(ang) * dist - 30, rot: `${(Math.random() - 0.5) * 540}deg`, size: Math.max(5, w / cols - 3), color: colors[i % colors.length], late: Math.random() * 0.25 };
    });
  }, [w, h, rarity, cols, rows]);
  return (
    <>
      {pieces.map((p, i) => {
        const k = t.interpolate({ inputRange: [0, p.late, 1], outputRange: [0, 0, 1], extrapolate: 'clamp' });
        return (
          <Animated.View
            key={i}
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: x + p.cx - p.size / 2,
              top: y + p.cy - p.size / 2,
              width: p.size,
              height: p.size,
              borderRadius: 2,
              backgroundColor: p.color,
              opacity: t.interpolate({ inputRange: [0, 0.02, 0.6, 1], outputRange: [0, 1, 0.8, 0] }),
              transform: [
                { translateX: k.interpolate({ inputRange: [0, 1], outputRange: [0, p.dx] }) },
                { translateY: k.interpolate({ inputRange: [0, 1], outputRange: [0, p.dy] }) },
                { rotate: k.interpolate({ inputRange: [0, 1], outputRange: ['0deg', p.rot] }) },
                { scale: k.interpolate({ inputRange: [0, 1], outputRange: [1, 0.3] }) },
              ],
            }}
          />
        );
      })}
    </>
  );
}
