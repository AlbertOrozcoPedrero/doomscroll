/**
 * Clickbait's moment before its cash out: the screen dims, the CLICKBAIT! banner stamps on, the pot as it was drops in
 * as a row of cards (its categories' colours and icons), they shuffle into their new order, the half it took burns
 * away (the Skia burn), and what's left closes up. Then the cash out plays as usual (HandScoreLayer).
 */
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import type { HandScore } from '../game/hands';
import { FONT, OutlinedText } from './AnimeText';
import { BurningCard } from './BurningCard';
import { holdFactor, Lit } from './HandScoreLayer';
import { tr } from '../i18n';

/** its stages, in ms at speed 1 */
export const CLICKBAIT_T = { dim: 260, banner: 650, drop: 380, shuffle: 700, burn: 1000, close: 420, hold: 250 };

const GAP = 8;

export function ClickbaitIntro({ hand, lit, screenW, screenH, pace = 1, onDone }: { hand: HandScore; lit?: Lit; screenW: number; screenH: number; pace?: number; onDone: () => void }) {
  const cb = hand.clickbait!;
  const n = cb.before.length;
  const w = Math.max(24, Math.min(58, Math.floor((screenW - 24 - (n - 1) * GAP) / Math.max(1, n))));
  const h = Math.round(w * 1.4);
  const step = w + GAP;
  const top = Math.round(screenH * 0.42 - h / 2);
  const xAt = (slot: number, count: number) => screenW / 2 - (count * step - GAP) / 2 + slot * step;
  const dim = useRef(new Animated.Value(0)).current;
  const banner = useRef(new Animated.Value(0)).current;
  const drop = useRef(new Animated.Value(0)).current;
  // each card's x (starts in the pot's order)
  const xs = useRef(cb.before.map((_, i) => new Animated.Value(xAt(i, n)))).current;
  const hop = useRef(cb.before.map(() => new Animated.Value(0))).current;
  const [burning, setBurning] = useState(false);
  const [gone, setGone] = useState(false);
  useEffect(() => {
    let alive = true;
    // (fast unless a finger is down: HandScoreLayer)
    const t = (ms: number) => ms / (pace * holdFactor());
    const run = (a: Animated.CompositeAnimation) => new Promise<void>((r) => a.start(() => r()));
    const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, t(ms)));
    (async () => {
      await run(Animated.timing(dim, { toValue: 1, duration: t(CLICKBAIT_T.dim), useNativeDriver: false }));
      Animated.spring(banner, { toValue: 1, friction: 4, tension: 170, useNativeDriver: false }).start();
      await wait(CLICKBAIT_T.banner);
      await run(Animated.timing(drop, { toValue: 1, duration: t(CLICKBAIT_T.drop), easing: Easing.out(Easing.back(1.3)), useNativeDriver: false }));
      if (!alive) return;
      // the shuffle: every card arcs to its new place
      const slot = new Map(cb.shuffled.map((id, i) => [id, i]));
      await run(
        Animated.parallel(
          cb.before.flatMap((p, i) => [
            Animated.timing(xs[i], { toValue: xAt(slot.get(p.id) ?? i, n), duration: t(CLICKBAIT_T.shuffle), easing: Easing.inOut(Easing.cubic), useNativeDriver: false }),
            Animated.sequence([
              Animated.timing(hop[i], { toValue: 1, duration: t(CLICKBAIT_T.shuffle / 2), easing: Easing.out(Easing.quad), useNativeDriver: false }),
              Animated.timing(hop[i], { toValue: 0, duration: t(CLICKBAIT_T.shuffle / 2), easing: Easing.in(Easing.quad), useNativeDriver: false }),
            ]),
          ]),
        ),
      );
      if (!alive) return;
      // the half it took burns
      setBurning(true);
      await wait(CLICKBAIT_T.burn);
      if (!alive) return;
      setGone(true);
      // what's left closes up, in the shuffled order
      const left = cb.shuffled.filter((id) => !cb.removed.includes(id));
      await run(
        Animated.parallel(
          cb.before.flatMap((p, i) => {
            const k = left.indexOf(p.id);
            return k < 0 ? [] : [Animated.timing(xs[i], { toValue: xAt(k, left.length), duration: t(CLICKBAIT_T.close), easing: Easing.out(Easing.cubic), useNativeDriver: false })];
          }),
        ),
      );
      await wait(CLICKBAIT_T.hold);
      if (alive) onDone();
    })();
    return () => {
      alive = false;
    };
    // (once)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const burnt = new Set(cb.removed);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" testID="clickbait-intro">
      {/* the dim (your bar's strip left lit, as in the cash out after it) */}
      {lit ? (
        <>
          <Animated.View style={[s.dimPart, { top: 0, height: Math.max(0, lit.top), opacity: dim }]} />
          <Animated.View style={[s.dimPart, { top: lit.bottom, bottom: 0, opacity: dim }]} />
        </>
      ) : (
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(8,6,16,0.6)', opacity: dim }]} />
      )}
      <Animated.View style={[s.banner, { top: top - 86, opacity: banner, transform: [{ scale: banner.interpolate({ inputRange: [0, 1], outputRange: [2, 1] }) }, { rotate: '-4deg' }] }]}>
        <OutlinedText style={s.bannerText} stroke={3} ink="#1a1030" testID="clickbait-banner">
          {tr('CLICKBAIT!')}
        </OutlinedText>
      </Animated.View>
      {cb.before.map((p, i) => {
        if (gone && burnt.has(p.id)) return null;
        return (
          <Animated.View
            key={p.id}
            style={[
              s.card,
              // (one that burns leaves no shadow behind)
              !(burning && burnt.has(p.id)) && s.lifted,
              {
                top,
                left: 0,
                opacity: drop,
                transform: [
                  { translateX: xs[i] },
                  { translateY: Animated.add(drop.interpolate({ inputRange: [0, 1], outputRange: [-screenH * 0.4, 0] }), hop[i].interpolate({ inputRange: [0, 1], outputRange: [0, i % 2 ? 34 : -34] })) },
                ],
              },
            ]}
            testID={`clickbait-card-${p.id}`}
          >
            <BurningCard type={p.type} w={w} h={h} burning={burning && burnt.has(p.id)} burnMs={CLICKBAIT_T.burn / (pace * holdFactor())} />
          </Animated.View>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  dimPart: { position: 'absolute', left: 0, right: 0, backgroundColor: 'rgba(8,6,16,0.6)' },
  banner: { position: 'absolute', alignSelf: 'center', backgroundColor: '#e0421f', borderRadius: 12, paddingHorizontal: 16, paddingVertical: 6, borderWidth: 3, borderColor: '#fff' },
  bannerText: { fontFamily: FONT.black, fontSize: 34, color: '#ffd23f' },
  card: { position: 'absolute' },
  lifted: { borderRadius: 10, boxShadow: '6px 11px 12px 2px rgba(0,0,0,0.5)' },
});
