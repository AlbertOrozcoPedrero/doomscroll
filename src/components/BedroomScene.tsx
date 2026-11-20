import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { forever, NATIVE } from './scenes/forever';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

export type Weather = 'clear' | 'cloudy' | 'rainy' | 'stormy';
const WEATHERS: [Weather, number][] = [['clear', 0.4], ['cloudy', 0.3], ['rainy', 0.2], ['stormy', 0.1]];
/** Weather outside the window, picked from a 0..1 roll (e.g. seeded per night). */
export function weatherFor(roll: number): Weather {
  let acc = 0;
  for (const [w, p] of WEATHERS) {
    acc += p;
    if (roll < acc) return w;
  }
  return 'clear';
}

// Rain streaks inside the window (fixed layout so it's stable between renders)
const RAIN = Array.from({ length: 34 }, (_, i) => [44 + ((i * 37) % 128), 90 + ((i * 53) % 172), 10 + (i % 3) * 4] as const);
/** Soft cloud blob */
function Cloud({ x, y, s = 1, fill }: { x: number; y: number; s?: number; fill: string }) {
  return (
    <G>
      <Ellipse cx={x} cy={y} rx={30 * s} ry={13 * s} fill={fill} />
      <Ellipse cx={x - 16 * s} cy={y - 7 * s} rx={16 * s} ry={12 * s} fill={fill} />
      <Ellipse cx={x + 10 * s} cy={y - 11 * s} rx={19 * s} ry={14 * s} fill={fill} />
    </G>
  );
}

/** Design space of the illustration; rendered with "slice" so it always fills the screen. */
export const SCENE_W = 390;
export const SCENE_H = 844;
/** Where the phone lies on the bed (right side of the blanket), in scene coordinates. */
export const PHONE_REST = { x: 300, y: 690 };

/** Maps a scene coordinate to screen pixels (same math as preserveAspectRatio="xMidYMid slice"). */
export function sceneToScreen(W: number, H: number, x: number, y: number) {
  const s = Math.max(W / SCENE_W, H / SCENE_H);
  return { x: (W - SCENE_W * s) / 2 + x * s, y: (H - SCENE_H * s) / 2 + y * s, s };
}

const STARS = [
  [62, 112, 1.2], [88, 150, 0.9], [150, 108, 1], [70, 200, 1.1], [158, 196, 0.8], [110, 228, 1], [45, 168, 0.7],
];

/**
 * First-person view: lying in bed, looking down at your feet under the blanket.
 * Window with moon on the left, poster on the wall. Your phone lies on the blanket.
 */
export type TimeOfDay = 'night' | 'morning';

/** Morning palette: the same room in daylight (blue sky, sun, warm light). */
const DAY = { wall: ['#f1dcc2', '#dcc0a0'], floor: '#b8946f', frame: '#fbf3e6', sky: ['#6ec3ff', '#d4f0ff'], beam: '#fff1b8', curtain: '#d9879a', rod: '#a0705a' };

export function BedroomScene({ width, height, weather = 'clear', time = 'night' }: { width: number; height: number; weather?: Weather; time?: TimeOfDay }) {
  const day = time === 'morning';
  if (day) weather = 'clear';
  const wet = weather === 'rainy' || weather === 'stormy';
  const sky = day ? DAY.sky : weather === 'clear' ? ['#24387a', '#0e1638'] : weather === 'cloudy' ? ['#2a3566', '#121a3a'] : weather === 'rainy' ? ['#1d2547', '#0b1027'] : ['#1a1d3a', '#090b1e'];
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${SCENE_W} ${SCENE_H}`} preserveAspectRatio="xMidYMid slice">
      <Defs>
        <LinearGradient id="wall" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={day ? DAY.wall[0] : '#1d2148'} />
          <Stop offset="1" stopColor={day ? DAY.wall[1] : '#12142e'} />
        </LinearGradient>
        <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={sky[0]} />
          <Stop offset="1" stopColor={sky[1]} />
        </LinearGradient>
        <LinearGradient id="blanket" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#5a64b8" />
          <Stop offset="1" stopColor="#2a3170" />
        </LinearGradient>
        {/* fitted sheet on the mattress: same blue as the blanket, a touch darker */}
        <LinearGradient id="mattress" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#4c56a6" />
          <Stop offset="1" stopColor="#262c66" />
        </LinearGradient>
        <ClipPath id="win">
          <Rect x="42" y="92" width="130" height="170" />
        </ClipPath>
        <LinearGradient id="wood" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#4a3326" />
          <Stop offset="1" stopColor="#2b1d15" />
        </LinearGradient>
        <RadialGradient id="moonGlow" cx="0.5" cy="0.5" r="0.5">
          <Stop offset="0" stopColor="#fff7c2" stopOpacity="0.55" />
          <Stop offset="1" stopColor="#fff7c2" stopOpacity="0" />
        </RadialGradient>
        <RadialGradient id="sunGlow" cx="0.5" cy="0.5" r="0.5">
          <Stop offset="0" stopColor="#fff3a6" stopOpacity="0.9" />
          <Stop offset="1" stopColor="#fff3a6" stopOpacity="0" />
        </RadialGradient>
        <LinearGradient id="beam" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={day ? DAY.beam : '#bcd0ff'} stopOpacity={day ? 0.45 : 0.16} />
          <Stop offset="1" stopColor={day ? DAY.beam : '#bcd0ff'} stopOpacity="0" />
        </LinearGradient>
      </Defs>

      {/* Wall + floor */}
      <Rect x="0" y="0" width={SCENE_W} height={SCENE_H} fill="url(#wall)" />
      <Rect x="0" y="470" width={SCENE_W} height="80" fill={day ? DAY.floor : '#0c0e22'} />

      {/* Window */}
      <Rect x="34" y="84" width="146" height="186" rx="6" fill={day ? DAY.frame : '#2a2f5e'} />
      <Rect x="42" y="92" width="130" height="170" fill="url(#sky)" />
      <G clipPath="url(#win)">
        {day && (
          <G>
            <Circle cx="132" cy="140" r="56" fill="url(#sunGlow)" />
            <Circle cx="132" cy="140" r="22" fill="#ffd84a" />
            <Ellipse cx="72" cy="215" rx="26" ry="10" fill="#ffffff" opacity={0.85} />
            <Ellipse cx="90" cy="208" rx="16" ry="9" fill="#ffffff" opacity={0.85} />
          </G>
        )}
        {!day && (weather === 'clear' || weather === 'cloudy') &&
          STARS.slice(0, weather === 'clear' ? STARS.length : 3).map(([x, y, r], i) => <Circle key={i} cx={x} cy={y} r={r} fill="#ffffff" opacity={0.8} />)}
        {!day && weather !== 'stormy' && (
          <G opacity={weather === 'clear' ? 1 : weather === 'cloudy' ? 0.85 : 0.35}>
            <Circle cx="132" cy="138" r="46" fill="url(#moonGlow)" />
            <Circle cx="132" cy="138" r="20" fill="#f6f1c8" />
            <Circle cx="125" cy="133" r="4" fill="#e3dcae" />
            <Circle cx="139" cy="146" r="3" fill="#e3dcae" />
          </G>
        )}
        {/* clouds, rain and lightning are animated on top: see WeatherLayer */}
      </G>
      <Rect x="105" y="92" width="4" height="170" fill={day ? DAY.frame : '#2a2f5e'} />
      <Rect x="42" y="175" width="130" height="4" fill={day ? DAY.frame : '#2a2f5e'} />
      {/* Curtains */}
      <Path d="M26 76 Q46 170 30 290 L16 290 L16 76 Z" fill={day ? DAY.curtain : '#6b3a6e'} />
      <Path d="M188 76 Q168 170 184 290 L198 290 L198 76 Z" fill={day ? DAY.curtain : '#6b3a6e'} />
      <Rect x="12" y="70" width="190" height="8" rx="4" fill={day ? DAY.rod : '#3a2a40'} />

      {/* Poster + shelf */}
      <Rect x="250" y="110" width="96" height="128" rx="4" fill="#3d2f66" />
      <Circle cx="298" cy="160" r="26" fill="#ff3d7f" opacity={0.85} />
      <Path d="M262 226 L298 180 L334 226 Z" fill="#7c5cff" opacity={0.9} />
      <Rect x="236" y="300" width="130" height="8" rx="3" fill="#3b2a20" />
      <Rect x="250" y="270" width="16" height="30" rx="3" fill="#ffd23f" opacity={0.7} />
      <Rect x="270" y="278" width="12" height="22" rx="3" fill="#5ec8ff" opacity={0.7} />
      <Path d="M320 300 Q316 270 330 262 Q344 270 338 300 Z" fill="#3ddc84" opacity={0.7} />

      {/* Moonlight beam onto the bed */}
      {!wet && <Path d="M42 262 L172 262 L300 700 L60 760 Z" fill="url(#beam)" opacity={weather === 'cloudy' ? 0.6 : 1} />}

      {/* Footboard */}
      <Rect x="18" y="430" width="354" height="54" rx="10" fill="url(#wood)" />
      <Rect x="18" y="430" width="354" height="6" rx="3" fill="#5d4232" />

      {/* Mattress: its top shows on both sides of the blanket, down to the footboard */}
      <Path d="M4 472 Q195 458 386 472 L430 844 L-40 844 Z" fill="url(#mattress)" />
      <Path d="M4 472 Q195 458 386 472" stroke="#6a74c4" strokeWidth="3" fill="none" opacity={0.7} />
      <Path d="M8 482 L-34 844" stroke="#1f2558" strokeWidth="5" fill="none" opacity={0.6} />
      <Path d="M382 482 L424 844" stroke="#1f2558" strokeWidth="5" fill="none" opacity={0.6} />

      {/* Blanket rising toward the viewer */}
      <Path
        d="M-30 844 L-30 650 Q40 560 110 512 Q195 474 280 512 Q350 560 420 650 L420 844 Z"
        fill="url(#blanket)"
      />
      {/* Folds */}
      <Path d="M70 640 Q150 600 196 560" stroke="#7480d6" strokeWidth="4" fill="none" opacity={0.35} strokeLinecap="round" />
      <Path d="M300 660 Q240 610 214 566" stroke="#7480d6" strokeWidth="4" fill="none" opacity={0.35} strokeLinecap="round" />
      <Path d="M120 730 Q200 690 270 720" stroke="#1f2558" strokeWidth="5" fill="none" opacity={0.5} strokeLinecap="round" />
      {/* Sheet edge near the chest */}
      <Path d="M-30 800 Q195 760 420 800 L420 844 L-30 844 Z" fill="#c9cfe8" opacity={0.9} />

      {/* Phone glow on the blanket where it lies */}
      {!day && <Ellipse cx="300" cy="700" rx="46" ry="16" fill="#9fb4ff" opacity={0.12} />}

      {/* Your left hand resting on the blanket */}
      <Ellipse cx="78" cy="790" rx="34" ry="22" fill="#e1a27c" />
      {/* thumb on the inner (right) side of the left hand */}
      <Ellipse cx="96" cy="772" rx="10" ry="16" fill="#e1a27c" />
      <Rect x="-10" y="790" width="80" height="60" rx="20" fill="#3c4a8f" />
    </Svg>
  );
}

const cloudColor = (w: Weather) => (w === 'cloudy' ? '#4a5385' : w === 'rainy' ? '#363d66' : '#2c3058');
const WIN = { x: 42, y: 92, w: 130, h: 170 };
const PAD = 60;

/**
 * Animated weather in the window (drawn over the static scene, clipped to the glass):
 * drifting clouds, falling rain and lightning flashes that also light up the room.
 * Window bars and curtain edges are redrawn on top so they stay in front.
 */
export function WeatherLayer({ width, height, weather, animate }: { width: number; height: number; weather: Weather; animate: boolean }) {
  const drift = useRef(new Animated.Value(0.5)).current;
  const rain = useRef(new Animated.Value(0)).current;
  const flash = useRef(new Animated.Value(0)).current;
  const wet = weather === 'rainy' || weather === 'stormy';

  useEffect(() => {
    if (!animate || weather === 'clear') return;
    // Animated.loop restarts each round from the value it started at: always start from 0
    [drift, rain, flash].forEach((v) => v.setValue(0));
    const loops: { start: () => void; stop: () => void }[] = [
      forever(
        Animated.sequence([
          Animated.timing(drift, { toValue: 1, duration: weather === 'stormy' ? 4000 : 8000, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE }),
          Animated.timing(drift, { toValue: 0, duration: weather === 'stormy' ? 4000 : 8000, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE }),
        ]),
      ),
    ];
    if (wet) loops.push(forever(Animated.timing(rain, { toValue: 1, duration: weather === 'stormy' ? 450 : 650, easing: Easing.linear, useNativeDriver: NATIVE }), () => rain.setValue(0)));
    if (weather === 'stormy')
      loops.push(
        forever(
          Animated.sequence([
            Animated.delay(1600),
            Animated.timing(flash, { toValue: 1, duration: 60, useNativeDriver: NATIVE }),
            Animated.timing(flash, { toValue: 0.15, duration: 90, useNativeDriver: NATIVE }),
            Animated.timing(flash, { toValue: 0.9, duration: 50, useNativeDriver: NATIVE }),
            Animated.timing(flash, { toValue: 0, duration: 450, useNativeDriver: NATIVE }),
            Animated.delay(2400),
          ]),
        ),
      );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [animate, weather, wet, drift, rain, flash]);

  if (weather === 'clear') return null;
  const tl = sceneToScreen(width, height, WIN.x, WIN.y);
  const w = WIN.w * tl.s;
  const h = WIN.h * tl.s;
  const vb = `${WIN.x} ${WIN.y} ${WIN.w} ${WIN.h}`;
  const cloud = cloudColor(weather);
  const tx = drift.interpolate({ inputRange: [0, 1], outputRange: [-16 * tl.s, 16 * tl.s] });

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {/* the lightning lights up the whole room for a moment */}
      {weather === 'stormy' && <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#dfe8ff', opacity: flash.interpolate({ inputRange: [0, 1], outputRange: [0, 0.16] }) }]} />}
      <View style={{ position: 'absolute', left: tl.x, top: tl.y, width: w, height: h, overflow: 'hidden' }}>
        {weather === 'stormy' && (
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: flash }]}>
            <Svg width={w} height={h} viewBox={vb}>
              <Rect x={WIN.x} y={WIN.y} width={WIN.w} height={WIN.h} fill="#c9d6ff" opacity={0.35} />
              <Path d="M118 128 L104 172 L118 172 L100 226 L134 160 L120 160 L132 128 Z" fill="#fff6b0" />
            </Svg>
          </Animated.View>
        )}
        {/* the cloud layer is wider than the window (PAD each side), so drifting never shows a cut edge */}
        <Animated.View style={{ position: 'absolute', left: -PAD * tl.s, top: 0, width: w + 2 * PAD * tl.s, height: h, transform: [{ translateX: tx }] }}>
          <Svg width={w + 2 * PAD * tl.s} height={h} viewBox={`${WIN.x - PAD} ${WIN.y} ${WIN.w + 2 * PAD} ${WIN.h}`}>
            {weather === 'cloudy' ? (
              <>
                <Cloud x={80} y={128} s={1} fill={cloud} />
                <Cloud x={150} y={160} s={0.9} fill={cloud} />
                <Cloud x={70} y={220} s={0.8} fill={cloud} />
                <Cloud x={10} y={180} s={0.9} fill={cloud} />
                <Cloud x={210} y={110} s={0.9} fill={cloud} />
              </>
            ) : (
              <>
                <Cloud x={70} y={112} s={1.3} fill={cloud} />
                <Cloud x={145} y={122} s={1.4} fill={cloud} />
                <Cloud x={105} y={100} s={1.2} fill={cloud} />
                <Cloud x={40} y={135} s={1} fill={cloud} />
                <Cloud x={175} y={140} s={1} fill={cloud} />
                <Cloud x={5} y={115} s={1.3} fill={cloud} />
                <Cloud x={215} y={118} s={1.3} fill={cloud} />
              </>
            )}
          </Svg>
        </Animated.View>
        {wet && (
          <Animated.View style={{ position: 'absolute', left: 0, top: -h, width: w, height: h * 2, transform: [{ translateY: rain.interpolate({ inputRange: [0, 1], outputRange: [0, h] }) }] }}>
            <Svg width={w} height={h * 2} viewBox={`${WIN.x} ${WIN.y - WIN.h} ${WIN.w} ${WIN.h * 2}`}>
              {[0, -WIN.h].map((off) =>
                RAIN.map(([x, y, l], i) => <Path key={`${off}-${i}`} d={`M${x} ${y + off} l-4 ${l}`} stroke="#9fb4e8" strokeWidth={1.4} opacity={0.55} strokeLinecap="round" />),
              )}
            </Svg>
          </Animated.View>
        )}
        {/* window bars + curtain edges stay in front of the weather */}
        <Svg width={w} height={h} viewBox={vb} style={StyleSheet.absoluteFill}>
          <Rect x="105" y="92" width="4" height="170" fill="#2a2f5e" />
          <Rect x="42" y="175" width="130" height="4" fill="#2a2f5e" />
          <Path d="M26 76 Q46 170 30 290 L16 290 L16 76 Z" fill="#6b3a6e" />
          <Path d="M188 76 Q168 170 184 290 L198 290 L198 76 Z" fill="#6b3a6e" />
        </Svg>
      </View>
    </View>
  );
}
