/**
 * Couch: first-person on the living-room couch under a blanket, your dog asleep on the cushion next to you
 * (left) and your cat curled up on the armrest (right). In front: the coffee table, the TV on its stand, a
 * floor lamp, a window with the weather outside.
 * Night: dark purple room, warm lamp, the TV still on ("Are you still watching?") flickering blue light.
 * Morning: daylight, sunbeam through the window, TV and lamp off.
 * Animated (only while the room is visible): the dog breathes, wags its tail now and then and puffs out
 * z's; the cat breathes, swishes the tip of its tail and sometimes opens its eyes; steam from the mug;
 * the TV light flickers; clouds / rain / lightning in the window.
 */
import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { SCENE_H, SCENE_W, sceneToScreen, TimeOfDay, Weather } from '../BedroomScene';
import { forever, NATIVE } from './forever';
import { Piece } from './piece';

/** Where the phone rests (on the blanket over your lap), in scene coordinates */
export const COUCH_PHONE_REST = { x: 262, y: 742 };

const WIN = { x: 40, y: 112, w: 116, h: 200 };
const TV = { x: 182, y: 352, w: 146, h: 92 };
const MUG = { x: 252, y: 574 };
const DOG_TAIL = { x: 16, y: 716 };
const CAT_TAIL = { x: 384, y: 612 };
/** how much higher than the cushion's drawing the dog sits (scene units) */
const DOG_LIFT = 26;

const NIGHT = { wall: ['#2b2244', '#1b1630'], floor: '#1a1424', rug: '#43285a', couch: ['#4b3a86', '#2f2560'], couchTop: '#5d4aa0', blanket: ['#2f7a74', '#1d4f4b'], table: '#4a3324', tableTop: '#5e4230', frame: '#120e1e', sky: ['#0d1430', '#24305e'], curtain: '#5a2f4f', dog: '#c48448', dogDark: '#8f5a2c', cat: '#3f3f4e', catLight: '#e8e4ee' };
const DAY = { wall: ['#f6e7d2', '#ead6bc'], floor: '#c79f78', rug: '#d9845a', couch: ['#6f8fd0', '#4f6fb3'], couchTop: '#89a6e0', blanket: ['#58c4b8', '#3a9a90'], table: '#8a6040', tableTop: '#a8774f', frame: '#ffffff', sky: ['#7cc7ff', '#d6f0ff'], curtain: '#e88aa8', dog: '#d79a5c', dogDark: '#a8703c', cat: '#4a4a5a', catLight: '#ffffff' };

export function CouchScene({ width, height, weather = 'clear', time = 'night', animate = false, event = null }: { width: number; height: number; weather?: Weather; time?: TimeOfDay; animate?: boolean; event?: string | null }) {
  // "Fetch!": the dog is wide awake, staring at you (and the ball)
  const fetch = event === 'couch.fetch';
  const day = time === 'morning';
  const c = day ? DAY : NIGHT;
  if (day) weather = 'clear';
  const W = width;
  const H = height;

  const breathe = useRef(new Animated.Value(0)).current;
  const wag = useRef(new Animated.Value(0)).current;
  const swish = useRef(new Animated.Value(0)).current;
  const catEyes = useRef(new Animated.Value(0)).current;
  const steam = useRef(new Animated.Value(0)).current;
  const tv = useRef(new Animated.Value(1)).current;
  const zz = useRef(new Animated.Value(0)).current;
  const drift = useRef(new Animated.Value(0)).current;
  const rain = useRef(new Animated.Value(0)).current;
  const flash = useRef(new Animated.Value(0)).current;
  const wet = weather === 'rainy' || weather === 'stormy';

  useEffect(() => {
    if (!animate) return;
    [breathe, wag, swish, catEyes, steam, zz, drift, rain, flash].forEach((v) => v.setValue(0));
    tv.setValue(1);
    const t = (v: Animated.Value, toValue: number, duration: number, easing = Easing.inOut(Easing.sin)) => Animated.timing(v, { toValue, duration, easing, useNativeDriver: NATIVE });
    const loops = [
      forever(Animated.sequence([t(breathe, 1, 1500), t(breathe, 0, 1700)])),
      // a burst of wagging every few seconds (dreaming of treats)
      forever(Animated.sequence([Animated.delay(2600), ...Array.from({ length: 4 }, () => [t(wag, 1, 130), t(wag, -1, 130)]).flat(), t(wag, 0, 160), Animated.delay(1800)])),
      forever(Animated.sequence([t(swish, 1, 900), t(swish, -1, 1100), t(swish, 0, 800), Animated.delay(1200)])),
      // the cat opens its eyes now and then, looks at you, and goes back to sleep
      forever(Animated.sequence([Animated.delay(5200), t(catEyes, 1, 160), Animated.delay(1400), t(catEyes, 0, 220), Animated.delay(2400)])),
      forever(t(steam, 1, 2600, Easing.linear), () => steam.setValue(0)),
    ];
    if (!day) {
      loops.push(forever(t(zz, 1, 2800, Easing.out(Easing.quad)), () => zz.setValue(0)));
      loops.push(forever(Animated.sequence([t(tv, 0.55, 120, Easing.linear), t(tv, 1, 260, Easing.linear), Animated.delay(900), t(tv, 0.75, 90, Easing.linear), t(tv, 0.95, 140, Easing.linear), Animated.delay(1400), t(tv, 0.6, 200, Easing.linear), t(tv, 1, 180, Easing.linear), Animated.delay(700)])));
    }
    if (weather !== 'clear') loops.push(forever(Animated.sequence([t(drift, 1, 7000), t(drift, 0, 7000)])));
    if (wet) loops.push(forever(t(rain, 1, weather === 'stormy' ? 700 : 1000, Easing.linear), () => rain.setValue(0)));
    if (weather === 'stormy')
      loops.push(forever(Animated.sequence([Animated.delay(2200), t(flash, 1, 60, Easing.linear), t(flash, 0.2, 90, Easing.linear), t(flash, 0.9, 50, Easing.linear), t(flash, 0, 450, Easing.linear), Animated.delay(2400)])));
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [animate, day, weather, wet, breathe, wag, swish, catEyes, steam, tv, zz, drift, rain, flash]);

  const svg = (children: React.ReactNode, defs?: React.ReactNode) => (
    <Svg width={W} height={H} viewBox={`0 0 ${SCENE_W} ${SCENE_H}`} preserveAspectRatio="xMidYMid slice" style={StyleSheet.absoluteFill}>
      {defs && <Defs>{defs}</Defs>}
      {children}
    </Svg>
  );
  const win = sceneToScreen(W, H, WIN.x, WIN.y);
  const ww = WIN.w * win.s;
  const wh = WIN.h * win.s;
  const k = win.s;
  const breatheY = breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.045] });
  const catBreathe = breathe.interpolate({ inputRange: [0, 1], outputRange: [1.03, 1] });

  return (
    <View style={{ width: W, height: H, overflow: 'hidden' }} testID="couch-scene">
      {/* The room: wall, window, TV, lamp, floor, table, couch */}
      {svg(
        <>
          <Rect x="0" y="0" width={SCENE_W} height="540" fill="url(#cWall)" />
          {/* window + curtains (the weather is animated on top) */}
          <Rect x={WIN.x - 8} y={WIN.y - 8} width={WIN.w + 16} height={WIN.h + 16} rx="4" fill={c.frame} />
          <Rect x={WIN.x} y={WIN.y} width={WIN.w} height={WIN.h} fill="url(#cSky)" />
          {day ? <Circle cx={WIN.x + 82} cy={WIN.y + 46} r="22" fill="#fff6c8" /> : weather !== 'stormy' && <Circle cx={WIN.x + 80} cy={WIN.y + 44} r="13" fill="#f6f1c8" opacity={weather === 'clear' ? 0.9 : 0.4} />}
          {!day && weather === 'clear' && [[14, 30], [40, 80], [92, 120], [24, 150], [70, 20]].map(([x, y], i) => <Circle key={i} cx={WIN.x + x} cy={WIN.y + y} r="1.4" fill="#ffffff" opacity={0.8} />)}
          {/* rooftops across the street */}
          <Path d={`M${WIN.x} ${WIN.y + WIN.h} L${WIN.x} ${WIN.y + 150} L${WIN.x + 30} ${WIN.y + 136} L${WIN.x + 54} ${WIN.y + 150} L${WIN.x + 54} ${WIN.y + 128} L${WIN.x + 86} ${WIN.y + 128} L${WIN.x + 86} ${WIN.y + 146} L${WIN.x + WIN.w} ${WIN.y + 140} L${WIN.x + WIN.w} ${WIN.y + WIN.h} Z`} fill={day ? '#9db6cc' : '#0a0f22'} />
          {!day && [[12, 168], [62, 140], [70, 160], [98, 172]].map(([x, y], i) => <Rect key={i} x={WIN.x + x} y={WIN.y + y} width="6" height="7" fill="#ffd27a" opacity={0.8} />)}
          <Rect x={WIN.x + WIN.w / 2 - 2} y={WIN.y} width="4" height={WIN.h} fill={c.frame} />
          <Rect x={WIN.x} y={WIN.y + WIN.h / 2 - 2} width={WIN.w} height="4" fill={c.frame} />
          <Rect x={WIN.x - 26} y={WIN.y - 22} width={WIN.w + 52} height="6" rx="3" fill={day ? '#b89a72' : '#3a2c22'} />
          <Path d={`M${WIN.x - 24} ${WIN.y - 18} Q${WIN.x - 4} ${WIN.y + 100} ${WIN.x - 18} ${WIN.y + WIN.h + 30} L${WIN.x - 34} ${WIN.y + WIN.h + 30} L${WIN.x - 34} ${WIN.y - 18} Z`} fill={c.curtain} />
          <Path d={`M${WIN.x + WIN.w + 24} ${WIN.y - 18} Q${WIN.x + WIN.w + 4} ${WIN.y + 100} ${WIN.x + WIN.w + 18} ${WIN.y + WIN.h + 30} L${WIN.x + WIN.w + 34} ${WIN.y + WIN.h + 30} L${WIN.x + WIN.w + 34} ${WIN.y - 18} Z`} fill={c.curtain} />
          {day && <Path d={`M${WIN.x} ${WIN.y + WIN.h} L${WIN.x + WIN.w} ${WIN.y + WIN.h} L${WIN.x + WIN.w + 150} 640 L${WIN.x + 20} 640 Z`} fill="#fff4c4" opacity={0.22} />}
          {/* a picture on the wall: a dog and a cat, obviously */}
          <Rect x="206" y="150" width="86" height="64" rx="3" fill={day ? '#8a6040' : '#3a2c22'} />
          <Rect x="212" y="156" width="74" height="52" fill={day ? '#ffe9c4' : '#2a3050'} />
          <Circle cx="234" cy="186" r="11" fill={c.dog} />
          <Circle cx="264" cy="188" r="9" fill={c.cat} />
          {/* floor lamp */}
          {!day && <Circle cx="360" cy="230" r="120" fill="url(#cLamp)" />}
          <Rect x="358" y="232" width="5" height="306" fill={day ? '#6d5a48' : '#2a2030'} />
          <Ellipse cx="360" cy="538" rx="22" ry="5" fill={day ? '#6d5a48' : '#2a2030'} />
          <Path d="M330 232 L392 232 L380 180 L342 180 Z" fill={day ? '#f4ead8' : '#ffd99a'} />
          {/* TV on its stand */}
          <Rect x="168" y="456" width="174" height="80" rx="4" fill={day ? '#7a5638' : '#2c2032'} />
          <Rect x="178" y="470" width="72" height="54" rx="3" fill="none" stroke={day ? '#5e4028' : '#1c1422'} strokeWidth="2" />
          <Rect x="260" y="470" width="72" height="54" rx="3" fill="none" stroke={day ? '#5e4028' : '#1c1422'} strokeWidth="2" />
          <Rect x="248" y="444" width="14" height="14" fill="#0b0b10" />
          <Rect x={TV.x - 6} y={TV.y - 6} width={TV.w + 12} height={TV.h + 12} rx="5" fill="#0b0b10" />
          <Rect x={TV.x} y={TV.y} width={TV.w} height={TV.h} fill={day ? '#141820' : '#1d3a7a'} />
          {!day && (
            <G>
              <SvgText x={TV.x + TV.w / 2} y={TV.y + 38} fontSize="11" fontWeight="bold" fill="#ffffff" textAnchor="middle">
                Are you still watching?
              </SvgText>
              <Rect x={TV.x + 26} y={TV.y + 52} width="42" height="16" rx="3" fill="#ffffff" opacity={0.9} />
              <SvgText x={TV.x + 47} y={TV.y + 64} fontSize="9" fontWeight="bold" fill="#1d3a7a" textAnchor="middle">
                Yes
              </SvgText>
              <Rect x={TV.x + 78} y={TV.y + 52} width="42" height="16" rx="3" fill="#ffffff" opacity={0.3} />
              <SvgText x={TV.x + 99} y={TV.y + 64} fontSize="9" fontWeight="bold" fill="#ffffff" textAnchor="middle">
                No
              </SvgText>
            </G>
          )}
          <Path d={`M${TV.x + 10} ${TV.y + TV.h - 8} L${TV.x + 60} ${TV.y + 6}`} stroke="#ffffff" strokeWidth="3" opacity={day ? 0.18 : 0.08} />
          {/* floor + rug */}
          <Rect x="0" y="538" width={SCENE_W} height={SCENE_H - 538} fill={c.floor} />
          <Rect x="0" y="534" width={SCENE_W} height="6" fill={day ? '#e6d2b8' : '#140f1c'} />
          <Ellipse cx="200" cy="640" rx="250" ry="78" fill={c.rug} />
          <Ellipse cx="200" cy="640" rx="210" ry="58" fill="none" stroke="#ffffff" strokeWidth="3" opacity={0.12} />
          {/* coffee table, mug, remote, a chewed ball */}
          <Rect x="92" y="608" width="10" height="44" fill={c.table} />
          <Rect x="288" y="608" width="10" height="44" fill={c.table} />
          <Path d="M70 590 L320 590 L334 612 L56 612 Z" fill={c.tableTop} />
          <Rect x="56" y="612" width="278" height="8" fill={c.table} />
          <Rect x={MUG.x - 12} y={MUG.y} width="24" height="22" rx="4" fill={day ? '#ffffff' : '#d9d4e8'} />
          <Path d={`M${MUG.x + 12} ${MUG.y + 5} q9 0 9 7 q0 7 -9 7`} stroke={day ? '#ffffff' : '#d9d4e8'} strokeWidth="3" fill="none" />
          <Rect x="132" y="592" width="44" height="10" rx="4" fill="#1a1a22" />
          <Circle cx="140" cy="597" r="2" fill="#ff5252" />
          <Circle cx="44" cy="676" r="13" fill="#7ee081" />
          <Path d="M33 670 Q44 678 55 670" stroke="#ffffff" strokeWidth="2" fill="none" opacity={0.7} />
          {/* the couch: the cushion next to you (left) and the armrest (right) */}
          <Path d="M-30 680 Q-20 650 30 648 L190 652 Q210 660 210 700 L210 844 L-30 844 Z" fill="url(#cCouch)" />
          <Path d="M-30 680 Q-20 650 30 648 L190 652 Q210 660 210 680 L-30 690 Z" fill={c.couchTop} opacity={0.6} />
          <Path d="M318 620 Q318 600 350 600 L420 600 L420 844 L304 844 Z" fill="url(#cCouch)" />
          <Path d="M318 620 Q318 600 350 600 L420 600 L420 630 L318 636 Z" fill={c.couchTop} />
        </>,
        <>
          <LinearGradient id="cWall" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={c.wall[0]} />
            <Stop offset="1" stopColor={c.wall[1]} />
          </LinearGradient>
          <LinearGradient id="cSky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={c.sky[0]} />
            <Stop offset="1" stopColor={c.sky[1]} />
          </LinearGradient>
          <LinearGradient id="cCouch" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={c.couch[0]} />
            <Stop offset="1" stopColor={c.couch[1]} />
          </LinearGradient>
          <RadialGradient id="cLamp" cx="0.5" cy="0.5" r="0.5">
            <Stop offset="0" stopColor="#ffcf8a" stopOpacity="0.4" />
            <Stop offset="1" stopColor="#ffcf8a" stopOpacity="0" />
          </RadialGradient>
        </>,
      )}

      {/* the TV's light on the room (night) */}
      {!day && (
        <Piece W={W} H={H} box={{ x: 40, y: 280, w: 430, h: 420 }} opacity={tv.interpolate({ inputRange: [0, 1], outputRange: [0, 0.55] })}>
          <Defs>
            <RadialGradient id="cTv" cx="0.5" cy="0.5" r="0.5">
              <Stop offset="0" stopColor="#5e8bff" stopOpacity="0.5" />
              <Stop offset="1" stopColor="#5e8bff" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Ellipse cx="255" cy="470" rx="210" ry="200" fill="url(#cTv)" />
        </Piece>
      )}

      {/* weather in the window */}
      {weather !== 'clear' && (
        <View pointerEvents="none" style={{ position: 'absolute', left: win.x, top: win.y, width: ww, height: wh, overflow: 'hidden' }}>
          <Animated.View style={{ position: 'absolute', left: -ww * 0.3, top: 0, width: ww * 1.6, height: wh * 0.6, opacity: 0.85, transform: [{ translateX: drift.interpolate({ inputRange: [0, 1], outputRange: [-ww * 0.15, ww * 0.15] }) }] }}>
            <Svg width={ww * 1.6} height={wh * 0.6} viewBox="0 0 160 100">
              <Ellipse cx="44" cy="26" rx="34" ry="13" fill={weather === 'cloudy' ? '#5a6898' : '#3c4672'} />
              <Ellipse cx="110" cy="44" rx="40" ry="15" fill={weather === 'cloudy' ? '#5a6898' : '#3c4672'} />
            </Svg>
          </Animated.View>
          {weather === 'stormy' && <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#f2f5ff', opacity: flash.interpolate({ inputRange: [0, 1], outputRange: [0, 0.75] }) }]} />}
          {wet && (
            <Animated.View style={{ position: 'absolute', left: 0, top: -wh, width: ww, height: wh * 2, transform: [{ translateY: rain.interpolate({ inputRange: [0, 1], outputRange: [0, wh] }) }] }}>
              <Svg width={ww} height={wh * 2} viewBox="0 0 116 400">
                {[0, 200].map((off) => [8, 24, 40, 58, 74, 90, 106].map((x, i) => <Path key={`${off}-${i}`} d={`M${x} ${off + ((i * 53) % 170)} l-3 18`} stroke="#c9d6ff" strokeWidth={1.4} opacity={0.6} strokeLinecap="round" />))}
              </Svg>
            </Animated.View>
          )}
          <View style={{ position: 'absolute', left: ww / 2 - 2 * k, top: 0, width: 4 * k, height: wh, backgroundColor: c.frame }} />
          <View style={{ position: 'absolute', top: wh / 2 - 2 * k, left: 0, height: 4 * k, width: ww, backgroundColor: c.frame }} />
        </View>
      )}
      {weather === 'stormy' && <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#dfe8ff', opacity: flash.interpolate({ inputRange: [0, 1], outputRange: [0, 0.12] }) }]} />}

      {/* steam from the mug */}
      <Piece W={W} H={H} box={{ x: MUG.x - 16, y: MUG.y - 52, w: 32, h: 52 }} shift={{ y: steam.interpolate({ inputRange: [0, 1], outputRange: [8, -10] }) }} opacity={steam.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 0.6, 0] })}>
        <Path d={`M${MUG.x - 4} ${MUG.y - 4} q-6 -10 0 -20 q6 -10 0 -22`} stroke="#ffffff" strokeWidth="3" fill="none" strokeLinecap="round" />
        <Path d={`M${MUG.x + 5} ${MUG.y - 6} q-5 -9 0 -18 q5 -9 0 -18`} stroke="#ffffff" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      </Piece>

      {/* You: under the blanket, knees up a bit */}
      {svg(
        <>
          <Path d="M150 844 L170 700 Q190 650 250 652 Q300 654 316 700 L346 844 Z" fill="url(#cBlanket)" />
          <Path d="M200 700 Q250 680 300 706" stroke="#ffffff" strokeWidth="3" opacity={0.15} fill="none" strokeLinecap="round" />
          {[0, 1, 2, 3].map((i) => <Path key={i} d={`M${172 + i * 4} ${740 + i * 26} L${330 + i * 5} ${740 + i * 26}`} stroke="#ffffff" strokeWidth="2" opacity={0.1} />)}
          {!day && <Ellipse cx={COUCH_PHONE_REST.x} cy={COUCH_PHONE_REST.y + 12} rx="40" ry="12" fill="#9fb4ff" opacity={0.14} />}
          {/* your left hand on the blanket */}
          <Ellipse cx="226" cy="788" rx="26" ry="16" fill="#e1a27c" />
          <Ellipse cx="242" cy="776" rx="8" ry="12" fill="#e1a27c" />
        </>,
        <LinearGradient id="cBlanket" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={c.blanket[0]} />
          <Stop offset="1" stopColor={c.blanket[1]} />
        </LinearGradient>,
      )}

      {/* (the dog lies a bit higher on the cushion so its face shows on shorter screens too) */}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { transform: [{ translateY: -DOG_LIFT * k }] }]}>
      {/* The dog, asleep on the cushion: tail (wags), body (breathes), head on its paws */}
      <Piece W={W} H={H} box={{ x: DOG_TAIL.x - 60, y: DOG_TAIL.y - 60, w: 120, h: 120 }} pivot={DOG_TAIL} transform={[{ rotate: wag.interpolate({ inputRange: [-1, 1], outputRange: ['-28deg', '28deg'] }) }]}>
        <Path d={`M${DOG_TAIL.x} ${DOG_TAIL.y} Q${DOG_TAIL.x - 30} ${DOG_TAIL.y - 20} ${DOG_TAIL.x - 34} ${DOG_TAIL.y - 52}`} stroke={c.dog} strokeWidth="13" fill="none" strokeLinecap="round" />
      </Piece>
      <Piece W={W} H={H} box={{ x: 0, y: 670, w: 170, h: 110 }} pivot={{ x: 85, y: 780 }} transform={[{ scaleY: breatheY }]}>
        <Ellipse cx="82" cy="730" rx="78" ry="44" fill={c.dog} />
        <Ellipse cx="70" cy="748" rx="54" ry="22" fill={c.dogDark} opacity={0.35} />
        <Ellipse cx="38" cy="760" rx="22" ry="12" fill={c.dog} />
      </Piece>
      <Piece W={W} H={H} box={{ x: 110, y: 668, w: 100, h: 100 }}>
        {/* paws */}
        <Ellipse cx="160" cy="752" rx="26" ry="10" fill={c.dog} />
        <Ellipse cx="170" cy="742" rx="22" ry="9" fill={c.dog} />
        {/* head resting on them */}
        <Ellipse cx="160" cy="716" rx="32" ry="28" fill={c.dog} />
        <Ellipse cx="184" cy="728" rx="18" ry="13" fill={c.dog} />
        <Ellipse cx="197" cy="724" rx="6" ry="5" fill="#2a1a10" />
        {/* floppy ear */}
        <Path d="M136 696 Q120 712 128 742 Q140 744 146 724 Z" fill={c.dogDark} />
        {fetch ? (
          // wide awake, staring at you
          <>
            <Circle cx="169" cy="706" r="6" fill="#ffffff" />
            <Circle cx="171" cy="705" r="3.4" fill="#2a1a10" />
            <Path d="M160 696 q9 -5 18 0" stroke="#2a1a10" strokeWidth="2" fill="none" strokeLinecap="round" />
          </>
        ) : (
          // closed eye
          <Path d="M162 708 q7 5 14 0" stroke="#2a1a10" strokeWidth="2.6" fill="none" strokeLinecap="round" />
        )}
      </Piece>

      </View>
      {/* The cat, curled up on the armrest: body (breathes), tail tip (swishes), eyes (open now and then) */}
      <Piece W={W} H={H} box={{ x: CAT_TAIL.x - 34, y: CAT_TAIL.y - 34, w: 68, h: 68 }} pivot={CAT_TAIL} transform={[{ rotate: swish.interpolate({ inputRange: [-1, 1], outputRange: ['-35deg', '35deg'] }) }]}>
        <Path d={`M${CAT_TAIL.x} ${CAT_TAIL.y} Q${CAT_TAIL.x + 4} ${CAT_TAIL.y + 22} ${CAT_TAIL.x - 14} ${CAT_TAIL.y + 26}`} stroke={c.cat} strokeWidth="9" fill="none" strokeLinecap="round" />
      </Piece>
      <Piece W={W} H={H} box={{ x: 318, y: 560, w: 80, h: 50 }} pivot={{ x: 358, y: 608 }} transform={[{ scaleY: catBreathe }]}>
        <Ellipse cx="362" cy="588" rx="36" ry="20" fill={c.cat} />
        <Ellipse cx="350" cy="596" rx="16" ry="9" fill={c.catLight} />
      </Piece>
      <Piece W={W} H={H} box={{ x: 310, y: 556, w: 48, h: 50 }}>
        <Path d="M322 572 L320 556 L332 566 Z" fill={c.cat} />
        <Path d="M346 566 L352 554 L354 570 Z" fill={c.cat} />
        <Circle cx="336" cy="582" r="17" fill={c.cat} />
        <Path d="M326 582 q4 3 8 0 M339 582 q4 3 8 0" stroke={c.catLight} strokeWidth="1.8" fill="none" strokeLinecap="round" />
        <Path d="M334 589 l2 2 l2 -2" stroke="#ff9eb8" strokeWidth="1.6" fill="none" />
      </Piece>
      <Piece W={W} H={H} box={{ x: 320, y: 574, w: 32, h: 16 }} opacity={catEyes}>
        <Ellipse cx="330" cy="582" rx="4" ry="4.4" fill="#ffd23f" />
        <Ellipse cx="343" cy="582" rx="4" ry="4.4" fill="#ffd23f" />
        <Ellipse cx="330" cy="582" rx="1.4" ry="3.6" fill="#111" />
        <Ellipse cx="343" cy="582" rx="1.4" ry="3.6" fill="#111" />
      </Piece>

      {/* the dog's z's (night; not while it's awake) */}
      {!day && !fetch && (
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            ...(() => {
              const p = sceneToScreen(W, H, 168, 676 - DOG_LIFT);
              return { left: p.x, top: p.y };
            })(),
            opacity: zz.interpolate({ inputRange: [0, 0.2, 0.8, 1], outputRange: [0, 0.9, 0.6, 0] }),
            transform: [{ translateY: zz.interpolate({ inputRange: [0, 1], outputRange: [0, -34 * k] }) }, { translateX: zz.interpolate({ inputRange: [0, 1], outputRange: [0, 14 * k] }) }],
          }}
        >
          <Text style={{ color: '#dfe8ff', fontWeight: '900', fontSize: 14 * k }}>z</Text>
        </Animated.View>
      )}
    </View>
  );
}
