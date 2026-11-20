/**
 * Bathroom: first-person, sitting on the toilet and looking down past your knees. Tiled walls, the door
 * on the left (hallway light under it), a towel ring, the sink and mirror on the right, a small frosted window up high.
 * Night: dark, cold blue tiles, a warm night-light by the floor. Morning: bright mint tiles, sun through the glass.
 * Animated (only while the room is visible): the tap drips, and the weather shows through the frosted glass
 * (blurry clouds drifting, rain running down it, lightning lighting up the room).
 */
import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { forever, NATIVE } from './forever';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { Piece } from './piece';
import { SCENE_H, SCENE_W, sceneToScreen, TimeOfDay, Weather } from '../BedroomScene';
import { TYPE_PATHS } from '../iconPaths';

/** Where the phone rests (on your right thigh), in scene coordinates */
export const BATHROOM_PHONE_REST = { x: 292, y: 756 };

const WIN = { x: 158, y: 76, w: 100, h: 112 };
const TAP = { x: 322, y: 318 }; // spout tip
const BASIN_Y = 344;
/** The door, on the left wall (where the shower used to be); knocks shake it */
const DOOR = { x: 18, y: 196, w: 108, h: 294 };
const KNEES = [{ x: 104, y: 650 }, { x: 288, y: 650 }];

const NIGHT = { wall: ['#1e2a40', '#121a2b'], grout: '#0d1422', floor: '#151c2c', floorTile: '#1b2437', curtain: ['#4a3d7a', '#2c2450'], tub: '#b9c2d6', porcelain: '#c9d0e0', counter: '#3a4258', cabinet: '#262d40', mirror: ['#33405e', '#1f283c'], glass: ['#3a4a7a', '#22305a'], towel: '#7c5cff', mat: '#3c4a8f' };
const DAY = { wall: ['#e4f4ef', '#cfe8e1'], grout: '#b9d6ce', floor: '#cfc6b8', floorTile: '#e2dacd', curtain: ['#8fd3d0', '#5fb3b0'], tub: '#ffffff', porcelain: '#ffffff', counter: '#d9d2c6', cabinet: '#f2ece2', mirror: ['#dff1ff', '#b9d9f2'], glass: ['#f4fbff', '#d6ecfa'], towel: '#ff7eb6', mat: '#5a64b8' };

export function BathroomScene({ width, height, weather = 'clear', time = 'night', animate = false, event = null }: { width: number; height: number; weather?: Weather; time?: TimeOfDay; animate?: boolean; event?: string | null }) {
  const day = time === 'morning';
  const c = day ? DAY : NIGHT;
  if (day) weather = 'clear';
  return (
    <View style={{ width, height }}>
      <Svg width={width} height={height} viewBox={`0 0 ${SCENE_W} ${SCENE_H}`} preserveAspectRatio="xMidYMid slice">
        <Defs>
          <LinearGradient id="bWall" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={c.wall[0]} />
            <Stop offset="1" stopColor={c.wall[1]} />
          </LinearGradient>
          <LinearGradient id="bCurtain" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={c.curtain[0]} />
            <Stop offset="1" stopColor={c.curtain[1]} />
          </LinearGradient>
          <LinearGradient id="bMirror" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={c.mirror[0]} />
            <Stop offset="1" stopColor={c.mirror[1]} />
          </LinearGradient>
          <LinearGradient id="bGlass" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={c.glass[0]} />
            <Stop offset="1" stopColor={c.glass[1]} />
          </LinearGradient>
          <LinearGradient id="bBeam" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={day ? '#fff4c4' : '#bcd0ff'} stopOpacity={day ? 0.4 : 0.1} />
            <Stop offset="1" stopColor={day ? '#fff4c4' : '#bcd0ff'} stopOpacity="0" />
          </LinearGradient>
          <RadialGradient id="bNight" cx="0.5" cy="0.5" r="0.5">
            <Stop offset="0" stopColor="#ffb86b" stopOpacity="0.45" />
            <Stop offset="1" stopColor="#ffb86b" stopOpacity="0" />
          </RadialGradient>
          <LinearGradient id="bThigh" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#e1a27c" />
            <Stop offset="1" stopColor="#c7865f" />
          </LinearGradient>
        </Defs>

        {/* Tiled wall */}
        <Rect x="0" y="0" width={SCENE_W} height="490" fill="url(#bWall)" />
        {Array.from({ length: 15 }, (_, i) => <Rect key={`h${i}`} x="0" y={i * 34} width={SCENE_W} height="1.5" fill={c.grout} />)}
        {Array.from({ length: 12 }, (_, i) => <Rect key={`v${i}`} x={i * 34 + 10} y="0" width="1.5" height="490" fill={c.grout} />)}

        {/* Frosted window up high (the weather shows through: see the animated layer) */}
        <Rect x={WIN.x - 7} y={WIN.y - 7} width={WIN.w + 14} height={WIN.h + 14} rx="5" fill={day ? '#ffffff' : '#2b3550'} />
        <Rect x={WIN.x} y={WIN.y} width={WIN.w} height={WIN.h} fill="url(#bGlass)" />
        {day && <Circle cx={WIN.x + 70} cy={WIN.y + 34} r="26" fill="#fff6c8" opacity={0.85} />}
        {!day && weather !== 'stormy' && <Circle cx={WIN.x + 68} cy={WIN.y + 36} r="14" fill="#f6f1c8" opacity={weather === 'clear' ? 0.35 : 0.18} />}
        <Rect x={WIN.x + WIN.w / 2 - 1.5} y={WIN.y} width="3" height={WIN.h} fill={day ? '#ffffff' : '#2b3550'} />
        <Path d={`M${WIN.x} ${WIN.y + WIN.h} L${WIN.x + WIN.w} ${WIN.y + WIN.h} L${WIN.x + WIN.w + 90} 560 L${WIN.x - 60} 560 Z`} fill="url(#bBeam)" />

        {/* Towel on a ring */}
        <Circle cx="214" cy="232" r="12" stroke={day ? '#b8a68a' : '#6a5a48'} strokeWidth="3" fill="none" />
        <Path d="M196 240 Q214 236 232 240 L236 318 Q214 326 192 318 Z" fill={c.towel} opacity={day ? 0.9 : 0.75} />
        <Rect x="194" y="296" width="40" height="5" fill="#ffffff" opacity={0.35} />

        {/* Mirror, sink, cabinet (right) */}
        <Rect x="262" y="138" width="116" height="150" rx="12" fill={day ? '#d8dee6' : '#4a5470'} />
        <Rect x="268" y="144" width="104" height="138" rx="9" fill="url(#bMirror)" />
        <Path d="M286 160 L320 150 M290 196 L352 174" stroke="#ffffff" strokeWidth="4" opacity={day ? 0.55 : 0.12} strokeLinecap="round" />
        <Rect x="244" y="330" width="170" height="24" rx="6" fill={c.counter} />
        <Ellipse cx={TAP.x} cy={BASIN_Y} rx="50" ry="11" fill={day ? '#e8edf3' : '#8a94ac'} />
        <Ellipse cx={TAP.x} cy={BASIN_Y + 2} rx="38" ry="7" fill={day ? '#c9d2dd' : '#58617a'} />
        {/* tap */}
        <Rect x={TAP.x - 4} y="296" width="8" height="34" rx="3" fill={day ? '#b8c2cf' : '#7d879d'} />
        <Path d={`M${TAP.x - 2} 300 Q${TAP.x - 2} 290 ${TAP.x + 8} 292 L${TAP.x + 8} 300`} fill="none" stroke={day ? '#b8c2cf' : '#7d879d'} strokeWidth="6" strokeLinecap="round" />
        <Rect x="244" y="354" width="170" height="136" fill={c.cabinet} />
        <Rect x="254" y="364" width="66" height="116" rx="4" fill="none" stroke={day ? '#d8cfc0' : '#353d55'} strokeWidth="2" />
        <Rect x="330" y="364" width="66" height="116" rx="4" fill="none" stroke={day ? '#d8cfc0' : '#353d55'} strokeWidth="2" />
        <Circle cx="312" cy="420" r="3" fill={day ? '#b8a68a' : '#6a7390'} />
        <Circle cx="338" cy="420" r="3" fill={day ? '#b8a68a' : '#6a7390'} />
        {/* toothbrush cup */}
        <Rect x="368" y="310" width="16" height="22" rx="3" fill="#5ec8ff" opacity={0.7} />
        <Rect x="373" y="294" width="3" height="20" fill="#ffd23f" />
        {/* toilet paper */}
        <Rect x="214" y="408" width="22" height="4" rx="2" fill={day ? '#b8a68a' : '#6a5a48'} />
        <Rect x="210" y="410" width="30" height="24" rx="6" fill={day ? '#ffffff' : '#c9cfe0'} />
        <Path d="M214 432 L214 470 L236 466 L236 432" fill={day ? '#ffffff' : '#c9cfe0'} opacity={0.9} />

        {/* Floor tiles (checker, in perspective) */}
        <Rect x="0" y="490" width={SCENE_W} height={SCENE_H - 490} fill={c.floor} />
        {Array.from({ length: 8 }, (_, r) =>
          Array.from({ length: 10 }, (_, k) => {
            if ((r + k) % 2) return null;
            const y0 = 490 + r * r * 6 + r * 18;
            const y1 = 490 + (r + 1) * (r + 1) * 6 + (r + 1) * 18;
            const w0 = 50 + r * 10;
            const w1 = 50 + (r + 1) * 10;
            const x0 = 195 + (k - 5) * w0;
            const x1 = 195 + (k - 5) * w1;
            return <Path key={`${r}-${k}`} d={`M${x0} ${y0} L${x0 + w0} ${y0} L${x1 + w1} ${y1} L${x1} ${y1} Z`} fill={c.floorTile} />;
          }),
        )}
        {/* night-light by the floor, and the hallway light leaking under the door */}
        {!day && (
          <G>
            <Circle cx="232" cy="482" r="60" fill="url(#bNight)" />
            <Rect x="226" y="474" width="12" height="14" rx="3" fill="#ffd9a0" />
            <Ellipse cx={DOOR.x + DOOR.w / 2} cy={DOOR.y + DOOR.h + 4} rx="80" ry="22" fill="url(#bNight)" />
            <Rect x={DOOR.x + 4} y={DOOR.y + DOOR.h - 3} width={DOOR.w - 8} height="4" fill="#ffd9a0" opacity={0.9} />
          </G>
        )}
        {/* bath mat */}
        <Rect x="90" y="610" width="210" height="80" rx="18" fill={c.mat} opacity={0.85} />
        {/* a drawing on the mat: the Your-ex broken heart, lying flat on the floor (squashed in perspective) */}
        <Path d={TYPE_PATHS.ex} transform="translate(166 632) scale(2.6 1.15)" stroke={day ? '#ffffff' : '#c9cfe8'} strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" opacity={0.75} />

        {/* Toilet seat rim between your knees */}
        <Ellipse cx="195" cy="860" rx="120" ry="90" fill={c.porcelain} />
        <Ellipse cx="195" cy="870" rx="86" ry="62" fill={day ? '#e8edf3' : '#9aa4bc'} />

        {/* Your thighs (pyjama shorts near you) and knees, a bit low so the mat shows */}
        <G transform="translate(0 56)">
        <Path d="M-30 844 L18 660 Q36 596 104 592 Q162 594 170 650 L176 844 Z" fill="url(#bThigh)" />
        <Path d="M420 844 L372 660 Q354 596 286 592 Q228 594 220 650 L214 844 Z" fill="url(#bThigh)" />
        <Path d="M-30 844 L2 740 Q90 724 172 744 L176 844 Z" fill="#3c4a8f" />
        <Path d="M420 844 L388 740 Q300 724 218 744 L214 844 Z" fill="#3c4a8f" />
        <Path d="M60 606 Q104 596 140 610" stroke="#c7865f" strokeWidth="3" fill="none" opacity={0.6} strokeLinecap="round" />
        <Path d="M250 610 Q286 596 330 606" stroke="#c7865f" strokeWidth="3" fill="none" opacity={0.6} strokeLinecap="round" />

        {/* Phone glow where it rests */}
        {/* (inside the thighs group, which is drawn 56 lower) */}
        {!day && <Ellipse cx={BATHROOM_PHONE_REST.x} cy={BATHROOM_PHONE_REST.y - 46} rx="44" ry="14" fill="#9fb4ff" opacity={0.12} />}
        {/* Your left hand on your knee */}
        <Ellipse cx="82" cy="672" rx="32" ry="20" fill="#e1a27c" />
        <Ellipse cx="100" cy="656" rx="9" ry="15" fill="#e1a27c" />
        </G>
      </Svg>
      <BathroomLayer width={width} height={height} weather={weather} day={day} animate={animate} event={event} c={c} />
    </View>
  );
}

/** Drip from the tap + weather on the frosted glass (blurry, soft) + lightning. */
function BathroomLayer({ width, height, weather, day, animate, event, c }: { width: number; height: number; weather: Weather; day: boolean; animate: boolean; event: string | null; c: typeof NIGHT }) {
  const drip = useRef(new Animated.Value(0)).current;
  const drift = useRef(new Animated.Value(0.5)).current;
  const rain = useRef(new Animated.Value(0)).current;
  const flash = useRef(new Animated.Value(0)).current;
  const knock = useRef(new Animated.Value(0)).current;
  const tingle = useRef(new Animated.Value(0)).current;
  const wet = weather === 'rainy' || weather === 'stormy';

  // location events: the door shakes with each knock / your knees tingle
  useEffect(() => {
    if (!animate || !event) return;
    knock.setValue(0);
    tingle.setValue(0);
    const t = (v: Animated.Value, toValue: number, duration: number) => Animated.timing(v, { toValue, duration, easing: Easing.linear, useNativeDriver: NATIVE });
    const l =
      event === 'bathroom.knock'
        ? forever(Animated.sequence([t(knock, 1, 50), t(knock, 0, 90), Animated.delay(110), t(knock, 1, 50), t(knock, 0, 90), Animated.delay(900)]))
        : event === 'bathroom.legs'
          ? forever(Animated.sequence([t(tingle, 1, 140), t(tingle, 0.2, 160), t(tingle, 0.8, 120), t(tingle, 0, 200)]))
          : null;
    l?.start();
    return () => l?.stop();
  }, [animate, event, knock, tingle]);

  useEffect(() => {
    if (!animate) return;
    // Animated.loop restarts each round from the value it started at: always start from 0
    [drip, drift, rain, flash].forEach((v) => v.setValue(0));
    const loops: { start: () => void; stop: () => void }[] = [
      forever(Animated.sequence([Animated.delay(1800), Animated.timing(drip, { toValue: 1, duration: 520, easing: Easing.in(Easing.quad), useNativeDriver: NATIVE }), Animated.timing(drip, { toValue: 0, duration: 0, useNativeDriver: NATIVE })])),
    ];
    if (weather !== 'clear')
      loops.push(forever(Animated.sequence([Animated.timing(drift, { toValue: 1, duration: 7000, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE }), Animated.timing(drift, { toValue: 0, duration: 7000, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE })])));
    if (wet) loops.push(forever(Animated.timing(rain, { toValue: 1, duration: weather === 'stormy' ? 1100 : 1600, easing: Easing.linear, useNativeDriver: NATIVE }), () => rain.setValue(0)));
    if (weather === 'stormy')
      loops.push(
        forever(
          Animated.sequence([
            Animated.delay(1800),
            Animated.timing(flash, { toValue: 1, duration: 60, useNativeDriver: NATIVE }),
            Animated.timing(flash, { toValue: 0.2, duration: 90, useNativeDriver: NATIVE }),
            Animated.timing(flash, { toValue: 0.9, duration: 50, useNativeDriver: NATIVE }),
            Animated.timing(flash, { toValue: 0, duration: 450, useNativeDriver: NATIVE }),
            Animated.delay(2600),
          ]),
        ),
      );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [animate, weather, wet, drip, drift, rain, flash]);

  const tap = sceneToScreen(width, height, TAP.x, TAP.y + 4);
  const fall = (BASIN_Y - TAP.y - 6) * tap.s;
  const win = sceneToScreen(width, height, WIN.x, WIN.y);
  const ww = WIN.w * win.s;
  const wh = WIN.h * win.s;
  const cloud = weather === 'cloudy' ? '#6a78a8' : '#4a5585';

  const knocking = event === 'bathroom.knock';
  const numb = event === 'bathroom.legs';
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {/* the door: jolts on each knock */}
      <Piece W={width} H={height} box={{ x: DOOR.x - 8, y: DOOR.y - 8, w: DOOR.w + 16, h: DOOR.h + 8 }} shift={{ x: knock.interpolate({ inputRange: [0, 1], outputRange: [0, 2.5] }) }}>
        <Rect x={DOOR.x - 8} y={DOOR.y - 8} width={DOOR.w + 16} height={DOOR.h + 8} rx="3" fill={day ? '#d8cfc0' : '#2b3550'} />
        <Rect x={DOOR.x} y={DOOR.y} width={DOOR.w} height={DOOR.h - 4} fill={day ? '#f4efe6' : '#3a4462'} />
        <Rect x={DOOR.x + 12} y={DOOR.y + 16} width={DOOR.w - 24} height="100" rx="3" fill="none" stroke={day ? '#ddd3c2' : '#2e3752'} strokeWidth="3" />
        <Rect x={DOOR.x + 12} y={DOOR.y + 136} width={DOOR.w - 24} height="130" rx="3" fill="none" stroke={day ? '#ddd3c2' : '#2e3752'} strokeWidth="3" />
        {/* handle + lock */}
        <Circle cx={DOOR.x + DOOR.w - 14} cy={DOOR.y + 150} r="5" fill={day ? '#b8a68a' : '#8a93a8'} />
        <Rect x={DOOR.x + DOOR.w - 26} y={DOOR.y + 146} width="14" height="5" rx="2.5" fill={day ? '#b8a68a' : '#8a93a8'} />
        <Circle cx={DOOR.x + DOOR.w - 14} cy={DOOR.y + 166} r="2.5" fill={day ? '#c96a3a' : '#ff5c5c'} />
        {/* a "do not disturb" sign that swings with the knocks */}
        <Rect x={DOOR.x + 30} y={DOOR.y + 40} width="48" height="30" rx="4" fill={day ? '#ffd23f' : '#c9a33a'} />
        <Path d={`M${DOOR.x + 40} ${DOOR.y + 52} l28 0 M${DOOR.x + 40} ${DOOR.y + 60} l20 0`} stroke="#5a4510" strokeWidth="3" strokeLinecap="round" />
      </Piece>
      {knocking && (
        <>
          {/* "KNOCK" pops beside the door with each knock */}
          {[{ x: DOOR.x + 6, y: DOOR.y - 34, r: -10 }, { x: DOOR.x + DOOR.w - 6, y: DOOR.y + 120, r: 10 }].map((p, i) => (
            <Piece key={i} W={width} H={height} box={{ x: p.x, y: p.y, w: 100, h: 38 }} opacity={knock} transform={[{ scale: knock.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.15] }) }, { rotate: `${p.r}deg` }]}>
              <Rect x={p.x + 2} y={p.y + 2} width="96" height="34" rx="8" fill="#ffd23f" stroke="#111" strokeWidth="3" />
              <SvgText x={p.x + 50} y={p.y + 26} fontSize="20" fontWeight="bold" fill="#111" textAnchor="middle">
                KNOCK!
              </SvgText>
            </Piece>
          ))}
          {/* two feet blocking the light under the door */}
          <Piece W={width} H={height} box={{ x: DOOR.x + 20, y: DOOR.y + DOOR.h - 6, w: 56, h: 8 }}>
            <Rect x={DOOR.x + 24} y={DOOR.y + DOOR.h - 4} width="16" height="5" fill="#1a1428" />
            <Rect x={DOOR.x + 54} y={DOOR.y + DOOR.h - 4} width="16" height="5" fill="#1a1428" />
          </Piece>
        </>
      )}
      {/* numb legs: pins and needles on both knees */}
      {numb &&
        KNEES.map((k, i) => (
          <Piece key={i} W={width} H={height} box={{ x: k.x - 46, y: k.y - 40, w: 92, h: 70 }} opacity={tingle} shift={{ y: tingle.interpolate({ inputRange: [0, 1], outputRange: [2, -2] }) }}>
            {[[-34, -22], [-6, -34], [24, -26], [36, 0], [-38, 8]].map(([dx, dy], j) => (
              <Path key={j} d={`M${k.x + dx - 6} ${k.y + dy} l4 -5 l4 5 l4 -5`} stroke="#ffd23f" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            ))}
          </Piece>
        ))}
      {weather === 'stormy' && <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#dfe8ff', opacity: flash.interpolate({ inputRange: [0, 1], outputRange: [0, 0.14] }) }]} />}
      {/* the drop */}
      <Animated.View
        style={{
          position: 'absolute',
          left: tap.x - 2.5 * tap.s,
          top: tap.y,
          width: 5 * tap.s,
          height: 7 * tap.s,
          borderRadius: 3 * tap.s,
          backgroundColor: day ? '#8fc9ff' : '#9fb4e8',
          opacity: drip.interpolate({ inputRange: [0, 0.05, 0.95, 1], outputRange: [0, 0.9, 0.9, 0] }),
          transform: [{ translateY: drip.interpolate({ inputRange: [0, 1], outputRange: [0, fall] }) }],
        }}
      />
      {/* weather behind frosted glass: soft and blurry */}
      {weather !== 'clear' && (
        <View style={{ position: 'absolute', left: win.x, top: win.y, width: ww, height: wh, overflow: 'hidden' }}>
          <Animated.View style={{ position: 'absolute', left: -ww * 0.3, top: 0, width: ww * 1.6, height: wh, opacity: 0.55, transform: [{ translateX: drift.interpolate({ inputRange: [0, 1], outputRange: [-ww * 0.12, ww * 0.12] }) }] }}>
            <Svg width={ww * 1.6} height={wh} viewBox="0 0 160 112">
              <Ellipse cx="40" cy="30" rx="34" ry="16" fill={cloud} />
              <Ellipse cx="100" cy="44" rx="40" ry="18" fill={cloud} />
              <Ellipse cx="70" cy="80" rx="36" ry="14" fill={cloud} opacity={0.8} />
            </Svg>
          </Animated.View>
          {weather === 'stormy' && <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#f2f5ff', opacity: flash.interpolate({ inputRange: [0, 1], outputRange: [0, 0.7] }) }]} />}
          {wet && (
            <Animated.View style={{ position: 'absolute', left: 0, top: -wh, width: ww, height: wh * 2, transform: [{ translateY: rain.interpolate({ inputRange: [0, 1], outputRange: [0, wh] }) }] }}>
              <Svg width={ww} height={wh * 2} viewBox="0 0 100 224">
                {[0, 112].map((off) =>
                  [8, 22, 37, 51, 64, 79, 92].map((x, i) => <Path key={`${off}-${i}`} d={`M${x} ${off + ((i * 31) % 90)} q2 10 0 ${14 + (i % 3) * 6}`} stroke="#c9d6ff" strokeWidth={1.6} opacity={0.5} fill="none" strokeLinecap="round" />),
                )}
              </Svg>
            </Animated.View>
          )}
          {/* the frosting: a milky layer over everything behind the glass */}
          <View style={[StyleSheet.absoluteFill, { backgroundColor: day ? 'rgba(255,255,255,0.35)' : 'rgba(150,170,220,0.18)' }]} />
          <View style={{ position: 'absolute', left: ww / 2 - 1.5 * win.s, top: 0, width: 3 * win.s, height: wh, backgroundColor: day ? '#ffffff' : '#2b3550' }} />
        </View>
      )}
    </View>
  );
}
