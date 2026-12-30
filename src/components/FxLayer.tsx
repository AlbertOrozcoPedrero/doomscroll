/**
 * The animations that cross a screen (state/fx.ts: what each one is and who asks for it), drawn over every screen. One at
 * the app's root. It takes no touches, but while an object flies to be used: nothing can change under it until it has.
 */
import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { HAND_IDS } from '../game/hands';
import { Rect, Spot, barSpot, cloutRect, crownsIn, CROWNS_FLY_MS, CROWNS_OUT_MS, endFx, land, LIFT_MS, PAID_HOLD_MS, PAID_POP_MS, Playing, rectOf, setAway, useFx } from '../state/fx';
import { useRunStore } from '../state/runStore';
import { cloutSound } from '../sound';
import { FONT } from './AnimeText';
import { Burnable } from './Burnable';
import { CARD_H, CARD_W, PackFace, VoucherFace } from './FriendShop';
import { HandLevel } from './HandLevels';
import { Clout } from './Icons';
import { STORE_PIC, StorePic } from './ItemPic';
import { LiftShadow, StoreShadow } from './LiftShadow';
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

const clout = () => useRunStore.getState().save?.clout ?? 0;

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
            // (a friend pack's faces and a parcel open in their own screens: PackStories, ObjectPackScreen)
            case 'pack': return e.pack === 'friends' || e.pack === 'objects' ? null : <PackOpen key={e.key} e={e} {...size} />;
            case 'voucher': return <Voucher key={e.key} e={e} {...size} />;
            case 'clout': return <Paid key={e.key} e={e} {...size} />;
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
  const [x, y, scale, shake, seen, up] = useMemo(() => [0, 0, 0, 0, 0, 0].map((v) => new Animated.Value(v)), []);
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
      await run(Animated.parallel([go(x, W / 2, 340), go(y, H * 0.45, 340), go(scale, USE_SCALE, 340, Easing.out(Easing.back(1.6))), go(up, 1, 200)]));
      if (!alive.current) return;
      // it shakes once, and does its thing half way through
      const shaken = run(Animated.sequence([1, -1, 0.6, 0].map((k) => go(shake, k, 32, Easing.linear))));
      await new Promise((r) => setTimeout(r, 60));
      if (!alive.current) return;
      acted = true;
      const had = clout();
      const ok = await e.act();
      // (what an object pays doesn't fly: it's yours at once)
      if (clout() > had) cloutSound(clout() - had);
      free();
      await shaken;
      if (!alive.current) return;
      if (ok === false) {
        // it couldn't: back where it was
        await run(Animated.parallel([go(x, from.x, 260), go(y, from.y, 260), go(scale, from.size / STORE_PIC, 260), go(up, 0, 260)]));
        endFx(e.key);
      } else {
        setBurning(true);
        go(up, 0, 400).start();
      }
    })();
    return () => {
      if (!acted) free();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Pic x={x} y={y} scale={scale} turn={shake.interpolate({ inputRange: [-1, 1], outputRange: ['-16deg', '16deg'] })} opacity={seen} testID="fx-use">
      <StoreShadow id={e.id} size={STORE_PIC} up={up} />
      <Burnable width={STORE_PIC} height={STORE_PIC} burning={burning} onDone={() => endFx(e.key)}>
        <StorePic id={e.id} />
      </Burnable>
    </Pic>
  );
}

const CROWN = 28;
/** Where the crowns go: the crown next to your clout (no clout on this screen: up and out) */
const crownsTo = async ({ W }: Size) => {
  const r = await cloutRect();
  return r ? { x: r.x + 10, y: r.y + r.h / 2 } : { x: W / 2, y: -40 };
};
/** What bursts into clout (something sold, a +X): its crowns are thrown out each its own way, then fly in, one just after another.
 *  `onLand`: the first one is in; `onDone`: they all are */
function Crowns({ n, from, to, onLand, onDone }: { n: number; from: { x: number; y: number }; to: { x: number; y: number }; onLand: () => void; onDone: () => void }) {
  const crowns = useMemo(() => {
    const many = Math.max(1, Math.min(30, n));
    return Array.from({ length: many }, (_, i) => {
      const a = (i / many) * Math.PI * 2 + 0.6;
      return { out: new Animated.Value(0), fly: new Animated.Value(0), dx: Math.cos(a) * (38 + (i % 3) * 12), dy: Math.sin(a) * (34 + (i % 3) * 10) };
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const alive = useAlive();
  useEffect(() => {
    void (async () => {
      await run(Animated.parallel(crowns.map((c) => go(c.out, 1, CROWNS_OUT_MS, Easing.out(Easing.back(1.5))))));
      if (!alive.current) return;
      // (many of them go closer together, so they don't take longer)
      const gap = Math.min(45, 450 / crowns.length);
      const flights = crowns.map((c, i) => run(Animated.sequence([Animated.delay(i * gap), go(c.fly, 1, CROWNS_FLY_MS, Easing.in(Easing.cubic))])));
      void flights[0].then(() => {
        if (!alive.current) return;
        cloutSound(n);
        onLand();
      });
      await Promise.all(flights);
      if (alive.current) onDone();
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      {crowns.map((c, i) => (
        <Animated.View
          key={i}
          testID="fx-crown"
          style={{
            position: 'absolute', left: from.x - CROWN / 2, top: from.y - CROWN / 2,
            opacity: Animated.multiply(c.out.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 1] }), c.fly.interpolate({ inputRange: [0, 0.9, 1], outputRange: [1, 1, 0] })),
            transform: [
              { translateX: Animated.add(c.out.interpolate({ inputRange: [0, 1], outputRange: [0, c.dx] }), c.fly.interpolate({ inputRange: [0, 1], outputRange: [0, to.x - from.x - c.dx] })) },
              { translateY: Animated.add(c.out.interpolate({ inputRange: [0, 1], outputRange: [0, c.dy] }), c.fly.interpolate({ inputRange: [0, 1], outputRange: [0, to.y - from.y - c.dy] })) },
              { scale: c.fly.interpolate({ inputRange: [0, 1], outputRange: [1, 0.7] }) },
            ],
          }}
        >
          <LiftShadow w={CROWN - 8} h={CROWN - 10} x={4} y={5} r={9} dx={5} dy={10} blur={7} />
          <Clout size={CROWN} outline="#fff" />
        </Animated.View>
      ))}
    </>
  );
}

function Sell({ e, W, H }: { e: Of<'sell'> } & Size) {
  const [x, y, pop] = useMemo(() => [new Animated.Value(e.from.x), new Animated.Value(e.from.y), new Animated.Value(0)], [e]);
  const [to, setTo] = useState<{ x: number; y: number } | null>(null);
  const alive = useAlive();
  const inYet = useRef(false);
  const landed = () => {
    if (!inYet.current) crownsIn();
    inYet.current = true;
  };
  useEffect(() => {
    void crownsTo({ W, H }).then((t) => {
      if (!alive.current) return;
      setTo(t);
      go(pop, 1, 200, Easing.out(Easing.quad)).start();
    });
    return landed;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <Pic x={x} y={y} scale={pop.interpolate({ inputRange: [0, 0.35, 1], outputRange: [e.from.size / STORE_PIC, (e.from.size / STORE_PIC) * 1.2, 0.1] })} opacity={pop.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 1, 0] })}>
        <StoreShadow id={e.id} size={STORE_PIC} />
        <StorePic id={e.id} />
      </Pic>
      {to && <Crowns n={e.n} from={e.from} to={to} onLand={landed} onDone={() => endFx(e.key)} />}
    </>
  );
}

/** Clout paid: the same box as a hand's dopamine and Rush, in gold, pops up where it's paid and bursts into its crowns, as something sold does */
function Paid({ e, W, H }: { e: Of<'clout'> } & Size) {
  const [at, setAt] = useState<{ from: Spot; to: { x: number; y: number } } | null>(null);
  const [burst, setBurst] = useState(false);
  const [v, pop] = useMemo(() => [new Animated.Value(0), new Animated.Value(0)], []);
  const alive = useAlive();
  const inYet = useRef(false);
  const landed = () => {
    if (!inYet.current) e.landed();
    inYet.current = true;
  };
  useEffect(() => {
    void (async () => {
      const [s, to] = await Promise.all([e.from, crownsTo({ W, H })]);
      if (!alive.current) return;
      setAt({ from: spotOr(s, { W, H }), to });
      if (e.now) return setBurst(true);
      await run(Animated.sequence([go(v, 1, PAID_POP_MS, Easing.out(Easing.quad)), Animated.delay(PAID_HOLD_MS)]));
      if (!alive.current) return;
      setBurst(true);
      go(pop, 1, 200, Easing.out(Easing.quad)).start();
    })();
    return landed;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!at) return null;
  const { from, to } = at;
  return (
    <>
      {!e.now && <Animated.View
        testID="fx-clout"
        style={[styles.paidAt, {
          left: from.x - 70, top: from.y - 24,
          opacity: Animated.multiply(v.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }), pop.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 1, 0] })),
          transform: [{ scale: Animated.multiply(v.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0.3, 1.25, 1] }), pop.interpolate({ inputRange: [0, 0.35, 1], outputRange: [1, 1.2, 0.1] })) }],
        }]}
      >
        <View style={styles.paid}>
          <Text style={styles.paidText} numberOfLines={1}>+{e.n}</Text>
          <Clout size={24} outline="#fff" />
        </View>
      </Animated.View>}
      {burst && <Crowns n={e.n} from={from} to={to} onLand={landed} onDone={() => endFx(e.key)} />}
    </>
  );
}

function Get({ e, W, H }: { e: Of<'get'> } & Size) {
  // (where it starts is known: it's there from the first frame, as its card's picture goes)
  const [x, y, scale, hop, seen, up] = useMemo(() => {
    const s = e.from && !('then' in e.from) ? spotOr(e.from, { W, H }) : null;
    return [s?.x ?? 0, s?.y ?? 0, s ? s.size / STORE_PIC : 1, 0, s ? 1 : 0, 0].map((v) => new Animated.Value(v));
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
      go(up, 1, LIFT_MS).start();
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
      <StoreShadow id={e.id} size={STORE_PIC} up={Animated.multiply(up, hop.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }))} />
      <StorePic id={e.id} />
    </Pic>
  );
}

function PackOpen({ e, W, H }: { e: Of<'pack'> } & Size) {
  const [x, y, scale, shake, veil, seen, up] = useMemo(() => [0, 0, 1, 0, 1, 0, 0].map((v) => new Animated.Value(v)), []);
  const [burning, setBurning] = useState(false);
  const alive = useAlive();
  useEffect(() => {
    void (async () => {
      const r = await e.from;
      if (!alive.current) return;
      x.setValue(r ? r.x + r.w / 2 : W / 2);
      y.setValue(r ? r.y + r.h / 2 : H / 2);
      seen.setValue(1);
      await run(Animated.parallel([go(x, W / 2, 320), go(y, H * 0.45, 320), go(scale, 1.25, 320, Easing.out(Easing.back(1.5))), go(up, 1, 200)]));
      await run(Animated.sequence([1, -1, 0.6, 0].map((k) => go(shake, k, 60, Easing.linear))));
      if (!alive.current) return;
      setBurning(true);
      go(veil, 0, 450).start();
      go(up, 0, 400).start();
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <Animated.View style={{ width: W, height: H, backgroundColor: '#0f0b19', opacity: veil }} />
      <Pic x={x} y={y} w={CARD_W} h={CARD_H} scale={scale} turn={shake.interpolate({ inputRange: [-1, 1], outputRange: ['-7deg', '7deg'] })} opacity={seen} testID="fx-pack">
        <LiftShadow w={CARD_W} h={CARD_H} r={19} up={up} />
        <Burnable width={CARD_W} height={CARD_H} burning={burning} onDone={() => endFx(e.key)}>
          <PackFace kind={e.pack} count={e.count} seed={e.seed} />
        </Burnable>
      </Pic>
    </>
  );
}
/** how long the packet takes to start burning: what's in it comes in then */
export const PACK_OPEN_MS = 560;

/** a voucher's stub, from its dashed line down */
const STUB_H = 60;
/** It snaps in two along its dashed line, the pieces come apart, and both burn where they are: the next one is under them */
function Voucher({ e }: { e: Of<'voucher'> } & Size) {
  const [r, setR] = useState<Rect | null>(null);
  const [burning, setBurning] = useState(false);
  const [snap, up] = useMemo(() => [new Animated.Value(0), new Animated.Value(0)], []);
  const left = useRef(2);
  const alive = useAlive();
  useEffect(() => {
    void (async () => {
      const at = await e.from;
      if (!alive.current) return;
      if (!at) return endFx(e.key);
      setR(at);
      go(up, 1, 120).start();
      await run(go(snap, 1, 170, Easing.out(Easing.back(2.5))));
      if (!alive.current) return;
      setBurning(true);
      go(up, 0, 400).start();
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!r) return null;
  const top = CARD_H - STUB_H;
  // (4 px of room all round, for its edge and shadow)
  const piece = (from: number, h: number, dy: number, turn: string, testID: string) => (
    <Animated.View testID={testID} style={{ position: 'absolute', left: r.x - 4, top: r.y + from, transform: [{ translateY: snap.interpolate({ inputRange: [0, 1], outputRange: [0, dy] }) }, { rotate: snap.interpolate({ inputRange: [0, 1], outputRange: ['0deg', turn] }) }, { scale: snap.interpolate({ inputRange: [0, 1], outputRange: [1, 1.05] }) }] }}>
      <LiftShadow w={CARD_W} h={h - 8} x={4} y={4} r={16} dx={8} dy={14} up={up} />
      <Burnable width={CARD_W + 8} height={h} burning={burning} onDone={() => --left.current === 0 && endFx(e.key)}>
        <View style={{ width: CARD_W + 8, height: h, overflow: 'hidden' }}>
          <View style={{ position: 'absolute', left: 4, top: -from }}>
            <VoucherFace id={e.id} text={e.text} />
          </View>
        </View>
      </Burnable>
    </Animated.View>
  );
  return (
    <>
      {piece(-4, top + 4, -9, '-4deg', 'fx-voucher')}
      {piece(top, STUB_H + 8, 9, '6deg', 'fx-voucher-stub')}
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
  thumb: { position: 'absolute', width: THUMB.w, height: THUMB.h, borderRadius: 9, borderWidth: 2, borderColor: '#fff', backgroundColor: '#222', boxShadow: '5px 10px 10px 2px rgba(0,0,0,0.5)' },
  paidAt: { position: 'absolute', width: 140, height: 48, alignItems: 'center', justifyContent: 'center' },
  paid: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 14, paddingVertical: 2, borderRadius: 12, borderWidth: 3, borderColor: '#fff', backgroundColor: '#d99a00' },
  paidText: { color: '#fff', fontFamily: FONT.black, fontSize: 28, lineHeight: 36 },
  levelBox: { borderRadius: 14, borderWidth: 2, borderColor: '#fff', backgroundColor: '#1c1828' },
});
