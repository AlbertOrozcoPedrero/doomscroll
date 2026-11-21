/**
 * Bus: first-person in a seat, looking down the aisle. Everything converges to one vanishing point (VP):
 * the ceiling light, the aisle, the seats and the windows along the left wall. Through the windows the
 * street goes by toward the back of the bus (right → left), in two layers: far buildings slowly, near
 * streetlights and trees fast (parallax). The seat in front and your lap are at the bottom.
 * Night: lit interior, dark street with lit windows and streetlights. Morning: daylight, blue sky, trees.
 *
 * Layers (back → front): the street (moving) → the bus with the left windows cut out of it (so the street only
 * shows through the glass) → seat in front + your lap → swinging straps.
 */
import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { forever, NATIVE } from './forever';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { SCENE_H, SCENE_W, sceneToScreen, TimeOfDay, Weather } from '../BedroomScene';

/** Where the phone rests (on your lap), in scene coordinates */
export const BUS_PHONE_REST = { x: 286, y: 712 };

/** Vanishing point (the end of the aisle) */
const VP = { x: 240, y: 272 };
/** Lines on the left wall, all through VP: y = y0 + (VP.y − y0)·x / VP.x */
const line = (y0: number) => (x: number) => y0 + ((VP.y - y0) * x) / VP.x;
const ceil = line(108);
const winTop = line(150);
const winBot = line(470);
const wallBot = line(700);
/** The windows along the wall: [near x, far x] (perspective makes the far one narrower) */
const WINDOWS: [number, number][] = [
  [4, 118],
  [132, 192],
  [200, 222],
];
/** Box the street is drawn in (covers every window) */
const BOX = { x: 0, y: 140, w: 226, h: 340 };
/** One loop of each street layer, in scene units (each layer is drawn twice, side by side) */
const FAR = 300;
const NEAR = 240;

const NIGHT = { ceiling: '#222a44', wall: ['#2c3556', '#1c2340'], wallSide: '#232b4a', floor: '#151a2c', seat: ['#2f4a8c', '#1d2f62'], seatTop: '#3d5aa6', pole: '#e8b72e', light: '#dfe9ff', frame: '#11162a', jeans: '#2e3f66', sky: ['#0d1430', '#1a2450'] };
const DAY = { ceiling: '#d7dde6', wall: ['#e6eaf0', '#cfd6e0'], wallSide: '#c3cbd8', floor: '#9aa3b2', seat: ['#3f63b8', '#2a4789'], seatTop: '#5a7fd6', pole: '#f4c430', light: '#ffffff', frame: '#4a5468', jeans: '#3a5584', sky: ['#7cc7ff', '#d6f0ff'] };
type Palette = typeof NIGHT;

const quad = (x0: number, x1: number, top: (x: number) => number, bot: (x: number) => number) => `M${x0} ${top(x0)} L${x1} ${top(x1)} L${x1} ${bot(x1)} L${x0} ${bot(x0)} Z`;

export function BusScene({ width, height, weather = 'clear', time = 'night', animate = false, event = null }: { width: number; height: number; weather?: Weather; time?: TimeOfDay; animate?: boolean; event?: string | null }) {
  const day = time === 'morning';
  const c = day ? DAY : NIGHT;
  if (day) weather = 'clear';
  const sway = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!animate) return;
    sway.setValue(0);
    const l = forever(
      Animated.sequence([
        Animated.timing(sway, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE }),
        Animated.timing(sway, { toValue: -1, duration: 1700, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE }),
        Animated.timing(sway, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE }),
      ]),
    );
    l.start();
    return () => l.stop();
  }, [animate, sway]);
  const s = sceneToScreen(width, height, 0, 0).s;
  const svg = (children: React.ReactNode, defs?: React.ReactNode) => (
    <Svg width={width} height={height} viewBox={`0 0 ${SCENE_W} ${SCENE_H}`} preserveAspectRatio="xMidYMid slice" style={StyleSheet.absoluteFill}>
      {defs && <Defs>{defs}</Defs>}
      {children}
    </Svg>
  );
  const holes = WINDOWS.map(([a, b]) => quad(a, b, winTop, winBot)).join(' ');
  // the left wall, from the near edge to the far end, with the windows cut out
  const wall = `M0 ${ceil(0) - 20} L${VP.x - 16} ${ceil(VP.x - 16)} L${VP.x - 16} ${wallBot(VP.x - 16)} L0 ${wallBot(0) + 40} Z ${holes}`;

  return (
    <View style={{ width, height, overflow: 'hidden' }}>
      {/* the whole bus bobs a little */}
      <Animated.View style={{ width, height, transform: [{ translateY: sway.interpolate({ inputRange: [-1, 1], outputRange: [-1.2 * s, 1.2 * s] }) }] }}>
        {/* The street, moving: drawn first, it only shows through the window holes in the bus drawn on top */}
        <Street width={width} height={height} weather={weather} day={day} animate={animate} />

        {/* Interior: ceiling with its light strip, the front of the bus, the aisle, seats on the right */}
        {svg(
          <>
            {/* the body of the bus, with the left windows cut out (the street behind shows through) */}
            <Path d={`M-10 -10 L${SCENE_W + 10} -10 L${SCENE_W + 10} ${SCENE_H + 10} L-10 ${SCENE_H + 10} Z ${holes}`} fill={c.wallSide} fillRule="evenodd" />
            <Path d={wall} fill="url(#uWall)" fillRule="evenodd" />
            {WINDOWS.map(([a, b], i) => (
              <Path key={i} d={quad(a, b, winTop, winBot)} fill="none" stroke={c.frame} strokeWidth={Math.max(3, 9 - i * 3)} strokeLinejoin="round" />
            ))}
            {/* glass reflection, a streak on each window */}
            {WINDOWS.map(([a, b], i) => (
              <Path key={`r${i}`} d={`M${a + (b - a) * 0.15} ${winBot(a + (b - a) * 0.15) - 10} L${a + (b - a) * 0.45} ${winTop(a + (b - a) * 0.45) + 8}`} stroke="#ffffff" strokeWidth={4 - i} opacity={day ? 0.35 : 0.12} strokeLinecap="round" />
            ))}
            {/* window ledge */}
            <Path d={`M0 ${winBot(0) + 8} L${VP.x - 16} ${winBot(VP.x - 16) + 2}`} stroke={c.frame} strokeWidth="6" opacity={0.7} />
            {/* the line map under the window: the route, its stops and where you are (the "Your stop?" event) */}
            <LineMap day={day} highlight={event === 'bus.stop'} />
            <Path d={`M0 0 L390 0 L390 ${line(60)(VP.x) - 40} L${VP.x + 40} ${VP.y - 30} L${VP.x - 16} ${VP.y - 30} L0 ${ceil(0)} Z`} fill={c.ceiling} />
            <Path d={`M120 30 L330 18 L${VP.x + 14} ${VP.y - 44} L${VP.x - 8} ${VP.y - 44} Z`} fill={c.light} opacity={day ? 0.55 : 0.85} />
            <Ellipse cx="250" cy="110" rx="130" ry="70" fill="url(#uLamp)" />
            {/* front of the bus: windscreen + the stop display */}
            <Rect x={VP.x - 16} y={VP.y - 30} width="62" height="44" rx="4" fill="url(#uSky)" />
            <Rect x={VP.x - 12} y={VP.y - 44} width="54" height="10" rx="3" fill="#120c06" />
            {[0, 1, 2, 3, 4, 5, 6].map((i) => <Rect key={i} x={VP.x - 8 + i * 7} y={VP.y - 41} width="4" height="4" rx="1" fill="#ff9a2e" opacity={i % 3 === 2 ? 0.35 : 0.95} />)}
            {/* the aisle floor, narrowing to the front */}
            <Path d={`M${VP.x - 16} ${VP.y + 14} L${VP.x + 46} ${VP.y + 14} L390 600 L390 844 L60 844 Z`} fill={c.floor} />
            <Path d={`M${VP.x + 15} ${VP.y + 14} L250 844`} stroke={day ? '#c9a33a' : '#7a6420'} strokeWidth="3" opacity={0.6} />
            {/* the right wall's windows, far away (a strip of glass) */}
            <Path d={`M${VP.x + 46} ${VP.y - 18} L390 150 L390 300 L${VP.x + 46} ${VP.y + 4} Z`} fill="url(#uSky)" opacity={0.75} />
            {/* seats ahead on the right, receding */}
            {[
              { x: 300, y: 296, w: 46, h: 38 },
              { x: 318, y: 324, w: 70, h: 58 },
              { x: 340, y: 372, w: 100, h: 88 },
            ].map((r, i) => (
              <G key={i}>
                <Rect x={r.x} y={r.y} width={r.w} height={r.h} rx={r.w * 0.18} fill="url(#uSeat)" />
                <Rect x={r.x} y={r.y} width={r.w} height={r.h * 0.18} rx={r.w * 0.12} fill={c.seatTop} />
              </G>
            ))}
            {/* rail + poles */}
            <Path d={`M140 ${ceil(140) + 6} L${VP.x - 20} ${ceil(VP.x - 20) + 4}`} stroke={c.pole} strokeWidth="4" strokeLinecap="round" />
            <Rect x="296" y="70" width="9" height="560" rx="4" fill={c.pole} />
            <Rect x="356" y="30" width="13" height="780" rx="6" fill={c.pole} />
            <Rect x="358" y="30" width="4" height="780" fill="#ffffff" opacity={0.3} />
          </>,
          <>
            <LinearGradient id="uSeat" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={c.seat[0]} />
              <Stop offset="1" stopColor={c.seat[1]} />
            </LinearGradient>
            <LinearGradient id="uSky" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={c.sky[0]} />
              <Stop offset="1" stopColor={c.sky[1]} />
            </LinearGradient>
            <LinearGradient id="uWall" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor={c.wall[0]} />
              <Stop offset="1" stopColor={c.wall[1]} />
            </LinearGradient>
            <RadialGradient id="uLamp" cx="0.5" cy="0.5" r="0.5">
              <Stop offset="0" stopColor={c.light} stopOpacity={day ? 0.25 : 0.5} />
              <Stop offset="1" stopColor={c.light} stopOpacity="0" />
            </RadialGradient>
          </>,
        )}

        {/* Seats ahead on the left, the seat in front of you, your lap */}
        {svg(
          <>
            {[
              { x: 186, y: 300, w: 30, h: 36 },
              { x: 164, y: 320, w: 48, h: 56 },
            ].map((r, i) => (
              <G key={i}>
                <Rect x={r.x} y={r.y} width={r.w} height={r.h} rx={r.w * 0.18} fill="url(#fSeat)" />
                <Rect x={r.x} y={r.y} width={r.w} height={r.h * 0.18} rx={r.w * 0.12} fill={c.seatTop} />
              </G>
            ))}
            <Path d="M-20 520 Q-10 480 40 476 L296 476 Q332 480 338 520 L346 700 L-30 700 Z" fill="url(#fSeat)" />
            <Path d="M-20 520 Q-10 480 40 476 L296 476 Q332 480 338 520 L338 540 L-24 540 Z" fill={c.seatTop} />
            <Rect x="120" y="486" width="96" height="10" rx="5" fill={day ? '#c9d0dc' : '#9aa4bc'} />
            {Array.from({ length: 6 }, (_, r) => Array.from({ length: 10 }, (_, k) => <Circle key={`${r}-${k}`} cx={10 + k * 34 + (r % 2) * 17} cy={560 + r * 24} r="2.2" fill="#ffffff" opacity={0.12} />))}
            {/* the ticket inspector in the aisle, holding out the validator ("Tickets, please!") */}
            {event === 'bus.ticket' && <Inspector />}
            {/* your lap: knees in jeans */}
            <Path d="M-30 844 L10 700 Q30 640 100 636 Q164 640 176 694 L182 844 Z" fill="url(#fThigh)" />
            <Path d="M420 844 L380 700 Q360 640 290 636 Q226 640 214 694 L208 844 Z" fill="url(#fThigh)" />
            <Path d="M54 652 Q100 640 140 656" stroke="#ffffff" strokeWidth="3" opacity={0.12} fill="none" strokeLinecap="round" />
            <Path d="M250 656 Q290 640 336 652" stroke="#ffffff" strokeWidth="3" opacity={0.12} fill="none" strokeLinecap="round" />
            {!day && <Ellipse cx={BUS_PHONE_REST.x} cy={BUS_PHONE_REST.y + 10} rx="44" ry="14" fill="#9fb4ff" opacity={0.14} />}
            <Ellipse cx="84" cy="700" rx="32" ry="20" fill="#e1a27c" />
            <Ellipse cx="102" cy="684" rx="9" ry="15" fill="#e1a27c" />
            <Rect x="-10" y="700" width="78" height="60" rx="20" fill="#3c4a8f" />
          </>,
          <>
            <LinearGradient id="fSeat" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={c.seat[0]} />
              <Stop offset="1" stopColor={c.seat[1]} />
            </LinearGradient>
            <LinearGradient id="fThigh" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={c.jeans} />
              <Stop offset="1" stopColor={day ? '#2a3f66' : '#1f2c4c'} />
            </LinearGradient>
          </>,
        )}
        <Straps width={width} height={height} c={c} sway={sway} />
      </Animated.View>
    </View>
  );
}

/** Map panel on the lower wall, between x = 18 and 138 (in perspective, like the wall) */
export const LINE_MAP_SPOT = { x: 78, y: 470 };
function LineMap({ day, highlight }: { day: boolean; highlight: boolean }) {
  const x0 = 18;
  const x1 = 138;
  const top = (x: number) => winBot(x) + 22;
  const bot = (x: number) => winBot(x) + 62;
  const mid = (x: number) => (top(x) + bot(x)) / 2 + 4;
  const stops = [0.1, 0.26, 0.42, 0.58, 0.74, 0.9].map((f) => x0 + (x1 - x0) * f);
  const here = stops[1];
  return (
    <G>
      <Path d={quad(x0, x1, top, bot)} fill={day ? '#ffffff' : '#e8ecf6'} stroke={highlight ? '#ffd23f' : c0(day)} strokeWidth={highlight ? 4 : 2} />
      <Path d={`M${x0 + 4} ${top(x0 + 4) + 9} L${x1 - 4} ${top(x1 - 4) + 9}`} stroke="#1f6feb" strokeWidth="7" opacity={0.9} />
      <Path d={`M${stops[0]} ${mid(stops[0])} L${stops[5]} ${mid(stops[5])}`} stroke="#ff7a3d" strokeWidth="4" strokeLinecap="round" />
      {stops.map((x, i) => (
        <Circle key={i} cx={x} cy={mid(x)} r={i === 5 ? 5 : 3.4} fill="#ffffff" stroke={i === 5 ? '#111' : '#ff7a3d'} strokeWidth={i === 5 ? 2.4 : 2} />
      ))}
      {/* you are here */}
      <Circle cx={here} cy={mid(here)} r="6.5" fill="none" stroke="#e53935" strokeWidth="2.4" />
      <Circle cx={here} cy={mid(here)} r="3" fill="#e53935" />
    </G>
  );
}
const c0 = (day: boolean) => (day ? '#4a5468' : '#11162a');

/** The inspector in the aisle: uniform, cap, the validator held out toward you */
export const INSPECTOR_MACHINE = { x: 236, y: 520 };
function Inspector() {
  const m = INSPECTOR_MACHINE;
  return (
    <G>
      {/* legs + body */}
      <Rect x="262" y="430" width="16" height="120" rx="6" fill="#1b2135" />
      <Rect x="282" y="430" width="16" height="120" rx="6" fill="#1b2135" />
      <Path d="M250 330 Q280 316 312 330 L318 446 L246 446 Z" fill="#26345e" />
      <Rect x="268" y="352" width="22" height="14" rx="2" fill="#ffd23f" />
      {/* head + cap */}
      <Circle cx="281" cy="300" r="22" fill="#d9a07a" />
      <Path d="M257 294 Q281 266 305 294 Z" fill="#1b2135" />
      <Rect x="254" y="290" width="40" height="6" rx="2" fill="#1b2135" />
      <Rect x="276" y="276" width="10" height="8" rx="1" fill="#ffd23f" />
      {/* arm out, holding the validator */}
      <Path d={`M256 352 Q236 420 ${m.x + 10} ${m.y - 22}`} stroke="#26345e" strokeWidth="16" fill="none" strokeLinecap="round" />
      <Rect x={m.x - 22} y={m.y - 26} width="44" height="52" rx="8" fill="#2b2b33" stroke="#111" strokeWidth="2" />
      <Rect x={m.x - 15} y={m.y - 19} width="30" height="16" rx="3" fill="#3ddc84" opacity={0.85} />
      <Rect x={m.x - 14} y={m.y + 4} width="28" height="5" rx="2" fill="#111" />
    </G>
  );
}

/** One loop of the far layer: buildings across the street (lit windows at night), clouds. */
function FarStrip({ off, day, cloudy }: { off: number; day: boolean; cloudy: boolean }) {
  const base = BOX.h; // bottom of the box
  const B = [
    { x: 0, w: 52, h: 210 }, { x: 56, w: 38, h: 170 }, { x: 98, w: 64, h: 240 }, { x: 166, w: 44, h: 190 }, { x: 214, w: 50, h: 225 }, { x: 268, w: 32, h: 160 },
  ];
  return (
    <G>
      {cloudy && <Ellipse cx={off + 90} cy={40} rx={80} ry={22} fill={day ? '#ffffff' : '#2e3866'} opacity={0.7} />}
      {cloudy && <Ellipse cx={off + 230} cy={60} rx={60} ry={16} fill={day ? '#ffffff' : '#2e3866'} opacity={0.6} />}
      {B.map((b, i) => (
        <G key={i}>
          <Rect x={off + b.x} y={base - b.h} width={b.w} height={b.h} fill={day ? ['#c9b8a6', '#a9b4c6', '#d6a88c'][i % 3] : ['#1a1f3a', '#151a33', '#1e2342'][i % 3]} />
          {Array.from({ length: Math.floor((b.h - 20) / 22) }, (_, r) =>
            Array.from({ length: Math.floor((b.w - 6) / 13) }, (_, q) => {
              const lit = (i * 7 + r * 3 + q * 5) % 4 !== 0;
              return <Rect key={`${r}-${q}`} x={off + b.x + 6 + q * 13} y={base - b.h + 10 + r * 22} width="7" height="10" fill={day ? '#7fb6e8' : lit ? '#ffd27a' : '#2a3050'} opacity={day ? 0.7 : lit ? 0.85 : 1} />;
            }),
          )}
        </G>
      ))}
    </G>
  );
}

/** One loop of the near layer: streetlights and trees right by the bus. */
function NearStrip({ off, day }: { off: number; day: boolean }) {
  const base = BOX.h;
  return (
    <G>
      {[30, 150].map((x) => (
        <G key={x}>
          <Rect x={off + x} y={base - 300} width="7" height="300" fill={day ? '#5a6070' : '#3a4060'} />
          <Rect x={off + x - 26} y={base - 304} width="34" height="8" rx="3" fill={day ? '#5a6070' : '#3a4060'} />
          {!day && <Circle cx={off + x - 14} cy={base - 290} r="42" fill="#ffd27a" opacity={0.2} />}
          {!day && <Circle cx={off + x - 14} cy={base - 292} r="7" fill="#fff1c4" />}
        </G>
      ))}
      {day && [90, 205].map((x) => <Circle key={x} cx={off + x} cy={base - 40} r="46" fill="#5fb36a" opacity={0.9} />)}
    </G>
  );
}

/** The street behind the windows: sky, far buildings (slow), near lamps/trees (fast), rain on the glass, lightning. */
function Street({ width, height, weather, day, animate }: { width: number; height: number; weather: Weather; day: boolean; animate: boolean }) {
  const far = useRef(new Animated.Value(0)).current;
  const near = useRef(new Animated.Value(0)).current;
  const rain = useRef(new Animated.Value(0)).current;
  const flash = useRef(new Animated.Value(0)).current;
  const wet = weather === 'rainy' || weather === 'stormy';

  useEffect(() => {
    if (!animate) return;
    // Animated.loop restarts each round from the value it started at, so always start from 0
    // (otherwise a loop resumed mid-way only covers part of the strip and visibly jumps)
    [far, near, rain, flash].forEach((v) => v.setValue(0));
    const loops: { start: () => void; stop: () => void }[] = [
      forever(Animated.timing(far, { toValue: 1, duration: 9000, easing: Easing.linear, useNativeDriver: NATIVE }), () => far.setValue(0)),
      forever(Animated.timing(near, { toValue: 1, duration: 1700, easing: Easing.linear, useNativeDriver: NATIVE }), () => near.setValue(0)),
    ];
    if (wet) loops.push(forever(Animated.timing(rain, { toValue: 1, duration: weather === 'stormy' ? 600 : 900, easing: Easing.linear, useNativeDriver: NATIVE }), () => rain.setValue(0)));
    if (weather === 'stormy')
      loops.push(
        forever(
          Animated.sequence([
            Animated.delay(2000),
            Animated.timing(flash, { toValue: 1, duration: 60, useNativeDriver: NATIVE }),
            Animated.timing(flash, { toValue: 0.2, duration: 90, useNativeDriver: NATIVE }),
            Animated.timing(flash, { toValue: 0.9, duration: 50, useNativeDriver: NATIVE }),
            Animated.timing(flash, { toValue: 0, duration: 450, useNativeDriver: NATIVE }),
            Animated.delay(2400),
          ]),
        ),
      );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [animate, weather, wet, far, near, rain, flash]);

  const p = sceneToScreen(width, height, BOX.x, BOX.y);
  const k = p.s;
  const bw = BOX.w * k;
  const bh = BOX.h * k;
  const strip = (len: number, v: Animated.Value, children: (off: number) => React.ReactNode) => (
    <Animated.View style={{ position: 'absolute', left: 0, top: 0, width: len * 2 * k, height: bh, transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, -len * k] }) }] }}>
      <Svg width={len * 2 * k} height={bh} viewBox={`0 0 ${len * 2} ${BOX.h}`}>
        {children(0)}
        {children(len)}
      </Svg>
    </Animated.View>
  );

  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: p.x, top: p.y, width: bw, height: bh, overflow: 'hidden' }}>
      <Svg width={bw} height={bh} viewBox={`0 0 ${BOX.w} ${BOX.h}`} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="sSky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={day ? '#7cc7ff' : '#0d1430'} />
            <Stop offset="1" stopColor={day ? '#d6f0ff' : '#1a2450'} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width={BOX.w} height={BOX.h} fill="url(#sSky)" />
      </Svg>
      {strip(FAR, far, (off) => <FarStrip key={off} off={off} day={day} cloudy={weather !== 'clear'} />)}
      {strip(NEAR, near, (off) => <NearStrip key={off} off={off} day={day} />)}
      {weather === 'stormy' && <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#eef2ff', opacity: flash.interpolate({ inputRange: [0, 1], outputRange: [0, 0.6] }) }]} />}
      {wet && (
        <Animated.View style={{ position: 'absolute', left: -bw * 0.5, top: -bh, width: bw * 2, height: bh * 2, transform: [{ translateY: rain.interpolate({ inputRange: [0, 1], outputRange: [0, bh] }) }, { translateX: rain.interpolate({ inputRange: [0, 1], outputRange: [0, bw * 0.25] }) }] }}>
          <Svg width={bw * 2} height={bh * 2} viewBox={`0 0 ${BOX.w * 2} ${BOX.h * 2}`}>
            {Array.from({ length: 60 }, (_, i) => (
              <Path key={i} d={`M${(i * 37) % (BOX.w * 2)} ${(i * 61) % (BOX.h * 2)} l9 -16`} stroke="#c9d6ff" strokeWidth={1.4} opacity={0.5} strokeLinecap="round" />
            ))}
          </Svg>
        </Animated.View>
      )}
    </View>
  );
}

/** Hanging straps on the rail, swinging with the bus. */
function Straps({ width, height, c, sway }: { width: number; height: number; c: Palette; sway: Animated.Value }) {
  const k = sceneToScreen(width, height, 0, 0).s;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {[
        { x: 160, l: 44 },
        { x: 196, l: 36 },
        { x: 220, l: 28 },
      ].map((st, i) => {
        const p = sceneToScreen(width, height, st.x, ceil(st.x) + 6);
        const L = st.l * k;
        const h = L + 14 * k;
        return (
          <Animated.View
            key={i}
            style={{
              position: 'absolute',
              left: p.x - 8 * k,
              top: p.y,
              width: 16 * k,
              height: h,
              alignItems: 'center',
              // swing around the top (the rail): move the pivot up by half the height
              transform: [{ translateY: -h / 2 }, { rotate: sway.interpolate({ inputRange: [-1, 1], outputRange: [`${-6 - i}deg`, `${6 + i}deg`] }) }, { translateY: h / 2 }],
            }}
          >
            <View style={{ width: 3 * k, height: L, backgroundColor: c.frame }} />
            <View style={{ width: 13 * k, height: 13 * k, borderRadius: 7 * k, borderWidth: 2.5 * k, borderColor: c.pole }} />
          </Animated.View>
        );
      })}
    </View>
  );
}
