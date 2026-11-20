/**
 * Bus: first-person in a window seat, looking down the aisle. The big window on the left shows the street
 * going by; seats, yellow poles and hanging straps ahead; your knees and the seat in front at the bottom.
 * Night: lit interior, dark street with lit windows and streetlights. Morning: daylight, blue sky, trees.
 * Animated (only while the scene is visible): the street scrolls past the window, the straps sway with the
 * bus, rain runs across the glass and lightning flashes.
 */
import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { SCENE_H, SCENE_W, sceneToScreen, TimeOfDay, Weather } from '../BedroomScene';

/** Where the phone rests (on your lap), in scene coordinates */
export const BUS_PHONE_REST = { x: 286, y: 712 };

/** The big side window (the street scrolls inside it) */
const WIN = { x: 14, y: 150, w: 150, h: 260 };
/** One loop of the street, in scene units (drawn twice side by side) */
const STRIP = 300;

const NIGHT = { ceiling: '#222a44', wall: ['#2c3556', '#1c2340'], floor: '#151a2c', seat: ['#2f4a8c', '#1d2f62'], seatTop: '#3d5aa6', pole: '#e8b72e', light: '#dfe9ff', frame: '#11162a', jeans: '#2e3f66', sky: ['#0d1430', '#1a2450'] };
const DAY = { ceiling: '#d7dde6', wall: ['#e6eaf0', '#cfd6e0'], floor: '#9aa3b2', seat: ['#3f63b8', '#2a4789'], seatTop: '#5a7fd6', pole: '#f4c430', light: '#ffffff', frame: '#4a5468', jeans: '#3a5584', sky: ['#7cc7ff', '#d6f0ff'] };

// Street content inside one strip (x in 0..STRIP, y in window space 0..h)
const BUILDINGS = [
  { x: 0, w: 46, h: 150 }, { x: 50, w: 34, h: 110 }, { x: 88, w: 58, h: 180 }, { x: 150, w: 40, h: 130 }, { x: 194, w: 52, h: 160 }, { x: 250, w: 46, h: 120 },
];
const LAMPS = [40, 140, 240];
const TREES = [20, 118, 205];

export function BusScene({ width, height, weather = 'clear', time = 'night', animate = false }: { width: number; height: number; weather?: Weather; time?: TimeOfDay; animate?: boolean }) {
  const day = time === 'morning';
  const c = day ? DAY : NIGHT;
  if (day) weather = 'clear';
  const sway = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!animate) return;
    const l = Animated.loop(
      Animated.sequence([
        Animated.timing(sway, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(sway, { toValue: -1, duration: 1700, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    l.start();
    return () => l.stop();
  }, [animate, sway]);
  const s = sceneToScreen(width, height, 0, 0).s;
  return (
    <View style={{ width, height, overflow: 'hidden' }}>
      {/* the whole bus bobs a little */}
      <Animated.View style={{ width, height, transform: [{ translateY: sway.interpolate({ inputRange: [-1, 1], outputRange: [-1.2 * s, 1.2 * s] }) }] }}>
        <Svg width={width} height={height} viewBox={`0 0 ${SCENE_W} ${SCENE_H}`} preserveAspectRatio="xMidYMid slice">
          <Defs>
            <LinearGradient id="uWall" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={c.wall[0]} />
              <Stop offset="1" stopColor={c.wall[1]} />
            </LinearGradient>
            <LinearGradient id="uSeat" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={c.seat[0]} />
              <Stop offset="1" stopColor={c.seat[1]} />
            </LinearGradient>
            <LinearGradient id="uSky" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={c.sky[0]} />
              <Stop offset="1" stopColor={c.sky[1]} />
            </LinearGradient>
            <RadialGradient id="uLamp" cx="0.5" cy="0.5" r="0.5">
              <Stop offset="0" stopColor={c.light} stopOpacity={day ? 0.25 : 0.5} />
              <Stop offset="1" stopColor={c.light} stopOpacity="0" />
            </RadialGradient>
            <LinearGradient id="uThigh" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={c.jeans} />
              <Stop offset="1" stopColor={day ? '#2a3f66' : '#1f2c4c'} />
            </LinearGradient>
          </Defs>

          {/* Body of the bus: wall, ceiling converging to the front */}
          <Rect x="0" y="0" width={SCENE_W} height={SCENE_H} fill="url(#uWall)" />
          <Path d="M0 0 L390 0 L390 150 L292 248 L214 248 L0 120 Z" fill={c.ceiling} />
          {/* ceiling light strip */}
          <Path d="M150 40 L390 22 L390 52 L264 214 L240 214 Z" fill={c.light} opacity={day ? 0.55 : 0.85} />
          <Ellipse cx="300" cy="120" rx="120" ry="70" fill="url(#uLamp)" />
          {/* front of the bus: windscreen + the stop display */}
          <Rect x="214" y="248" width="78" height="54" rx="4" fill="url(#uSky)" />
          <Rect x="218" y="232" width="70" height="12" rx="3" fill="#120c06" />
          {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => <Rect key={i} x={224 + i * 7} y="236" width="4" height="4" rx="1" fill="#ff9a2e" opacity={i % 3 === 2 ? 0.35 : 0.95} />)}
          {/* floor of the aisle */}
          <Path d="M214 302 L292 302 L390 560 L390 844 L120 844 Z" fill={c.floor} />
          <Path d="M253 302 L253 844" stroke={day ? '#c9a33a' : '#7a6420'} strokeWidth="3" opacity={0.6} />

          {/* Seats ahead on the right (receding) */}
          {[
            { x: 300, y: 300, w: 50, h: 40 },
            { x: 318, y: 330, w: 72, h: 58 },
            { x: 340, y: 380, w: 100, h: 86 },
          ].map((r, i) => (
            <G key={i}>
              <Rect x={r.x} y={r.y} width={r.w} height={r.h} rx={r.w * 0.18} fill="url(#uSeat)" />
              <Rect x={r.x} y={r.y} width={r.w} height={r.h * 0.18} rx={r.w * 0.12} fill={c.seatTop} />
            </G>
          ))}
          {/* Seats ahead on the left (receding) */}
          {[
            { x: 186, y: 300, w: 30, h: 36 },
            { x: 166, y: 318, w: 46, h: 54 },
          ].map((r, i) => (
            <G key={i}>
              <Rect x={r.x} y={r.y} width={r.w} height={r.h} rx={r.w * 0.18} fill="url(#uSeat)" />
              <Rect x={r.x} y={r.y} width={r.w} height={r.h * 0.18} rx={r.w * 0.12} fill={c.seatTop} />
            </G>
          ))}

          {/* The big window on the left (the street is drawn by the animated layer) */}
          <Rect x={WIN.x - 8} y={WIN.y - 8} width={WIN.w + 16} height={WIN.h + 16} rx="14" fill={c.frame} />
          <Rect x={WIN.x} y={WIN.y} width={WIN.w} height={WIN.h} rx="8" fill="url(#uSky)" />
          {/* a farther window, smaller */}
          <Path d="M178 190 L206 210 L206 292 L178 300 Z" fill="url(#uSky)" stroke={c.frame} strokeWidth="4" />

          {/* Poles + rail */}
          <Path d="M150 112 L300 82" stroke={c.pole} strokeWidth="5" strokeLinecap="round" />
          <Rect x="296" y="80" width="9" height="560" rx="4" fill={c.pole} />
          <Rect x="356" y="40" width="13" height="760" rx="6" fill={c.pole} />
          <Rect x="358" y="40" width="4" height="760" fill="#ffffff" opacity={0.3} />

          {/* The seat in front of you */}
          <Path d="M-20 520 Q-10 480 40 476 L296 476 Q332 480 338 520 L346 700 L-30 700 Z" fill="url(#uSeat)" />
          <Path d="M-20 520 Q-10 480 40 476 L296 476 Q332 480 338 520 L338 540 L-24 540 Z" fill={c.seatTop} />
          <Rect x="120" y="486" width="96" height="10" rx="5" fill={day ? '#c9d0dc' : '#9aa4bc'} />
          {/* tiny pattern on the fabric */}
          {Array.from({ length: 6 }, (_, r) => Array.from({ length: 10 }, (_, k) => <Circle key={`${r}-${k}`} cx={10 + k * 34 + (r % 2) * 17} cy={560 + r * 24} r="2.2" fill="#ffffff" opacity={0.12} />))}

          {/* Your lap: knees in jeans */}
          <Path d="M-30 844 L10 700 Q30 640 100 636 Q164 640 176 694 L182 844 Z" fill="url(#uThigh)" />
          <Path d="M420 844 L380 700 Q360 640 290 636 Q226 640 214 694 L208 844 Z" fill="url(#uThigh)" />
          <Path d="M54 652 Q100 640 140 656" stroke="#ffffff" strokeWidth="3" opacity={0.12} fill="none" strokeLinecap="round" />
          <Path d="M250 656 Q290 640 336 652" stroke="#ffffff" strokeWidth="3" opacity={0.12} fill="none" strokeLinecap="round" />
          {!day && <Ellipse cx={BUS_PHONE_REST.x} cy={BUS_PHONE_REST.y + 10} rx="44" ry="14" fill="#9fb4ff" opacity={0.14} />}
          {/* your left hand on your knee, sleeve */}
          <Ellipse cx="84" cy="700" rx="32" ry="20" fill="#e1a27c" />
          <Ellipse cx="102" cy="684" rx="9" ry="15" fill="#e1a27c" />
          <Rect x="-10" y="700" width="78" height="60" rx="20" fill="#3c4a8f" />
        </Svg>
        <BusLayer width={width} height={height} weather={weather} day={day} animate={animate} c={c} sway={sway} />
      </Animated.View>
    </View>
  );
}

/** The street going by in the window, swaying straps, rain on the glass, lightning. */
function BusLayer({ width, height, weather, day, animate, c, sway }: { width: number; height: number; weather: Weather; day: boolean; animate: boolean; c: typeof NIGHT; sway: Animated.Value }) {
  const street = useRef(new Animated.Value(0)).current;
  const rain = useRef(new Animated.Value(0)).current;
  const flash = useRef(new Animated.Value(0)).current;
  const wet = weather === 'rainy' || weather === 'stormy';

  useEffect(() => {
    if (!animate) return;
    const loops: Animated.CompositeAnimation[] = [Animated.loop(Animated.timing(street, { toValue: 1, duration: 3200, easing: Easing.linear, useNativeDriver: true }))];
    if (wet) loops.push(Animated.loop(Animated.timing(rain, { toValue: 1, duration: weather === 'stormy' ? 600 : 900, easing: Easing.linear, useNativeDriver: true })));
    if (weather === 'stormy')
      loops.push(
        Animated.loop(
          Animated.sequence([
            Animated.delay(2000),
            Animated.timing(flash, { toValue: 1, duration: 60, useNativeDriver: true }),
            Animated.timing(flash, { toValue: 0.2, duration: 90, useNativeDriver: true }),
            Animated.timing(flash, { toValue: 0.9, duration: 50, useNativeDriver: true }),
            Animated.timing(flash, { toValue: 0, duration: 450, useNativeDriver: true }),
            Animated.delay(2400),
          ]),
        ),
      );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [animate, weather, wet, street, rain, flash]);

  const win = sceneToScreen(width, height, WIN.x, WIN.y);
  const k = win.s;
  const ww = WIN.w * k;
  const wh = WIN.h * k;
  const strip = STRIP * k;
  const cloudy = weather !== 'clear';

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {/* the street, scrolling front → back (right → left) */}
      <View style={{ position: 'absolute', left: win.x, top: win.y, width: ww, height: wh, overflow: 'hidden', borderRadius: 8 * k }}>
        <Animated.View style={{ position: 'absolute', left: 0, top: 0, width: strip * 2, height: wh, transform: [{ translateX: street.interpolate({ inputRange: [0, 1], outputRange: [0, -strip] }) }] }}>
          <Svg width={strip * 2} height={wh} viewBox={`0 0 ${STRIP * 2} ${WIN.h}`}>
            {[0, STRIP].map((off) => (
              <G key={off}>
                {cloudy && <Ellipse cx={off + 80} cy={40} rx={70} ry={20} fill={day ? '#ffffff' : '#2e3866'} opacity={0.7} />}
                {BUILDINGS.map((b, i) => (
                  <G key={i}>
                    <Rect x={off + b.x} y={WIN.h - 60 - b.h} width={b.w} height={b.h + 60} fill={day ? ['#c9b8a6', '#a9b4c6', '#d6a88c'][i % 3] : ['#1a1f3a', '#151a33', '#1e2342'][i % 3]} />
                    {Array.from({ length: Math.floor(b.h / 22) }, (_, r) =>
                      Array.from({ length: Math.floor(b.w / 14) }, (_, q) => {
                        const lit = (i * 7 + r * 3 + q * 5) % 4 !== 0;
                        return <Rect key={`${r}-${q}`} x={off + b.x + 5 + q * 14} y={WIN.h - 60 - b.h + 8 + r * 22} width="7" height="10" fill={day ? '#7fb6e8' : lit ? '#ffd27a' : '#2a3050'} opacity={day ? 0.7 : lit ? 0.85 : 1} />;
                      }),
                    )}
                  </G>
                ))}
                {day && TREES.map((x) => <G key={x}><Rect x={off + x + 10} y={WIN.h - 76} width="5" height="24" fill="#7a5a3a" /><Circle cx={off + x + 12} cy={WIN.h - 84} r="16" fill="#5fb36a" /></G>)}
                {/* pavement + road */}
                <Rect x={off} y={WIN.h - 56} width={STRIP} height="12" fill={day ? '#b9b4aa' : '#20243a'} />
                <Rect x={off} y={WIN.h - 44} width={STRIP} height="44" fill={day ? '#6c707c' : '#0e1120'} />
                {[0, 1, 2, 3, 4].map((d) => <Rect key={d} x={off + d * 60 + 10} y={WIN.h - 24} width="30" height="4" fill={day ? '#f2f2f2' : '#5a5f78'} />)}
                {/* streetlights */}
                {LAMPS.map((x) => (
                  <G key={x}>
                    <Rect x={off + x} y={WIN.h - 170} width="4" height="114" fill={day ? '#5a6070' : '#3a4060'} />
                    <Rect x={off + x - 12} y={WIN.h - 172} width="18" height="5" rx="2" fill={day ? '#5a6070' : '#3a4060'} />
                    {!day && <Circle cx={off + x - 6} cy={WIN.h - 164} r="22" fill="#ffd27a" opacity={0.22} />}
                    {!day && <Circle cx={off + x - 6} cy={WIN.h - 166} r="4" fill="#fff1c4" />}
                  </G>
                ))}
              </G>
            ))}
          </Svg>
        </Animated.View>
        {weather === 'stormy' && <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#eef2ff', opacity: flash.interpolate({ inputRange: [0, 1], outputRange: [0, 0.6] }) }]} />}
        {/* rain blown across the glass */}
        {wet && (
          <Animated.View style={{ position: 'absolute', left: -ww * 0.5, top: -wh, width: ww * 2, height: wh * 2, transform: [{ translateY: rain.interpolate({ inputRange: [0, 1], outputRange: [0, wh] }) }, { translateX: rain.interpolate({ inputRange: [0, 1], outputRange: [0, ww * 0.25] }) }] }}>
            <Svg width={ww * 2} height={wh * 2} viewBox={`0 0 ${WIN.w * 2} ${WIN.h * 2}`}>
              {Array.from({ length: 44 }, (_, i) => (
                <Path key={i} d={`M${(i * 37) % (WIN.w * 2)} ${(i * 61) % (WIN.h * 2)} l9 -16`} stroke="#c9d6ff" strokeWidth={1.4} opacity={0.5} strokeLinecap="round" />
              ))}
            </Svg>
          </Animated.View>
        )}
        {/* glass reflection */}
        <View style={[StyleSheet.absoluteFill, { backgroundColor: day ? 'rgba(255,255,255,0.12)' : 'rgba(120,140,220,0.08)' }]} />
      </View>
      {weather === 'stormy' && <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#dfe8ff', opacity: flash.interpolate({ inputRange: [0, 1], outputRange: [0, 0.12] }) }]} />}
      {/* hanging straps on the rail, swinging with the bus */}
      {[
        { x: 186, y: 105, l: 46 },
        { x: 232, y: 96, l: 40 },
        { x: 272, y: 88, l: 34 },
      ].map((st, i) => {
        const p = sceneToScreen(width, height, st.x, st.y);
        const L = st.l * k;
        return (
          <Animated.View
            key={i}
            style={{
              position: 'absolute',
              left: p.x - 8 * k,
              top: p.y,
              width: 16 * k,
              height: L + 14 * k,
              alignItems: 'center',
              // swing around the top (the rail): shift the pivot up by half the height
              transform: [{ translateY: -(L + 14 * k) / 2 }, { rotate: sway.interpolate({ inputRange: [-1, 1], outputRange: [`${-6 - i}deg`, `${6 + i}deg`] }) }, { translateY: (L + 14 * k) / 2 }],
            }}
          >
            <View style={{ width: 3 * k, height: L, backgroundColor: day ? '#5a6070' : '#4a5274' }} />
            <View style={{ width: 13 * k, height: 13 * k, borderRadius: 7 * k, borderWidth: 2.5 * k, borderColor: c.pole }} />
          </Animated.View>
        );
      })}
    </View>
  );
}
