/**
 * Final Boarding (after the crowd runner ads): your followers follow you through the airport. Slide them through the better
 * gate of each pair and past what's in the way, and fill the plane. Rules: boardingLogic.ts; this draws it in perspective.
 */
import { ReactNode, useMemo, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { haptic } from '../../haptics';
import { Circle, Defs, G, Line, LinearGradient, Path, Polygon, Rect, Stop } from 'react-native-svg';
import { rngFor } from '../../game/rng';
import { FONT, INK, OutlinedText } from '../AnimeText';
import { CHIBI } from '../characterArt.generated';
import { Pic } from '../Pic';
import { S, sticker } from '../Sticker';
import { Block, Boarding, crowdR, newBoarding, Op, steer, stepBoarding } from './boardingLogic';
import { Actor, AdProps, BH, Board, BW, chibi, extras, Ground, Hand, Hud, picsOf, Poses, sprite, starOf, TheEnd, useBoard, useLoop } from './kit';
import type { MinigameProps } from './registry';
import { tr } from '../../i18n';

/** the passengers from behind, in two steps */
const RUNNER: Record<string, Poses> = {
  priya: { run: sprite(require('../../../assets/sprites/priya/run1.webp')), run2: sprite(require('../../../assets/sprites/priya/run2.webp')), win: sprite(require('../../../assets/sprites/priya/back-cheer.webp')), lose: sprite(require('../../../assets/sprites/priya/tired.webp')) },
  pranav: { run: sprite(require('../../../assets/sprites/pranav/run1.webp')), run2: sprite(require('../../../assets/sprites/pranav/run2.webp')), win: sprite(require('../../../assets/sprites/pranav/back-cheer.webp')), lose: sprite(require('../../../assets/sprites/pranav/tired.webp')) },
  lena: { run: sprite(require('../../../assets/sprites/lena/run1.webp')), run2: sprite(require('../../../assets/sprites/lena/run2.webp')), win: sprite(require('../../../assets/sprites/lena/back-cheer.webp')), lose: sprite(require('../../../assets/sprites/lena/tired.webp')) },
  lars: { run: sprite(require('../../../assets/sprites/lars/run1.webp')), run2: sprite(require('../../../assets/sprites/lars/run2.webp')), win: sprite(require('../../../assets/sprites/lars/back-cheer.webp')), lose: sprite(require('../../../assets/sprites/lars/tired.webp')) },
  juno: { run: sprite(require('../../../assets/sprites/juno/run1.webp')), run2: sprite(require('../../../assets/sprites/juno/run2.webp')), win: sprite(require('../../../assets/sprites/juno/back-cheer.webp')), lose: sprite(require('../../../assets/sprites/juno/tired.webp')) },
  jude: { run: sprite(require('../../../assets/sprites/jude/run1.webp')), run2: sprite(require('../../../assets/sprites/jude/run2.webp')), win: sprite(require('../../../assets/sprites/jude/back-cheer.webp')), lose: sprite(require('../../../assets/sprites/jude/tired.webp')) },
  mateo: { run: sprite(require('../../../assets/sprites/mateo/run1.webp')), run2: sprite(require('../../../assets/sprites/mateo/run2.webp')), win: sprite(require('../../../assets/sprites/mateo/back-cheer.webp')), lose: sprite(require('../../../assets/sprites/mateo/tired.webp')) },
  marisol: { run: sprite(require('../../../assets/sprites/marisol/run1.webp')), run2: sprite(require('../../../assets/sprites/marisol/run2.webp')), win: sprite(require('../../../assets/sprites/marisol/back-cheer.webp')), lose: sprite(require('../../../assets/sprites/marisol/tired.webp')) },
  // the tour group walking the other way
  man: { run: sprite(require('../../../assets/sprites/tourists/man1.webp')), run2: sprite(require('../../../assets/sprites/tourists/man2.webp')), lose: sprite(require('../../../assets/sprites/tourists/man-hit.webp')) },
  guide: { run: sprite(require('../../../assets/sprites/tourists/guide1.webp')), run2: sprite(require('../../../assets/sprites/tourists/guide2.webp')), lose: sprite(require('../../../assets/sprites/tourists/guide-hit.webp')) },
  woman: { run: sprite(require('../../../assets/sprites/tourists/woman1.webp')), run2: sprite(require('../../../assets/sprites/tourists/woman2.webp')), lose: sprite(require('../../../assets/sprites/tourists/woman-hit.webp')) },
};
/** (their sprites, or their chibis if they have none) */
const runner = (id: string): Poses => RUNNER[id] ?? { run: chibi(id, 'excited'), win: chibi(id, 'win'), lose: chibi(id, 'bust') };
const TOUR = ['man', 'guide', 'woman'];
/** which of the two steps */
const stepOf = (p: Poses, wave: number) => (p.run2 && wave < 0 ? 'run2' : 'run');
const THINGS = { trolley: require('../../../assets/sprites/airport/trolley.webp'), wet: require('../../../assets/sprites/airport/sign.webp') };
const DOOR = require('../../../assets/sprites/airport/door.webp');

// the camera: something `d` ahead is `k` as big, and that far up the way
const HORIZON = 178;
const FLOOR = 590;
const HALF = 158;
const F = 13;
const scaleAt = (d: number) => F / Math.max(2, F + d);
const place = (x: number, d: number) => {
  const k = scaleAt(d);
  return { k, x: BW / 2 + x * HALF * k, y: HORIZON + (FLOOR - HORIZON) * k };
};
const SEE = 95;
/** how many of the crowd are drawn */
const DRAWN = 22;

export function FinalBoarding({ b, onEnd, player }: MinigameProps) {
  const cfg = b.playables.boarding;
  const { who, crowd, start } = useMemo(() => {
    const rng = rngFor(Math.random(), 'boarding');
    const who = starOf('priya', player, rng());
    return { who, crowd: extras(player, who, 'travel'), start: newBoarding(cfg, rng) };
  }, [player, cfg]);
  const g = useRef(start).current;
  const over = useRef(0);
  const { at } = useBoard();
  const from = useRef({ x: 0, was: 0 });
  useLoop((dt) => {
    if (!g.result) return stepBoarding(g, dt, cfg);
    over.current += dt;
    if (over.current < 2.2) return;
    onEnd(g.result === 'won');
    return true;
  }, [...picsOf(...[who, ...crowd, ...TOUR].map(runner)), THINGS.trolley, THINGS.wet, DOOR]);
  return (
    <View
      style={StyleSheet.absoluteFill}
      testID="final-boarding"
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => {
        haptic('tap');
        from.current = { x: at(e).x, was: g.x };
      }}
      onResponderMove={(e) => steer(g, from.current.was + (at(e).x - from.current.x) / 110)}
    >
      <Stage s={g} who={who} crowd={crowd} />
      <Hud left={g.since === null ? tr`Followers: ${g.n}` : tr`On board: ${g.boarded}`} right={tr`${g.seats} seats`} testID="boarding-count" />
      {g.result && over.current > 0.7 && <TheEnd src={CHIBI[who][g.result === 'won' ? 'win' : 'bust']!} label={g.result === 'won' ? tr('Full flight!') : tr('Missed it!')} color={g.result === 'won' ? S.gold : '#cfc6ef'} age={over.current - 0.7} />}
    </View>
  );
}

function Stage({ s, who, crowd, children }: { s: Boarding; who: string; crowd: string[]; children?: ReactNode }) {
  const poses = useMemo(() => Object.fromEntries([who, ...crowd, ...TOUR].map((id) => [id, runner(id)])), [who, crowd]);
  const things: { d: number; el: ReactNode }[] = [];
  s.gates.forEach((g, i) => {
    const d = g.z - s.z;
    if (d > -3 && d < SEE) things.push({ d, el: <Gates key={`g${i}`} d={d} ops={g.ops} took={g.took} /> });
  });
  s.blocks.forEach((b, i) => {
    const d = b.z - s.z;
    if (d < -5 || d > SEE) return;
    const p = place(b.x, d);
    things.push({
      d,
      el:
        b.kind === 'tour' ? (
          <View key={`b${i}`} style={StyleSheet.absoluteFill}>
            {TOUR.map((id, j) => <Actor key={id} poses={poses[id]} pose={b.hit ? 'lose' : stepOf(poses[id], Math.sin(s.t * 9 + j))} x={p.x + (j - 1) * 46 * p.k} y={p.y + (j === 1 ? 6 : 0) * p.k} h={104 * p.k} rot={4 * Math.sin(s.t * 9 + j)} />)}
          </View>
        ) : (
          <Thing key={`b${i}`} kind={b.kind} x={p.x} y={p.y} k={p.k} fell={!!b.hit} />
        ),
    });
  });
  // the crowd: you in front, the rest in a bunch behind you
  const inside = s.since === null ? 0 : s.boarded;
  const n = Math.min(DRAWN, Math.max(0, s.n - inside));
  const r = crowdR(s.n);
  const rush = s.since === null ? 0 : Math.min(1, (s.t - s.since) * 1.6);
  const pose = s.result === 'won' ? 'win' : s.result === 'lost' ? 'lose' : 'run';
  const people = Array.from({ length: n }, (_, i) => {
    const a = i * 2.4;
    const q = Math.sqrt((i + 1) / (n + 1));
    return { id: crowd[i % crowd.length], x: s.x + Math.cos(a) * q * r * 0.9, d: -0.9 + Math.sin(a) * q * r * 5.5, i };
  });
  if (s.since === null || s.result === 'lost') people.push({ id: who, x: s.x, d: r * 6.2, i: 99 });
  for (const m of people)
    things.push({
      d: m.d + rush * 7,
      el: <Actor key={`m${m.i}`} poses={poses[m.id]} pose={pose === 'run' ? stepOf(poses[m.id], Math.sin(s.t * 17 + m.i * 2)) : pose} {...at(m.x * (1 - rush), m.d + rush * 7)} h={88 * scaleAt(m.d + rush * 7)} rot={5 * Math.sin(s.t * 17 + m.i * 2)} lift={5 * Math.abs(Math.sin(s.t * 17 + m.i * 1.7))} />,
    });
  things.sort((a, b) => b.d - a.d);
  const me = place(s.x, r * 6.2);
  const pop = s.pop && s.t - s.pop.at < 0.9 ? s.pop : null;
  return (
    <Board>
      <Hall />
      <Floor s={s} />
      <Plane s={s} />
      {things.map((x) => x.el)}
      {s.since === null && !s.result && (
        <View style={{ position: 'absolute', left: me.x - 60, top: me.y - 128, width: 120, alignItems: 'center' }}>
          <View style={[sticker, { backgroundColor: S.pink, borderRadius: 13, paddingHorizontal: 13 }]}>
            <Text style={{ fontFamily: FONT.black, color: '#fff', fontSize: 21, lineHeight: 28 }}>{s.n}</Text>
          </View>
        </View>
      )}
      {pop && pop.by !== 0 && (
        <View style={{ position: 'absolute', left: me.x - 80, width: 160, top: me.y - 176 - 40 * (s.t - pop.at), alignItems: 'center', opacity: Math.min(1, (0.9 - s.t + pop.at) * 4) }}>
          <OutlinedText style={{ color: pop.by > 0 ? '#7dff9a' : '#ff6b7d', fontSize: 36, lineHeight: 48 }} stroke={3}>
            {pop.by > 0 ? `+${pop.by}` : `−${-pop.by}`}
          </OutlinedText>
        </View>
      )}
      {children}
    </Board>
  );
}
const at = (x: number, d: number) => {
  const p = place(x, d);
  return { x: p.x, y: p.y };
};

const label = (op: Op) => `${{ '+': '+', '-': '−', x: '×', '/': '÷' }[op.kind]}${op.n}`;
function Gates({ d, ops, took }: { d: number; ops: [Op, Op]; took?: 0 | 1 }) {
  return (
    <>
      {ops.map((op, i) => {
        const p = place(i ? 0.5 : -0.5, d);
        const w = HALF * 0.94 * p.k;
        const h = 118 * p.k;
        const good = op.kind === '+' || op.kind === 'x';
        // drawn big and scaled down, so the words stay sharp and cheap
        const z = w / 150;
        return (
          <View key={i} style={{ position: 'absolute', left: p.x - w / 2, top: p.y - h, width: 150, height: h / z, transformOrigin: '0% 0%', transform: [{ scale: z }], opacity: took === undefined ? 1 : took === i ? 0.35 : 0.7 }}>
            <View style={[StyleSheet.absoluteFill, { borderWidth: 5, borderColor: '#fff', borderBottomWidth: 0, borderTopLeftRadius: 16, borderTopRightRadius: 16, backgroundColor: good ? 'rgba(60,110,255,0.78)' : 'rgba(229,57,79,0.78)', alignItems: 'center', justifyContent: 'center', boxShadow: `0px 0px 0px 3px ${INK}` }]}>
              <OutlinedText style={{ color: '#fff', fontSize: 44, lineHeight: 56 }} stroke={3}>
                {label(op)}
              </OutlinedText>
              <Text style={{ fontFamily: FONT.black, color: '#fff', fontSize: 17, lineHeight: 22 }}>{op.why}</Text>
            </View>
          </View>
        );
      })}
    </>
  );
}

/** What's in the way */
function Thing({ kind, x, y, k, fell }: { kind: Exclude<Block, 'tour'>; x: number; y: number; k: number; fell: boolean }) {
  const size = (kind === 'trolley' ? 138 : 115) * k;
  return <Pic source={THINGS[kind]} fit="contain" style={{ position: 'absolute', left: x - size / 2, top: y - size * 0.96, width: size, height: size, transformOrigin: '50% 96%', transform: [{ rotate: fell ? '24deg' : '0deg' }] }} />;
}

/** the way, its tiles running towards you, and the moving walkways on it */
function Floor({ s }: { s: Boarding }) {
  const edge = (x: number, d: number) => {
    const p = place(x, d);
    return `${p.x},${p.y}`;
  };
  const near = -6;
  const tiles: number[] = [];
  for (let d = 8 - (s.z % 8); d < SEE; d += 8) tiles.push(d);
  return (
    <Ground>
      <Polygon points={`${edge(-1.06, near)} ${edge(-1.06, 400)} ${edge(1.06, 400)} ${edge(1.06, near)}`} fill="#e9f0ff" stroke="#2451b3" strokeWidth={9} />
      {s.walks.map((w, i) => {
        const a = Math.max(near, w.from - s.z);
        const z = Math.min(SEE, w.to - s.z);
        if (z <= near || a >= SEE) return null;
        const [l, r] = w.side ? [0.02, 0.98] : [-0.98, -0.02];
        const steps: number[] = [];
        for (let d = 3 - ((s.z * 0.4) % 3); d < z; d += 3) if (d > a) steps.push(d);
        return (
          <G key={i}>
            <Polygon points={`${edge(l, a)} ${edge(l, z)} ${edge(r, z)} ${edge(r, a)}`} fill="#4b556e" stroke={INK} strokeWidth={3} />
            {steps.map((d, j) => {
              const m = place((l + r) / 2, d + 1);
              const p = place(l + 0.2, d);
              const q = place(r - 0.2, d);
              return <Path key={j} d={`M${p.x} ${p.y}L${m.x} ${m.y - 6 * m.k}L${q.x} ${q.y}`} stroke={S.gold} strokeWidth={5 * m.k} fill="none" />;
            })}
          </G>
        );
      })}
      {tiles.map((d, i) => {
        const l = place(-1.03, d);
        const r = place(1.03, d);
        return <Line key={i} x1={l.x} x2={r.x} y1={l.y} y2={l.y} stroke="#b9c9ee" strokeWidth={Math.max(0.6, 2.4 * l.k)} />;
      })}
      <Line x1={BW / 2} y1={place(0, 400).y} x2={BW / 2} y2={place(0, near).y} stroke="#b9c9ee" strokeWidth={2} />
    </Ground>
  );
}

/** The plane at the end: it gets closer, and its door is where everybody goes */
function Plane({ s }: { s: Boarding }) {
  const p = place(0, Math.max(6, s.end + 9 - s.z));
  const k = Math.max(0.2, p.k * 1.9);
  const size = 310 * k;
  const gone = s.result === 'lost' && s.since !== null ? 60 : 0;
  return <Pic source={DOOR} fit="contain" style={{ position: 'absolute', left: p.x - size / 2, top: p.y - size * 0.92 - gone, width: size, height: size }} />;
}

function Hall() {
  return useMemo(
    () => (
      <Ground>
        <Defs>
          <LinearGradient id="boarding-floor" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#2451b3" />
            <Stop offset="1" stopColor="#6fb2ff" />
          </LinearGradient>
        </Defs>
        <Rect x={-200} y={-200} width={760} height={400} fill="#ffbf80" />
        <Circle cx={110} cy={104} r={26} fill="#fff1c2" />
        {[-100, -10, 80, 170, 260, 350, 440].map((x) => <Rect key={x} x={x} y={-200} width={9} height={HORIZON + 200} fill="#22397a" />)}
        <Rect x={-210} y={HORIZON} width={780} height={BH + 300} fill="url(#boarding-floor)" stroke={INK} strokeWidth={4} />
      </Ground>
    ),
    [],
  );
}

const DEMO = ['juno', 'marisol', 'lena'];
/** The ad: the hand steers everybody into the bad gate, and then into the trolley */
export function BoardingAd({ b, t, still }: AdProps) {
  const cfg = b.playables.boarding;
  const s = useMemo(() => {
    const s = newBoarding(cfg, rngFor(2, 'boarding-ad'));
    s.n = 24;
    s.z = 20;
    s.gates[0].ops = [{ kind: 'x', n: 2, why: tr('group photo') }, { kind: '/', n: 2, why: tr('middle seat') }];
    s.blocks[0] = { z: 45, x: 0.4, kind: 'trolley' };
    for (let k = 0; k < Math.floor(t * 30); k++) {
      if (k > 10) steer(s, 0.6);
      stepBoarding(s, 1 / 30, cfg);
    }
    return s;
  }, [cfg, t]);
  return (
    <Stage s={s} who="priya" crowd={DEMO}>
      {!still && <Hand x={150 + 80 * s.x} y={630} down={t > 0.3} />}
    </Stage>
  );
}
