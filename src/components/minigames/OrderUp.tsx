/**
 * Order Up! (after the café games): influencers sit down, order, take a picture and leave. Tap a dish to pick it up, tap a
 * table to take it there; taps queue up and the waiter runs them. Rules: orderLogic.ts.
 */
import { ReactNode, useMemo, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { haptic } from '../../haptics';
import { Ellipse, Line, Path, Rect } from 'react-native-svg';
import { rngFor } from '../../game/rng';
import { FONT, INK } from '../AnimeText';
import { CHIBI } from '../characterArt.generated';
import { Pic } from '../Pic';
import { S, sticker, stickerSm } from '../Sticker';
import { Actor, AdProps, Board, chibi, extras, Ground, Hand, Hud, picsOf, Poses, Say, sprite, starOf, TheEnd, useBoard, useLoop } from './kit';
import { Customer, LEAVE_S, newOrder, Order, SLOT_X, stepOrder, Stop, TABLES, tapStop } from './orderLogic';
import type { MinigameProps } from './registry';
import { tr } from '../../i18n';

const DISH: Record<string, number> = {
  coffee: require('../../../assets/sprites/dishes/coffee.webp'),
  croissant: require('../../../assets/sprites/dishes/croissant.webp'),
  ramen: require('../../../assets/sprites/dishes/ramen.webp'),
  cake: require('../../../assets/sprites/dishes/cake.webp'),
  burger: require('../../../assets/sprites/dishes/burger.webp'),
  salad: require('../../../assets/sprites/dishes/salad.webp'),
  boba: require('../../../assets/sprites/dishes/boba.webp'),
  pancakes: require('../../../assets/sprites/dishes/pancakes.webp'),
  sushi: require('../../../assets/sprites/dishes/sushi.webp'),
};
const WAITER: Record<string, Poses> = {
  bianca: { idle: sprite(require('../../../assets/sprites/bianca/stand.webp')), run: sprite(require('../../../assets/sprites/bianca/side1.webp')), run2: sprite(require('../../../assets/sprites/bianca/side2.webp')), win: sprite(require('../../../assets/sprites/bianca/cheer.webp')), lose: sprite(require('../../../assets/sprites/bianca/panic.webp')) },
  bruno: { idle: sprite(require('../../../assets/sprites/bruno/stand.webp')), run: sprite(require('../../../assets/sprites/bruno/side1.webp')), run2: sprite(require('../../../assets/sprites/bruno/side2.webp')), win: sprite(require('../../../assets/sprites/bruno/cheer.webp')), lose: sprite(require('../../../assets/sprites/bruno/panic.webp')) },
};
/** where their tray is: how far to the side they look, and how high */
const TRAY: Record<string, { idle: [number, number]; run: [number, number] }> = {
  bianca: { idle: [-21, 81], run: [28, 81] },
  bruno: { idle: [-24, 97], run: [35, 97] },
};
const LAMP = require('../../../assets/sprites/cafe/lamp.webp');
/** (their sprites, or their chibis if they have none) */
const waiter = (id: string): Poses => WAITER[id] ?? ({ idle: chibi(id, 'hello'), run: chibi(id, 'excited'), win: chibi(id, 'win'), lose: chibi(id, 'bust') });
const guest = (id: string): Poses => ({ waiting: chibi(id, 'hello'), happy: chibi(id, 'win'), angry: chibi(id, 'bust') });
const mix = <T,>(rng: () => number, l: T[]) => l.map((x) => [rng(), x] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1]);

export function OrderUp({ b, onEnd, player }: MinigameProps) {
  const cfg = b.playables.orderUp;
  const { rng, who, guests, start } = useMemo(() => {
    const rng = rngFor(Math.random(), 'order');
    const who = starOf('bianca', player, rng());
    return { rng, who, guests: mix(rng, extras(player, who)).slice(0, 9), start: newOrder(cfg, mix(rng, Object.keys(DISH))) };
  }, [player, cfg]);
  const g = useRef(start).current;
  const over = useRef(0);
  const { at } = useBoard();
  useLoop((dt) => {
    if (!g.result) return stepOrder(g, dt, cfg, rng);
    over.current += dt;
    if (over.current < 2.2) return;
    onEnd(g.result === 'won');
    return true;
  }, [LAMP, ...g.counter.map((d) => DISH[d.dish]), ...picsOf(waiter(who), ...guests.map(guest))]);
  const left = Math.max(0, cfg.seconds - g.t);
  return (
    <View
      style={StyleSheet.absoluteFill}
      testID="order-up"
      onStartShouldSetResponder={() => true}
      onResponderGrant={(e) => {
        const stop = stopAt(at(e));
        if (!stop) return;
        haptic('tap');
        tapStop(g, stop);
      }}
    >
      <Stage s={g} who={who} guests={guests} />
      <Hud left={tr`Served ${g.served} of ${cfg.goal}`} right={`${g.angry}/${cfg.maxAngry}   ${Math.ceil(left)} s`} icon="heartBroken" low={left <= 5 || g.angry === cfg.maxAngry - 1} testID="order-served" />
      {g.result && over.current > 0.8 && <TheEnd src={CHIBI[who][g.result === 'won' ? 'win' : 'bust']!} label={g.result === 'won' ? tr('Five stars!') : tr('One star…')} color={g.result === 'won' ? S.gold : '#cfc6ef'} age={over.current - 0.8} />}
    </View>
  );
}

/** what's under a finger: a dish on the counter, or a table with whoever sits there */
function stopAt({ x, y }: { x: number; y: number }): Stop | null {
  if (y > 596) return { kind: 'dish', i: Math.max(0, Math.min(3, Math.floor((x - 8) / 86))) };
  if (y < 140) return null;
  const i = (y < 350 ? 0 : 2) + (x < 180 ? 0 : 1);
  return { kind: 'table', i };
}

function Stage({ s, who, guests, children }: { s: Order; who: string; guests: string[]; children?: ReactNode }) {
  const me = useMemo(() => waiter(who), [who]);
  const run = s.me.moving;
  const step = Math.sin(s.t * 26);
  const tray = TRAY[who]?.[run ? 'run' : 'idle'];
  const going = new Set(s.queue.map((q) => `${q.kind}${q.i}`));
  const waiterView = (
    <View key="me" style={StyleSheet.absoluteFill}>
      <Actor poses={me} pose={s.result ? (s.result === 'won' ? 'win' : 'lose') : run ? (me.run2 && step < 0 ? 'run2' : 'run') : 'idle'} x={s.me.x} y={s.me.y} h={126} flip={s.me.dir < 0} rot={run ? 5 * step : 0} lift={run ? 6 * Math.abs(step) : 0} />
      {/* (at the end their hands are up, without the tray) */}
      {(tray && s.result ? [] : s.hands).map((d, i) => {
        // on the tray, or one in each hand
        const x = tray ? tray[0] * s.me.dir + (s.hands.length > 1 ? (i ? 14 : -14) : 0) : i ? 42 : -42;
        const y = tray ? tray[1] + 42 : 96;
        return <Pic key={i} source={DISH[d]} fit="contain" style={{ position: 'absolute', width: 48, height: 48, left: s.me.x - 24 + x, top: s.me.y - y - (run ? 6 * Math.abs(step) : 0) }} />;
      })}
    </View>
  );
  const table = (i: number) => {
    const p = TABLES[i];
    const c = s.tables[i].c;
    return (
      <View key={i} style={StyleSheet.absoluteFill}>
        {c && <Guest c={c} t={s.t} id={guests[(c.n - 1) % guests.length]} x={p.x} y={p.y} />}
        <Ground>
          <Path d={`M${p.x - 62} ${p.y + 2} v10 a62 22 0 0 0 124 0 v-10`} fill="#b02a5c" stroke={INK} strokeWidth={4} />
          <Ellipse cx={p.x} cy={p.y} rx={62} ry={22} fill={going.has(`table${i}`) ? '#ffe9a8' : '#fff'} stroke={INK} strokeWidth={4} />
        </Ground>
        {c && <Wants c={c} t={s.t} x={p.x} y={p.y} />}
      </View>
    );
  };
  // far to near: whoever is lower on the screen is in front
  const rows = [
    { y: TABLES[0].y + 10, el: [table(0), table(1)] },
    { y: TABLES[2].y + 10, el: [table(2), table(3)] },
    { y: s.me.y, el: [waiterView] },
  ].sort((a, b) => a.y - b.y);
  const combo = s.t - s.combo.at;
  return (
    <Board>
      <Room />
      {rows.flatMap((r) => r.el)}
      {s.counter.map((d, i) => {
        const wait = d.ready - s.t;
        return (
          <View key={i} style={[sticker, st.slot, { left: SLOT_X[i] - 38 }, going.has(`dish${i}`) && { backgroundColor: '#ffe9a8' }]}>
            <Pic source={DISH[d.dish]} fit="contain" style={{ width: 62, height: 62, opacity: wait > 0 ? 0.28 : 1 }} />
            {wait > 0 && <Text style={st.wait}>{Math.ceil(wait)}</Text>}
          </View>
        );
      })}
      {s.combo.n > 1 && <Say text={tr`Combo ×${s.combo.n}!`} loud x={180} y={176} age={combo / 1.4} />}
      {children}
    </Board>
  );
}

function Guest({ c, t, id, x, y }: { c: Customer; t: number; id: string; x: number; y: number }) {
  const poses = useMemo(() => guest(id), [id]);
  const age = t - c.at;
  const low = c.mood === 'waiting' && c.left / c.of < 0.3;
  const out = c.mood === 'waiting' ? 0 : Math.max(0, (age - LEAVE_S * 0.75) / (LEAVE_S * 0.25));
  return (
    <View style={[StyleSheet.absoluteFill, { opacity: 1 - out }]}>
      <Actor poses={poses} pose={c.mood} x={x} y={y - 6} h={112} shadow={false} rot={low ? 4 * Math.sin(t * 24) : 0} lift={c.mood === 'waiting' ? 0 : 10 * Math.abs(Math.sin(age * 9))} />
      {/* the picture they came for */}
      {c.mood === 'happy' && age < 0.18 && <View style={{ position: 'absolute', left: x - 70, top: y - 130, width: 140, height: 140, borderRadius: 70, backgroundColor: '#fff', opacity: 0.85 }} />}
    </View>
  );
}

/** Their order in a bubble, and their patience under the table */
function Wants({ c, t, x, y }: { c: Customer; t: number; x: number; y: number }) {
  const k = Math.max(0, c.left / c.of);
  if (c.mood !== 'waiting') return <Say text={c.mood === 'happy' ? tr('posted!') : tr('unfollowed!')} loud={c.mood === 'happy'} u={0.78} x={x} y={y - 146} age={(t - c.at) / LEAVE_S} />;
  const w = 52 * c.wants.length + 12;
  const bx = x < 180 ? x + 8 : x - 8;
  return (
    <>
      <View style={[stickerSm, st.bubble, { width: w, left: Math.max(6, Math.min(354 - w, bx - w / 2)), top: y - 158 }, c.critic && { backgroundColor: S.gold }]}>
        {c.wants.map((d, i) => (
          <Pic key={i} source={DISH[d]} fit="contain" style={{ width: 48, height: 48 }} />
        ))}
      </View>
      {c.critic && <Text style={[st.critic, { left: x - 60, top: y - 14 }]}>{tr('food critic')}</Text>}
      <View style={[st.bar, { left: x - 40, top: y + 34 }]}>
        <View style={{ height: '100%', width: `${k * 100}%`, borderRadius: 5, backgroundColor: k > 0.55 ? '#5ee07a' : k > 0.28 ? S.gold : S.red }} />
      </View>
    </>
  );
}

function Room() {
  return useMemo(
    () => (
      <>
      <Ground>
        <Rect x={-200} y={-200} width={760} height={1100} fill="#ffdcbd" />
        {Array.from({ length: 13 * 13 }, (_, i) => ((i % 13) + Math.floor(i / 13)) % 2 === 0 && <Rect key={i} x={-200 + (i % 13) * 60} y={150 + Math.floor(i / 13) * 60} width={60} height={60} fill="#f7c199" />)}
        <Rect x={-210} y={-210} width={780} height={362} fill="#8a1a4a" stroke={INK} strokeWidth={4} />
        {[-140, -20, 100, 220, 340, 460].map((x) => <Rect key={x} x={x} y={-210} width={60} height={359} fill="#9c2356" />)}
        {[60, 180, 300].map((x) => <Line key={x} x1={x} x2={x} y1={-200} y2={44} stroke={INK} strokeWidth={3.5} />)}
        <Rect x={-210} y={592} width={780} height={400} fill="#b02a5c" stroke={INK} strokeWidth={4} />
        <Rect x={-210} y={592} width={780} height={20} fill="#ff8fb0" stroke={INK} strokeWidth={4} />
      </Ground>
        {[60, 180, 300].map((x) => <Pic key={x} source={LAMP} fit="contain" style={{ position: 'absolute', left: x - 55, top: 22, width: 110, height: 110 }} />)}
      </>
    ),
    [],
  );
}

const DEMO_GUESTS = ['freya', 'lulu', 'juno', 'yara'];
/** The ad: the hand takes a coffee to somebody who wants something else, and they leave */
export function OrderAd({ b, t, still }: AdProps) {
  const cfg = b.playables.orderUp;
  const { s, i } = useMemo(() => {
    const rng = rngFor(5, 'order-ad');
    const s = newOrder(cfg, ['coffee', 'croissant', 'ramen', 'cake']);
    s.tables.forEach((x) => (x.next = 0));
    let i = -1;
    for (let k = 0; k < Math.floor(t * 30); k++) {
      if (k === 1) {
        i = s.tables.findIndex((x) => x.c && x.c.wants[0] !== 'coffee');
        s.tables.forEach((x, n) => x.c && (x.c.left = n === i ? 2.1 : x.c.of * (0.9 - n * 0.14)));
      }
      if (k === 21) tapStop(s, { kind: 'dish', i: 0 });
      if (k === 42) tapStop(s, { kind: 'table', i });
      stepOrder(s, 1 / 30, cfg, rng);
    }
    return { s, i };
  }, [cfg, t]);
  const to = i < 0 ? { x: 180, y: 500 } : TABLES[i];
  const k = Math.min(1, Math.max(0, (t - 0.85) / 0.45));
  const a = { x: SLOT_X[0], y: 650 };
  return (
    <Stage s={s} who="bianca" guests={DEMO_GUESTS}>
      {!still && <Hand x={a.x + (to.x - a.x) * k} y={a.y + (to.y - a.y) * k} down={(t > 0.65 && t < 0.82) || (t > 1.35 && t < 1.55)} />}
    </Stage>
  );
}

const st = StyleSheet.create({
  slot: { position: 'absolute', top: 618, width: 76, height: 72, borderRadius: 16, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  wait: { position: 'absolute', fontFamily: FONT.black, fontSize: 30, lineHeight: 40, color: INK },
  bubble: { position: 'absolute', height: 54, borderRadius: 15, backgroundColor: '#fff', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  critic: { position: 'absolute', width: 120, textAlign: 'center', fontFamily: FONT.black, fontSize: 15, lineHeight: 20, color: INK },
  bar: { position: 'absolute', width: 80, height: 12, borderRadius: 7, borderWidth: 2.5, borderColor: INK, backgroundColor: '#5b3a4a', overflow: 'hidden' },
});
