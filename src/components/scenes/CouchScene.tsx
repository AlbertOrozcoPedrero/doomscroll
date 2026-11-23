/**
 * Couch: first-person on the living-room couch under a blanket, your dog asleep on the cushion next to you
 * (left) and your cat curled up on the armrest (right). In front: the coffee table, the TV on its stand, a
 * floor lamp, a window with the weather outside.
 * Night: dark purple room, warm lamp, the TV on (a nature show: sunset at sea, a boat going by) flickering
 * blue light.
 * Events: "Still watching?" cuts the show to a black screen with the prompt (handled: the show comes back; missed:
 * the TV is off for the rest of the night). "Pet the dog": the dog sits up and puts its head on your lap, eyes
 * up, tongue out, tail going (handled: blissed out, hearts, for a moment). "Pet fight": the dog and the cat leave
 * their spots and brawl in a dust cloud on the rug (handled: back in their spots, both sulking for a moment;
 * missed: your mug is on the floor for the rest of the night).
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
import type { EventResult } from '../../state/nightStore';
import { endedAs, useAfterEvent } from './afterEvent';
import { Piece } from './piece';

/** Where the phone rests (on the blanket over your lap), in scene coordinates */
export const COUCH_PHONE_REST = { x: 262, y: 742 };

const WIN = { x: 40, y: 112, w: 116, h: 200 };
const TV = { x: 182, y: 352, w: 146, h: 92 };
/** the pet fight's dust cloud, on the rug in front of you (the event's tap spot is its centre) */
const FIGHT = { x: 196, y: 556 };
/** "Pet the dog": where its head lands on your lap (before the dog's DOG_LIFT), and how long it's blissed out after */
const PET_HEAD = { x: 198, y: 712 };
const BLISS_MS = 4000;
/** after a pet fight you split up, both sulk this long */
const SULK_MS = 4000;
const MUG = { x: 252, y: 574 };
const DOG_TAIL = { x: 16, y: 716 };
const CAT_TAIL = { x: 384, y: 612 };
/** how much higher than the cushion's drawing the dog sits (scene units) */
const DOG_LIFT = 26;

const NIGHT = { wall: ['#2b2244', '#1b1630'], floor: '#1a1424', rug: '#43285a', couch: ['#4b3a86', '#2f2560'], couchTop: '#5d4aa0', blanket: ['#2f7a74', '#1d4f4b'], table: '#4a3324', tableTop: '#5e4230', frame: '#120e1e', sky: ['#0d1430', '#24305e'], curtain: '#5a2f4f', dog: '#c48448', dogDark: '#8f5a2c', cat: '#3f3f4e', catLight: '#e8e4ee' };
const DAY = { wall: ['#f6e7d2', '#ead6bc'], floor: '#c79f78', rug: '#d9845a', couch: ['#6f8fd0', '#4f6fb3'], couchTop: '#89a6e0', blanket: ['#58c4b8', '#3a9a90'], table: '#8a6040', tableTop: '#a8774f', frame: '#ffffff', sky: ['#7cc7ff', '#d6f0ff'], curtain: '#e88aa8', dog: '#d79a5c', dogDark: '#a8703c', cat: '#4a4a5a', catLight: '#ffffff' };

export function CouchScene({ width, height, weather = 'clear', time = 'night', animate = false, event = null, eventResult = null }: { width: number; height: number; weather?: Weather; time?: TimeOfDay; animate?: boolean; event?: string | null; eventResult?: EventResult | null }) {
  // "Pet the dog": its head is on your lap, begging for scratches; scratched enough, it's blissed out for a bit
  const pet = event === 'couch.pet';
  const bliss = useAfterEvent(eventResult, 'couch.pet', true, BLISS_MS);
  // "Pet fight": they're both in the dust cloud on the rug; split up, they sulk for a bit; missed, the mug's on the floor
  const fight = event === 'couch.fight';
  const sulk = useAfterEvent(eventResult, 'couch.fight', true, SULK_MS);
  const mugDown = endedAs(eventResult, 'couch.fight', false);
  // "Still watching?": the show pauses and asks; nobody answered → the TV is off for the rest of the night
  const asking = event === 'couch.still';
  const day = time === 'morning';
  const tvOff = day || endedAs(eventResult, 'couch.still', false);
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
  const boat = useRef(new Animated.Value(0)).current;
  const brawl = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(0)).current;
  const wet = weather === 'rainy' || weather === 'stormy';

  useEffect(() => {
    if (!animate) return;
    [breathe, wag, swish, catEyes, steam, zz, drift, rain, flash, boat, brawl, pop].forEach((v) => v.setValue(0));
    tv.setValue(1);
    const t = (v: Animated.Value, toValue: number, duration: number, easing = Easing.inOut(Easing.sin)) => Animated.timing(v, { toValue, duration, easing, useNativeDriver: NATIVE });
    const loops = [
      forever(Animated.sequence([t(breathe, 1, 1500), t(breathe, 0, 1700)])),
      // a burst of wagging every few seconds (dreaming of treats); nonstop while it begs for scratches
      pet || bliss ? forever(Animated.sequence([t(wag, 1, 110), t(wag, -1, 110)])) : forever(Animated.sequence([Animated.delay(2600), ...Array.from({ length: 4 }, () => [t(wag, 1, 130), t(wag, -1, 130)]).flat(), t(wag, 0, 160), Animated.delay(1800)])),
      forever(Animated.sequence([t(swish, 1, 900), t(swish, -1, 1100), t(swish, 0, 800), Animated.delay(1200)])),
      // the cat opens its eyes now and then, looks at you, and goes back to sleep
      forever(Animated.sequence([Animated.delay(5200), t(catEyes, 1, 160), Animated.delay(1400), t(catEyes, 0, 220), Animated.delay(2400)])),
      forever(t(steam, 1, 2600, Easing.linear), () => steam.setValue(0)),
    ];
    if (fight) {
      // the cloud shakes and lurches, symbols pop in and out
      loops.push(forever(Animated.sequence([t(brawl, 1, 90, Easing.linear), t(brawl, -1, 130, Easing.linear), t(brawl, 0.6, 100, Easing.linear), t(brawl, -0.4, 90, Easing.linear), t(brawl, 0, 80, Easing.linear)])));
      loops.push(forever(t(pop, 1, 900, Easing.linear), () => pop.setValue(0)));
    }
    if (!day) loops.push(forever(t(zz, 1, 2800, Easing.out(Easing.quad)), () => zz.setValue(0)));
    if (!tvOff) {
      // the show: a boat crossing the sea (not while it's paused)
      if (!asking) loops.push(forever(t(boat, 1, 16000, Easing.linear), () => boat.setValue(0)));
      loops.push(forever(Animated.sequence([t(tv, 0.55, 120, Easing.linear), t(tv, 1, 260, Easing.linear), Animated.delay(900), t(tv, 0.75, 90, Easing.linear), t(tv, 0.95, 140, Easing.linear), Animated.delay(1400), t(tv, 0.6, 200, Easing.linear), t(tv, 1, 180, Easing.linear), Animated.delay(700)])));
    }
    if (weather !== 'clear') loops.push(forever(Animated.sequence([t(drift, 1, 7000), t(drift, 0, 7000)])));
    if (wet) loops.push(forever(t(rain, 1, weather === 'stormy' ? 700 : 1000, Easing.linear), () => rain.setValue(0)));
    if (weather === 'stormy')
      loops.push(forever(Animated.sequence([Animated.delay(2200), t(flash, 1, 60, Easing.linear), t(flash, 0.2, 90, Easing.linear), t(flash, 0.9, 50, Easing.linear), t(flash, 0, 450, Easing.linear), Animated.delay(2400)])));
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [animate, day, weather, wet, fight, asking, tvOff, pet, bliss, breathe, wag, swish, catEyes, steam, tv, zz, drift, rain, flash, boat, brawl, pop]);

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
          <Rect x={TV.x} y={TV.y} width={TV.w} height={TV.h} fill={tvOff ? (day ? '#141820' : '#07070b') : '#1d3a7a'} />
          {!tvOff && !asking && <TvShow />}
          {!tvOff && asking && (
            <G>
              {/* the show cut to black, just the question */}
              <Rect x={TV.x} y={TV.y} width={TV.w} height={TV.h} fill="#000000" />
              <SvgText x={TV.x + TV.w / 2} y={TV.y + 38} fontSize="11" fontWeight="bold" fill="#ffffff" textAnchor="middle">
                Are you still watching?
              </SvgText>
              <Rect x={TV.x + 26} y={TV.y + 52} width="42" height="16" rx="3" fill="#ffffff" opacity={0.9} />
              <SvgText x={TV.x + 47} y={TV.y + 64} fontSize="9" fontWeight="bold" fill="#000000" textAnchor="middle">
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
          {mugDown ? (
            // knocked off in the fight: a coffee trail on the table, the mug on its side on the floor
            <G testID="couch-mug-down">
              <Ellipse cx={MUG.x + 8} cy={MUG.y + 22} rx="22" ry="4" fill="#6b4226" opacity={0.75} />
              <Path d={`M${MUG.x + 26} ${MUG.y + 34} q2 10 -1 16`} stroke="#6b4226" strokeWidth="4" strokeLinecap="round" fill="none" opacity={0.8} />
              <Ellipse cx="258" cy="640" rx="30" ry="6" fill="#6b4226" opacity={0.7} />
              <Rect x="262" y="622" width="24" height="18" rx="4" fill={day ? '#ffffff' : '#d9d4e8'} transform="rotate(84 274 631)" />
              <Ellipse cx="270" cy="631" rx="5" ry="9" fill="#3a2414" transform="rotate(-6 270 631)" />
            </G>
          ) : (
            <>
              <Rect x={MUG.x - 12} y={MUG.y} width="24" height="22" rx="4" fill={day ? '#ffffff' : '#d9d4e8'} />
              <Path d={`M${MUG.x + 12} ${MUG.y + 5} q9 0 9 7 q0 7 -9 7`} stroke={day ? '#ffffff' : '#d9d4e8'} strokeWidth="3" fill="none" />
            </>
          )}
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

      {/* the TV's light on the room (night, while the show is on; not on the black "still watching?" screen) */}
      {!tvOff && !asking && (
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

      {/* the boat on the TV show (clipped to the screen) */}
      {!tvOff && !asking && (
        <View pointerEvents="none" style={{ position: 'absolute', ...(() => { const p = sceneToScreen(W, H, TV.x, TV.y); return { left: p.x, top: p.y }; })(), width: TV.w * k, height: TV.h * k, overflow: 'hidden' }}>
          <Animated.View style={{ position: 'absolute', left: 0, top: 50 * k, width: 26 * k, height: 22 * k, transform: [{ translateX: boat.interpolate({ inputRange: [0, 1], outputRange: [-30 * k, (TV.w + 4) * k] }) }] }} testID="couch-tv-boat">
            <Svg width={26 * k} height={22 * k} viewBox="0 0 26 22">
              <Path d="M12 2 L12 15 L3 15 Z" fill="#fff4e0" />
              <Path d="M13 4 L13 15 L21 15 Z" fill="#ffd9b0" />
              <Path d="M1 16 L25 16 L21 21 L5 21 Z" fill="#3a1e3a" />
            </Svg>
          </Animated.View>
        </View>
      )}

      {/* steam from the mug */}
      {!mugDown && <Piece W={W} H={H} box={{ x: MUG.x - 16, y: MUG.y - 52, w: 32, h: 52 }} shift={{ y: steam.interpolate({ inputRange: [0, 1], outputRange: [8, -10] }) }} opacity={steam.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 0.6, 0] })}>
        <Path d={`M${MUG.x - 4} ${MUG.y - 4} q-6 -10 0 -20 q6 -10 0 -22`} stroke="#ffffff" strokeWidth="3" fill="none" strokeLinecap="round" />
        <Path d={`M${MUG.x + 5} ${MUG.y - 6} q-5 -9 0 -18 q5 -9 0 -18`} stroke="#ffffff" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      </Piece>}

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
      {!fight && <View pointerEvents="none" style={[StyleSheet.absoluteFill, { transform: [{ translateY: -DOG_LIFT * k }] }]}>
      {/* The dog, asleep on the cushion: tail (wags), body (breathes), head on its paws */}
      <Piece W={W} H={H} box={{ x: DOG_TAIL.x - 60, y: DOG_TAIL.y - 60, w: 120, h: 120 }} pivot={DOG_TAIL} transform={[{ rotate: wag.interpolate({ inputRange: [-1, 1], outputRange: ['-28deg', '28deg'] }) }]}>
        <Path d={`M${DOG_TAIL.x} ${DOG_TAIL.y} Q${DOG_TAIL.x - 30} ${DOG_TAIL.y - 20} ${DOG_TAIL.x - 34} ${DOG_TAIL.y - 52}`} stroke={c.dog} strokeWidth="13" fill="none" strokeLinecap="round" />
      </Piece>
      <Piece W={W} H={H} box={{ x: 0, y: 670, w: 170, h: 110 }} pivot={{ x: 85, y: 780 }} transform={[{ scaleY: breatheY }]}>
        <Ellipse cx="82" cy="730" rx="78" ry="44" fill={c.dog} />
        <Ellipse cx="70" cy="748" rx="54" ry="22" fill={c.dogDark} opacity={0.35} />
        <Ellipse cx="38" cy="760" rx="22" ry="12" fill={c.dog} />
      </Piece>
      {pet || bliss ? (
        <PettedHead W={W} H={H} c={c} bliss={bliss} />
      ) : (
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
        {sulk ? (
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
      )}

      </View>}
      {/* The cat, curled up on the armrest: body (breathes), tail tip (swishes), eyes (open now and then) */}
      {!fight && (
      <>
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
      <Piece W={W} H={H} box={{ x: 320, y: 574, w: 32, h: 16 }} opacity={sulk ? 1 : catEyes}>
        <Ellipse cx="330" cy="582" rx="4" ry="4.4" fill="#ffd23f" />
        <Ellipse cx="343" cy="582" rx="4" ry="4.4" fill="#ffd23f" />
        <Ellipse cx="330" cy="582" rx="1.4" ry="3.6" fill="#111" />
        <Ellipse cx="343" cy="582" rx="1.4" ry="3.6" fill="#111" />
        {/* sulking after the fight: a glare */}
        {sulk && <Path d="M325 576 l9 3 M348 576 l-9 3" stroke={c.cat} strokeWidth="3" strokeLinecap="round" />}
      </Piece>
      </>
      )}

      {/* Pet fight: a dust cloud on the rug with bits of dog and cat sticking out */}
      {fight && <PetFight W={W} H={H} c={c} brawl={brawl} pop={pop} />}

      {/* the dog's z's (night; not while it's awake) */}
      {!day && !pet && !bliss && !fight && !sulk && (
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

/** The show on the TV (night): sunset at sea, a palm island. The boat is animated on top (CouchScene). */
function TvShow() {
  const { x, y, w, h } = TV;
  return (
    <G>
      <Defs>
        <LinearGradient id="cShowSky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#5b3fb0" />
          <Stop offset="0.55" stopColor="#ff8a5c" />
          <Stop offset="1" stopColor="#ffd27a" />
        </LinearGradient>
      </Defs>
      <Rect x={x} y={y} width={w} height={62} fill="url(#cShowSky)" />
      <Circle cx={x + 98} cy={y + 58} r="15" fill="#fff2a8" />
      <Rect x={x} y={y + 62} width={w} height={h - 62} fill="#2a4f9a" />
      {[0, 1, 2, 3].map((i) => (
        <Rect key={i} x={x + 98 - 14 + i * 3} y={y + 66 + i * 6} width={28 - i * 6} height="2" fill="#ffe08a" opacity={0.7 - i * 0.12} />
      ))}
      {[0, 1, 2].map((i) => <Path key={`w${i}`} d={`M${x + 8 + i * 44} ${y + 76 + (i % 2) * 8} q6 -3 12 0`} stroke="#8fb4ff" strokeWidth="1.4" fill="none" opacity={0.6} />)}
      {/* a palm island */}
      <Ellipse cx={x + 26} cy={y + 64} rx="24" ry="5" fill="#2a1a3a" />
      <Path d={`M${x + 26} ${y + 62} Q${x + 24} ${y + 44} ${x + 30} ${y + 32}`} stroke="#2a1a3a" strokeWidth="2.4" fill="none" />
      <Path d={`M${x + 30} ${y + 32} q-12 -4 -18 6 M${x + 30} ${y + 32} q12 -4 18 6 M${x + 30} ${y + 32} q-4 -10 -14 -10 M${x + 30} ${y + 32} q6 -10 16 -8`} stroke="#2a1a3a" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      {/* channel bug + a little "live" dot */}
      <SvgText x={x + w - 6} y={y + 11} fontSize="7" fontWeight="bold" fill="#ffffff" opacity={0.75} textAnchor="end">
        WILD+
      </SvgText>
    </G>
  );
}

type Colors = typeof NIGHT;

/** The pet fight: a shaking dust cloud with the dog's and the cat's heads, paws and tail poking out, and swearing */
function PetFight({ W, H, c, brawl, pop }: { W: number; H: number; c: Colors; brawl: Animated.Value; pop: Animated.Value }) {
  const { x, y } = FIGHT;
  const dust = c === NIGHT ? ['#9c90c4', '#c9c0e6'] : ['#d9cfc0', '#f4eee4'];
  const box = { x: x - 100, y: y - 82, w: 200, h: 160 };
  return (
    <>
      <Piece
        W={W}
        H={H}
        box={box}
        transform={[{ rotate: brawl.interpolate({ inputRange: [-1, 1], outputRange: ['-5deg', '5deg'] }) }, { scale: brawl.interpolate({ inputRange: [-1, 0, 1], outputRange: [0.97, 1, 1.04] }) }]}
      >
        {/* bits sticking out behind the cloud: the cat's bristling tail, a dog leg, a cat paw with claws */}
        <Path d={`M${x + 40} ${y - 26} L${x + 52} ${y - 50} L${x + 48} ${y - 52} L${x + 60} ${y - 70}`} stroke={c.cat} strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <Path d={`M${x + 34} ${y - 46} l6 -4 M${x + 58} ${y - 56} l7 2 M${x + 46} ${y - 66} l-6 -2`} stroke={c.cat} strokeWidth="3" strokeLinecap="round" />
        <Path d={`M${x - 44} ${y + 34} L${x - 70} ${y + 56}`} stroke={c.dog} strokeWidth="13" strokeLinecap="round" />
        <Ellipse cx={x - 72} cy={y + 59} rx="10" ry="7" fill={c.dog} />
        <Path d={`M${x + 52} ${y + 30} L${x + 80} ${y + 44}`} stroke={c.cat} strokeWidth="9" strokeLinecap="round" />
        <Circle cx={x + 82} cy={y + 45} r="6" fill={c.cat} />
        <Path d={`M${x + 86} ${y + 40} l5 -3 M${x + 88} ${y + 45} l6 0 M${x + 86} ${y + 50} l5 3`} stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" />
        {/* the cloud */}
        {[[-46, 4, 36], [-6, -24, 40], [40, -2, 38], [20, 34, 34], [-26, 38, 32], [52, 36, 24], [-60, 36, 22]].map(([dx, dy, r], i) => (
          <Circle key={`d${i}`} cx={x + dx} cy={y + dy + 3} r={r} fill={dust[0]} />
        ))}
        {[[-46, 4, 36], [-6, -24, 40], [40, -2, 38], [20, 34, 34], [-26, 38, 32], [52, 36, 24], [-60, 36, 22]].map(([dx, dy, r], i) => (
          <Circle key={`l${i}`} cx={x + dx} cy={y + dy} r={r - 3} fill={dust[1]} />
        ))}
        {/* the dog's head (left): floppy ear, angry eye, teeth */}
        <Ellipse cx={x - 58} cy={y - 8} rx="24" ry="20" fill={c.dog} />
        <Ellipse cx={x - 80} cy={y - 2} rx="14" ry="10" fill={c.dog} />
        <Ellipse cx={x - 91} cy={y - 5} rx="5" ry="4" fill="#2a1a10" />
        <Path d={`M${x - 46} ${y - 24} Q${x - 30} ${y - 12} ${x - 38} ${y + 12} Q${x - 50} ${y + 10} ${x - 50} ${y - 6} Z`} fill={c.dogDark} />
        <Circle cx={x - 66} cy={y - 14} r="5" fill="#ffffff" />
        <Circle cx={x - 68} cy={y - 13} r="2.6" fill="#2a1a10" />
        <Path d={`M${x - 74} ${y - 22} l12 4`} stroke="#2a1a10" strokeWidth="2.6" strokeLinecap="round" />
        <Path d={`M${x - 90} ${y + 6} Q${x - 78} ${y + 14} ${x - 68} ${y + 6}`} fill="#7a1f2a" />
        <Path d={`M${x - 86} ${y + 7} l2 3 l2 -3 M${x - 78} ${y + 8} l2 3 l2 -3`} stroke="#ffffff" strokeWidth="1.4" fill="#ffffff" />
        {/* the cat's head (right): ears flat-ish, slit eyes, hissing */}
        <Path d={`M${x + 50} ${y - 30} L${x + 42} ${y - 46} L${x + 58} ${y - 36} Z`} fill={c.cat} />
        <Path d={`M${x + 76} ${y - 36} L${x + 90} ${y - 44} L${x + 86} ${y - 28} Z`} fill={c.cat} />
        <Circle cx={x + 66} cy={y - 18} r="19" fill={c.cat} />
        <Ellipse cx={x + 58} cy={y - 22} rx="4.4" ry="4" fill="#ffd23f" />
        <Ellipse cx={x + 74} cy={y - 22} rx="4.4" ry="4" fill="#ffd23f" />
        <Ellipse cx={x + 58} cy={y - 22} rx="1.2" ry="3.4" fill="#111" />
        <Ellipse cx={x + 74} cy={y - 22} rx="1.2" ry="3.4" fill="#111" />
        <Path d={`M${x + 52} ${y - 29} l9 3 M${x + 80} ${y - 29} l-9 3`} stroke="#111" strokeWidth="2" strokeLinecap="round" />
        <Path d={`M${x + 60} ${y - 10} Q${x + 66} ${y - 2} ${x + 72} ${y - 10} Z`} fill="#ff9eb8" />
        <Path d={`M${x + 62} ${y - 10} l1 3 M${x + 70} ${y - 10} l-1 3`} stroke="#ffffff" strokeWidth="1.2" />
        <Path d={`M${x + 50} ${y - 14} l-12 -2 M${x + 50} ${y - 11} l-12 2 M${x + 82} ${y - 14} l12 -2 M${x + 82} ${y - 11} l12 2`} stroke={c.catLight} strokeWidth="1" opacity={0.8} />
      </Piece>
      {/* stars and swearing popping around the cloud */}
      {[
        { dx: -30, dy: -64, t: '#@!', col: '#ff5a5a', at: 0 },
        { dx: 82, dy: -70, t: '%&!', col: '#ffd23f', at: 0.33 },
        { dx: -96, dy: -44, t: '★', col: '#ffd23f', at: 0.66 },
        { dx: 92, dy: 6, t: '★', col: '#ffffff', at: 0.15 },
        { dx: 8, dy: 70, t: '!!', col: '#ff5a5a', at: 0.5 },
      ].map((p, i) => (
        <Piece
          key={i}
          W={W}
          H={H}
          box={{ x: x + p.dx - 20, y: y + p.dy - 14, w: 40, h: 22 }}
          opacity={pop.interpolate({ inputRange: [0, p.at, Math.min(p.at + 0.15, 0.99), Math.min(p.at + 0.45, 1), 1], outputRange: [0, 0, 1, 0, 0], extrapolate: 'clamp' })}
          transform={[{ scale: pop.interpolate({ inputRange: [0, p.at, Math.min(p.at + 0.15, 0.99), 1], outputRange: [0.6, 0.6, 1.15, 1.15], extrapolate: 'clamp' }) }]}
        >
          <SvgText x={x + p.dx} y={y + p.dy + 2} fontSize={p.t === '★' ? 16 : 14} fontWeight="900" fill={p.col} stroke="#111" strokeWidth="1" textAnchor="middle">
            {p.t}
          </SvgText>
        </Piece>
      ))}
    </>
  );
}

/**
 * "Pet the dog": the dog has sat up on its cushion and dropped its head on your lap (on the blanket): neck, paws on
 * your knee, big eyes looking up, tongue out. `bliss` (scratched enough): eyes shut happy, tongue lolling, hearts.
 * Drawn inside the dog's lifted layer, like the sleeping head.
 */
function PettedHead({ W, H, c, bliss }: { W: number; H: number; c: Colors; bliss: boolean }) {
  const { x, y } = PET_HEAD;
  return (
    <Piece W={W} H={H} box={{ x: 110, y: 640, w: 160, h: 120 }}>
      {/* neck from the cushion, paws on your knee */}
      <Path d={`M120 738 Q150 700 ${x - 16} ${y + 2} L${x - 6} ${y + 24} Q156 742 132 760 Z`} fill={c.dog} />
      <Ellipse cx={x - 14} cy={y + 34} rx="18" ry="8" fill={c.dog} />
      <Ellipse cx={x + 16} cy={y + 36} rx="16" ry="8" fill={c.dog} />
      {/* head, snout, nose */}
      <Ellipse cx={x} cy={y} rx="30" ry="26" fill={c.dog} />
      <Ellipse cx={x + 4} cy={y + 16} rx="17" ry="12" fill={c.dog} />
      <Ellipse cx={x + 4} cy={y + 18} rx="13" ry="8" fill={c.dogDark} opacity={0.25} />
      <Ellipse cx={x + 4} cy={y + 10} rx="6" ry="4.5" fill="#2a1a10" />
      {/* floppy ears */}
      <Path d={`M${x - 22} ${y - 18} Q${x - 42} ${y - 4} ${x - 34} ${y + 22} Q${x - 22} ${y + 22} ${x - 18} ${y} Z`} fill={c.dogDark} />
      <Path d={`M${x + 22} ${y - 18} Q${x + 42} ${y - 4} ${x + 34} ${y + 22} Q${x + 22} ${y + 22} ${x + 18} ${y} Z`} fill={c.dogDark} />
      {bliss ? (
        <>
          {/* eyes shut, happy, tongue lolling */}
          <Path d={`M${x - 16} ${y - 4} q6 -6 12 0 M${x + 6} ${y - 4} q6 -6 12 0`} stroke="#2a1a10" strokeWidth="2.6" fill="none" strokeLinecap="round" />
          <Path d={`M${x + 2} ${y + 22} q4 14 12 8 q2 -6 -2 -10 Z`} fill="#ff7a9a" />
          {[[-34, -40, 1], [24, -46, 0.8], [-4, -58, 0.65]].map(([dx, dy, sc], i) => (
            <Path key={i} d={`M${x + dx} ${y + dy + 4 * sc} c${-6 * sc} ${-8 * sc} ${-14 * sc} 0 0 ${10 * sc} c${14 * sc} ${-10 * sc} ${6 * sc} ${-18 * sc} 0 ${-10 * sc} Z`} fill="#ff5a8a" />
          ))}
        </>
      ) : (
        <>
          {/* puppy eyes looking up at you, tongue out */}
          <Circle cx={x - 10} cy={y - 4} r="6.5" fill="#ffffff" />
          <Circle cx={x + 12} cy={y - 4} r="6.5" fill="#ffffff" />
          <Circle cx={x - 10} cy={y - 7} r="4" fill="#2a1a10" />
          <Circle cx={x + 12} cy={y - 7} r="4" fill="#2a1a10" />
          <Circle cx={x - 9} cy={y - 8.5} r="1.3" fill="#ffffff" />
          <Circle cx={x + 13} cy={y - 8.5} r="1.3" fill="#ffffff" />
          <Path d={`M${x - 18} ${y - 14} q6 -5 12 -2 M${x + 6} ${y - 16} q6 -3 12 2`} stroke="#2a1a10" strokeWidth="2" fill="none" strokeLinecap="round" />
          <Path d={`M${x - 2} ${y + 22} q4 10 10 4 q0 -4 -2 -6 Z`} fill="#ff7a9a" />
        </>
      )}
    </Piece>
  );
}
