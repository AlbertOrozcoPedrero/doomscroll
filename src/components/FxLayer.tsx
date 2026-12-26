/**
 * The animations that cross a screen (state/fx.ts: what each one is and who asks for it), drawn over every screen. One at
 * the app's root. It takes no touches, but while an object flies to be used: nothing can change under it until it has.
 */
import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions, View } from 'react-native';
import { HAND_IDS } from '../game/hands';
import { Rect, Spot, barSpot, cloutRect, crownsIn, endFx, land, LIFT_MS, Playing, rectOf, setAway, useFx } from '../state/fx';
import { Burnable } from './Burnable';
import { CARD_H, CARD_W, PackFace, VoucherFace } from './FriendShop';
import { HandLevel } from './HandLevels';
import { Clout } from './Icons';
import { STORE_PIC, StorePic } from './ItemPic';
import { PostFace } from './PostFace';

type Of<K extends Playing['kind']> = Extract<Playing, { kind: K }>;
interface Size {
  W: number;
  H: number;
}
const go = (v: Animated.Value, toValue: number, duration: number, easing: (k: number) => number = Easing.inOut(Easing.cubic)) => Animated.timing(v, { toValue, duration, easing, useNativeDriver: true });
const run = (a: Animated.CompositeAnimation) => new Promise<void>((done) => a.start(() => done()));
/** what's left when it closes half way (its screen is gone) must not start again */
const useAlive = () => {
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  return alive;
};
/** where it starts, if there's no telling where the thing is: the middle of the top */
const spotOr = (s: Spot | null, { W, H }: Size): Spot => (s && s.x > -s.size && s.x < W + s.size && s.y > -s.size && s.y < H + s.size ? s : { x: W / 2, y: H * 0.12, size: 40 });

export function FxLayer() {
  const { width: W, height: H } = useWindowDimensions();
  const list = useFx((s) => s.list);
  const using = useFx((s) => s.using);
  const root = useRef<React.ComponentRef<typeof View>>(null);
  // (this layer's own place: what's measured on screen, in its coordinates)
  const [at, setAt] = useState({ x: 0, y: 0 });
  useEffect(() => {
    useFx.setState({ on: true });
    return () => useFx.setState({ on: false, list: [], using: false, away: {}, crowns: 0 });
  }, []);
  const size = { W, H };
  return (
    <View ref={root} collapsable={false} style={styles.layer} pointerEvents={using ? 'auto' : 'none'} onLayout={() => void rectOf(root).then((r) => r && setAt({ x: r.x, y: r.y }))} testID="fx">
      <View style={{ position: 'absolute', left: -at.x, top: -at.y }} pointerEvents="none">
        {list.map((e) => {
          switch (e.kind) {
            case 'use': return <Use key={e.key} e={e} {...size} />;
            case 'sell': return <Sell key={e.key} e={e} {...size} />;
            case 'get': return <Get key={e.key} e={e} {...size} />;
            case 'pack': return <PackOpen key={e.key} e={e} {...size} />;
            case 'voucher': return <Voucher key={e.key} e={e} {...size} />;
            case 'posts': return <Posts key={e.key} e={e} />;
            case 'levels': return <Levels key={e.key} e={e} {...size} />;
          }
        })}
      </View>
    </View>
  );
}

/** Its picture as in the store, in the middle of a point that moves */
function Pic({ x, y, scale, turn, opacity, children, w = STORE_PIC, h = STORE_PIC, testID }: { x: Animated.Value; y: Animated.Value; scale: Animated.WithAnimatedValue<number> | Animated.AnimatedInterpolation<number>; turn?: Animated.AnimatedInterpolation<string>; opacity?: Animated.WithAnimatedValue<number> | Animated.AnimatedInterpolation<number>; children: ReactNode; w?: number; h?: number; testID?: string }) {
  return (
    <Animated.View testID={testID} style={{ position: 'absolute', left: -w / 2, top: -h / 2, width: w, height: h, alignItems: 'center', justifyContent: 'center', opacity, transform: [{ translateX: x }, { translateY: y }, { scale }, ...(turn ? [{ rotate: turn }] : [])] }}>
      {children}
    </Animated.View>
  );
}

const USE_SCALE = 1.35;
function Use({ e, W, H }: { e: Of<'use'> } & Size) {
  const [x, y, scale, shake, seen] = useMemo(() => [0, 0, 0, 0, 0].map((v) => new Animated.Value(v)), []);
  const [burning, setBurning] = useState(false);
  const alive = useAlive();
  useEffect(() => {
    let acted = false;
    const free = () => {
      useFx.setState({ using: false });
      if (e.bar !== undefined) setAway('object', e.bar, false);
    };
    void (async () => {
      const from = spotOr(await e.from, { W, H });
      if (!alive.current) return;
      if (e.bar !== undefined) setAway('object', e.bar, true);
      x.setValue(from.x);
      y.setValue(from.y);
      scale.setValue(from.size / STORE_PIC);
      seen.setValue(1);
      await run(Animated.parallel([go(x, W / 2, 340), go(y, H * 0.45, 340), go(scale, USE_SCALE, 340, Easing.out(Easing.back(1.6)))]));
      if (!alive.current) return;
      // it shakes once, and does its thing half way through
      const shaken = run(Animated.sequence([1, -1, 0.7, -0.5, 0].map((k) => go(shake, k, 62, Easing.linear))));
      await new Promise((r) => setTimeout(r, 130));
      if (!alive.current) return;
      acted = true;
      const ok = await e.act();
      free();
      await shaken;
      if (!alive.current) return;
      if (ok === false) {
        // it couldn't: back where it was
        await run(Animated.parallel([go(x, from.x, 260), go(y, from.y, 260), go(scale, from.size / STORE_PIC, 260)]));
        endFx(e.key);
      } else setBurning(true);
    })();
    return () => {
      if (!acted) free();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Pic x={x} y={y} scale={scale} turn={shake.interpolate({ inputRange: [-1, 1], outputRange: ['-16deg', '16deg'] })} opacity={seen} testID="fx-use">
      <Burnable width={STORE_PIC} height={STORE_PIC} burning={burning} onDone={() => endFx(e.key)}>
        <StorePic id={e.id} />
      </Burnable>
    </Pic>
  );
}

const CROWN = 28;
function Sell({ e, W, H }: { e: Of<'sell'> } & Size) {
  const [x, y, pop] = useMemo(() => [new Animated.Value(e.from.x), new Animated.Value(e.from.y), new Animated.Value(0)], [e]);
  // each crown is thrown out its own way, then flies in, one just after another
  const crowns = useMemo(
    () => Array.from({ length: Math.min(30, e.n) }, (_, i) => {
      const a = (i / Math.min(30, e.n)) * Math.PI * 2 + 0.6;
      return { out: new Animated.Value(0), fly: new Animated.Value(0), dx: Math.cos(a) * (38 + (i % 3) * 12), dy: Math.sin(a) * (34 + (i % 3) * 10) };
    }),
    [e],
  );
  const [to, setTo] = useState<{ x: number; y: number } | null>(null);
  const alive = useAlive();
  useEffect(() => {
    let inYet = false;
    const landed = () => {
      if (!inYet) crownsIn();
      inYet = true;
    };
    void (async () => {
      const r = await cloutRect();
      if (!alive.current) return;
      // (no clout on this screen: they go up and out)
      setTo(r ? { x: r.x + 10, y: r.y + r.h / 2 } : { x: W / 2, y: -40 });
      go(pop, 1, 200, Easing.out(Easing.quad)).start();
      await run(Animated.parallel(crowns.map((c) => go(c.out, 1, 240, Easing.out(Easing.back(1.5))))));
      if (!alive.current) return;
      const flights = crowns.map((c, i) => run(Animated.sequence([Animated.delay(i * 45), go(c.fly, 1, 380, Easing.in(Easing.cubic))])));
      void flights[0]?.then(landed);
      await Promise.all(flights);
      landed();
      if (alive.current) endFx(e.key);
    })();
    return landed;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const at = to ?? { x: W / 2, y: H / 2 };
  return (
    <>
      <Pic x={x} y={y} scale={pop.interpolate({ inputRange: [0, 0.35, 1], outputRange: [e.from.size / STORE_PIC, (e.from.size / STORE_PIC) * 1.2, 0.1] })} opacity={pop.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 1, 0] })}>
        <StorePic id={e.id} />
      </Pic>
      {crowns.map((c, i) => (
        <Animated.View
          key={i}
          testID="fx-crown"
          style={{
            position: 'absolute', left: e.from.x - CROWN / 2, top: e.from.y - CROWN / 2,
            opacity: Animated.multiply(c.out.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 1] }), c.fly.interpolate({ inputRange: [0, 0.9, 1], outputRange: [1, 1, 0] })),
            transform: [
              { translateX: Animated.add(c.out.interpolate({ inputRange: [0, 1], outputRange: [0, c.dx] }), c.fly.interpolate({ inputRange: [0, 1], outputRange: [0, at.x - e.from.x - c.dx] })) },
              { translateY: Animated.add(c.out.interpolate({ inputRange: [0, 1], outputRange: [0, c.dy] }), c.fly.interpolate({ inputRange: [0, 1], outputRange: [0, at.y - e.from.y - c.dy] })) },
              { scale: c.fly.interpolate({ inputRange: [0, 1], outputRange: [1, 0.7] }) },
            ],
          }}
        >
          <Clout size={CROWN} />
        </Animated.View>
      ))}
    </>
  );
}

function Get({ e, W, H }: { e: Of<'get'> } & Size) {
  // (where it starts is known: it's there from the first frame, as its card's picture goes)
  const [x, y, scale, hop, seen] = useMemo(() => {
    const s = e.from && !('then' in e.from) ? spotOr(e.from, { W, H }) : null;
    return [s?.x ?? 0, s?.y ?? 0, s ? s.size / STORE_PIC : 1, 0, s ? 1 : 0].map((v) => new Animated.Value(v));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const alive = useAlive();
  useEffect(() => {
    void (async () => {
      const [start, end] = await Promise.all([e.from, barSpot(e.to.kind, e.to.i)]);
      if (!alive.current) return;
      const from = spotOr(start, { W, H });
      const to = spotOr(end, { W, H });
      x.setValue(from.x);
      y.setValue(from.y);
      scale.setValue(from.size / STORE_PIC);
      seen.setValue(1);
      if (e.lift) await run(Animated.parallel([go(y, from.y - 14, LIFT_MS, Easing.out(Easing.quad)), go(scale, (from.size / STORE_PIC) * 1.15, LIFT_MS, Easing.out(Easing.quad))]));
      if (!alive.current) return;
      const ms = e.lift ? 520 : 420;
      await run(Animated.parallel([go(x, to.x, ms), go(y, to.y, ms, Easing.in(Easing.quad)), go(scale, to.size / STORE_PIC, ms), go(hop, 1, ms)]));
      if (alive.current) endFx(e.key);
    })();
    // (landed, or its screen closed: its place in the bar shows it from here on)
    return () => land(e.to.kind, e.to.i);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Pic x={x} y={y} scale={Animated.multiply(scale, hop.interpolate({ inputRange: [0, 0.4, 1], outputRange: [1, 1.25, 1] }))} opacity={seen} testID="fx-get">
      <StorePic id={e.id} />
    </Pic>
  );
}

function PackOpen({ e, W, H }: { e: Of<'pack'> } & Size) {
  const [x, y, scale, shake, veil, seen] = useMemo(() => [0, 0, 1, 0, 1, 0].map((v) => new Animated.Value(v)), []);
  const [burning, setBurning] = useState(false);
  const alive = useAlive();
  useEffect(() => {
    void (async () => {
      const r = await e.from;
      if (!alive.current) return;
      x.setValue(r ? r.x + r.w / 2 : W / 2);
      y.setValue(r ? r.y + r.h / 2 : H / 2);
      seen.setValue(1);
      await run(Animated.parallel([go(x, W / 2, 320), go(y, H * 0.45, 320), go(scale, 1.25, 320, Easing.out(Easing.back(1.5)))]));
      await run(Animated.sequence([1, -1, 0.6, 0].map((k) => go(shake, k, 60, Easing.linear))));
      if (!alive.current) return;
      setBurning(true);
      go(veil, 0, 450).start();
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <Animated.View style={{ width: W, height: H, backgroundColor: '#0f0b19', opacity: veil }} />
      <Pic x={x} y={y} w={CARD_W} h={CARD_H} scale={scale} turn={shake.interpolate({ inputRange: [-1, 1], outputRange: ['-7deg', '7deg'] })} opacity={seen} testID="fx-pack">
        <Burnable width={CARD_W} height={CARD_H} burning={burning} onDone={() => endFx(e.key)}>
          <PackFace kind={e.pack} count={e.count} />
        </Burnable>
      </Pic>
    </>
  );
}
/** how long the packet takes to start burning: what's in it comes in then */
export const PACK_OPEN_MS = 560;

/** a voucher's stub, from its dashed line down */
const STUB_H = 60;
function Voucher({ e }: { e: Of<'voucher'> } & Size) {
  const [r, setR] = useState<Rect | null>(null);
  const [tear, fall, fly] = useMemo(() => [0, 0, 0].map((v) => new Animated.Value(v)), []);
  const alive = useAlive();
  useEffect(() => {
    void (async () => {
      const at = await e.from;
      if (!alive.current) return;
      if (!at) return endFx(e.key);
      setR(at);
      await run(go(tear, 1, 180, Easing.out(Easing.quad)));
      await Promise.all([run(go(fall, 1, 620, Easing.in(Easing.quad))), run(Animated.sequence([Animated.delay(140), go(fly, 1, 520, Easing.in(Easing.cubic))]))]);
      if (alive.current) endFx(e.key);
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!r) return null;
  const face = <VoucherFace id={e.id} text={e.text} />;
  const top = CARD_H - STUB_H;
  return (
    <>
      <Animated.View testID="fx-voucher" style={[styles.cut, { left: r.x - 4, top: r.y - 4, height: top + 4, transform: [{ translateY: Animated.add(tear.interpolate({ inputRange: [0, 1], outputRange: [0, -7] }), fly.interpolate({ inputRange: [0, 1], outputRange: [0, -r.y - CARD_H] })) }, { translateX: fly.interpolate({ inputRange: [0, 1], outputRange: [0, 90] }) }, { rotate: fly.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '24deg'] }) }] }]}>
        <View style={styles.inCut}>{face}</View>
      </Animated.View>
      <Animated.View style={[styles.cut, { left: r.x - 4, top: r.y + top, height: STUB_H + 8, opacity: fall.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 1, 0] }), transform: [{ translateY: fall.interpolate({ inputRange: [0, 1], outputRange: [0, 240] }) }, { rotate: Animated.add(tear.interpolate({ inputRange: [0, 1], outputRange: [0, 5] }), fall.interpolate({ inputRange: [0, 1], outputRange: [0, 38] })).interpolate({ inputRange: [0, 360], outputRange: ['0deg', '360deg'] }) }] }]}>
        <View style={[styles.inCut, { marginTop: -top }]}>{face}</View>
      </Animated.View>
    </>
  );
}

const THUMB = { w: 44, h: 62 };
function Posts({ e }: { e: Of<'posts'> }) {
  const ks = useMemo(() => e.posts.map(() => new Animated.Value(0)), [e]);
  const alive = useAlive();
  useEffect(() => {
    void run(Animated.stagger(110, ks.map((k) => go(k, 1, 620, Easing.inOut(Easing.quad))))).then(() => alive.current && endFx(e.key));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      {e.posts.map((p, i) => {
        const out = 120 + i * 26;
        const k = ks[i];
        return (
          <Animated.View
            key={p.id}
            testID="fx-post"
            style={[styles.thumb, {
              left: e.from.x - THUMB.w / 2, top: e.from.y - THUMB.h / 2,
              opacity: k.interpolate({ inputRange: [0, 0.08, 0.92, 1], outputRange: [0, 1, 1, 0] }),
              transform: [
                { translateX: k.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, -out * 0.8, -out, -out * 0.75, e.to.x - e.from.x] }) },
                { translateY: k.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -50 - i * 20, e.to.y - e.from.y] }) },
                { rotate: k.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-360deg'] }) },
                { scale: k.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0.4, 1.15, 0.35] }) },
              ],
            }]}
          >
            <PostFace card={p} width={THUMB.w - 4} height={THUMB.h - 4} radius={7} iconSize={11} />
          </Animated.View>
        );
      })}
    </>
  );
}

function Levels({ e, W, H }: { e: Of<'levels'> } & Size) {
  const up = HAND_IDS.filter((id) => (e.after.handLevels?.[id] ?? 0) > (e.before.handLevels?.[id] ?? 0)).reverse();
  const [save, setSave] = useState(e.before);
  const k = useMemo(() => new Animated.Value(0), []);
  const alive = useAlive();
  useEffect(() => {
    const t = setTimeout(() => setSave(e.after), 380);
    void run(Animated.sequence([go(k, 1, 220, Easing.out(Easing.back(1.5))), Animated.delay(1500), go(k, 0, 220)])).then(() => alive.current && endFx(e.key));
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Animated.View testID="fx-levels" style={{ position: 'absolute', left: (W - 300) / 2, top: H * 0.45 + STORE_PIC * 0.8, width: 300, gap: 6, opacity: k.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 1, 1] }), transform: [{ scale: k.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) }] }}>
      {up.map((id) => (
        <View key={id} style={styles.levelBox}>
          <HandLevel save={save} id={id} />
        </View>
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 100 },
  cut: { position: 'absolute', width: CARD_W + 8, overflow: 'hidden' },
  inCut: { padding: 4 },
  thumb: { position: 'absolute', width: THUMB.w, height: THUMB.h, borderRadius: 9, borderWidth: 2, borderColor: '#fff', overflow: 'hidden', backgroundColor: '#222' },
  levelBox: { borderRadius: 14, borderWidth: 2, borderColor: '#fff', backgroundColor: '#1c1828' },
});
