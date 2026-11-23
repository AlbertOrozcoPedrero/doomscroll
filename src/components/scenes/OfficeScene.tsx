/**
 * Office: first-person at your desk, late. In front: your monitor (screensaver bouncing around), keyboard,
 * a mug; across the open-plan office, rows of desks with monitors, a plant, the water cooler; at the back
 * a wall of windows with the city skyline, under ceiling light panels.
 * Night: lights mostly off, monitors glowing blue, the city's windows lit, one ceiling panel flickering.
 * Morning: daylight, blue sky, lights on.
 * "Boss incoming" handled: a spreadsheet is up on your screen for a few seconds (SPREADSHEET_MS), then the
 * screensaver comes back.
 * Animated (only while the office is visible): the screensaver logo bounces (DVD style), a ceiling panel
 * flickers, a far monitor cycles colours, city windows twinkle, steam from the mug, bubbles in the water
 * cooler, and rain / lightning on the windows.
 */
import { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import { GameLogo } from '../GameLogo';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import type { EventResult } from '../../state/nightStore';
import { useAfterEvent } from './afterEvent';
import { SCENE_H, SCENE_W, sceneToScreen, TimeOfDay, Weather } from '../BedroomScene';
import { forever, NATIVE } from './forever';
import { Piece } from './piece';

/** Where the phone rests (on the desk, right of the keyboard), in scene coordinates */
export const OFFICE_PHONE_REST = { x: 300, y: 742 };

const WINDOWS = { y: 92, h: 236 };
const SCREEN = { x: 40, y: 432, w: 200, h: 132 };
const MUG = { x: 340, y: 640 };
const COOLER = { x: 352, y: 352 };
/** how long the spreadsheet stays up after you woke the screen for the boss */
export const SPREADSHEET_MS = 5000;

const NIGHT = { ceiling: '#141a2c', wall: '#1d2438', mullion: '#0c101c', sky: ['#070b1c', '#1b2550'], city: '#0b1022', cityFar: '#121a36', lit: '#ffd27a', floor: ['#1b2234', '#121726'], desk: '#2a3146', deskTop: '#3a4360', chair: '#30384f', monitor: '#0b0d14', screen: '#1d3f8a', myDesk: ['#4a3a30', '#3a2c24'], panel: '#2a3350', panelOn: '#cfe0ff', plant: '#2f6a4a' };
const DAY = { ceiling: '#e8ecf2', wall: '#dfe4ec', mullion: '#9aa4b4', sky: ['#7cc7ff', '#d6f0ff'], city: '#8fa6c0', cityFar: '#b4c6da', lit: '#e8f4ff', floor: ['#9aa6b8', '#8592a6'], desk: '#c9ced8', deskTop: '#e6e9ef', chair: '#3a4256', monitor: '#1a1d26', screen: '#2a3550', myDesk: ['#c8a47e', '#b08a64'], panel: '#ffffff', panelOn: '#ffffff', plant: '#3f9a62' };

/** Skyline buildings across the street: [x, width, top] (the far row is drawn lighter) */
const NEAR_CITY: [number, number, number][] = [[-10, 60, 170], [54, 40, 210], [98, 70, 140], [172, 46, 190], [222, 64, 160], [290, 40, 220], [334, 70, 150]];
const FAR_CITY: [number, number, number][] = [[20, 40, 130], [80, 30, 110], [150, 50, 120], [250, 36, 105], [300, 44, 125]];
/** a few city windows that switch on and off */
const TWINKLE = [[120, 180], [236, 200], [346, 190], [70, 240], [312, 260], [190, 230]];

export function OfficeScene({ width, height, weather = 'clear', time = 'night', animate = false, event: _event = null, eventResult = null }: { width: number; height: number; weather?: Weather; time?: TimeOfDay; animate?: boolean; event?: string | null; eventResult?: EventResult | null }) {
  // you woke the screen in time: look busy (a spreadsheet) until the boss has walked past
  const busy = useAfterEvent(eventResult, 'office.boss', true, SPREADSHEET_MS);
  const day = time === 'morning';
  const c = day ? DAY : NIGHT;
  if (day) weather = 'clear';
  const W = width;
  const H = height;

  const bx = useRef(new Animated.Value(0)).current;
  const by = useRef(new Animated.Value(0)).current;
  const flick = useRef(new Animated.Value(1)).current;
  const hue = useRef(new Animated.Value(0)).current;
  const twinkle = useRef(new Animated.Value(0)).current;
  const steam = useRef(new Animated.Value(0)).current;
  const bubble = useRef(new Animated.Value(0)).current;
  const rain = useRef(new Animated.Value(0)).current;
  const flash = useRef(new Animated.Value(0)).current;
  const wet = weather === 'rainy' || weather === 'stormy';

  useEffect(() => {
    if (!animate) return;
    [bx, by, hue, twinkle, steam, bubble, rain, flash].forEach((v) => v.setValue(0));
    flick.setValue(1);
    const lin = (v: Animated.Value, toValue: number, duration: number) => Animated.timing(v, { toValue, duration, easing: Easing.linear, useNativeDriver: NATIVE });
    const loops = [
      // DVD-style bounce: x and y go back and forth at different speeds, so it wanders around the screen
      forever(Animated.sequence([lin(bx, 1, 3100), lin(bx, 0, 3100)])),
      forever(Animated.sequence([lin(by, 1, 2300), lin(by, 0, 2300)])),
      forever(lin(hue, 1, 6000), () => hue.setValue(0)),
      forever(lin(twinkle, 1, 9000), () => twinkle.setValue(0)),
      forever(lin(steam, 1, 2600), () => steam.setValue(0)),
      forever(Animated.sequence([lin(bubble, 1, 1400), Animated.delay(1800)]), () => bubble.setValue(0)),
    ];
    if (!day)
      loops.push(forever(Animated.sequence([Animated.delay(2400), lin(flick, 0.1, 50), lin(flick, 1, 60), lin(flick, 0.2, 40), lin(flick, 1, 80), Animated.delay(900), lin(flick, 0.05, 40), lin(flick, 1, 120), Animated.delay(3200)])));
    if (wet) loops.push(forever(lin(rain, 1, weather === 'stormy' ? 700 : 1000), () => rain.setValue(0)));
    if (weather === 'stormy')
      loops.push(forever(Animated.sequence([Animated.delay(2200), lin(flash, 1, 60), lin(flash, 0.2, 90), lin(flash, 0.9, 50), lin(flash, 0, 450), Animated.delay(2400)])));
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [animate, day, weather, wet, bx, by, flick, hue, twinkle, steam, bubble, rain, flash]);

  const svg = (children: React.ReactNode, defs?: React.ReactNode) => (
    <Svg width={W} height={H} viewBox={`0 0 ${SCENE_W} ${SCENE_H}`} preserveAspectRatio="xMidYMid slice" style={StyleSheet.absoluteFill}>
      {defs && <Defs>{defs}</Defs>}
      {children}
    </Svg>
  );
  const k = sceneToScreen(W, H, 0, 0).s;
  const scr = sceneToScreen(W, H, SCREEN.x, SCREEN.y);
  const sw = SCREEN.w * k;
  const sh = SCREEN.h * k;
  const logoW = 84 * k;
  const logoH = 16 * k;
  const win = sceneToScreen(W, H, 0, WINDOWS.y);

  return (
    <View style={{ width: W, height: H, overflow: 'hidden' }} testID="office-scene">
      {svg(
        <>
          {/* ceiling + light panels in perspective */}
          <Rect x="0" y="0" width={SCENE_W} height={WINDOWS.y} fill={c.ceiling} />
          <Path d="M30 14 L150 14 L140 34 L36 34 Z" fill={day ? c.panelOn : c.panel} />
          <Path d="M240 14 L360 14 L354 34 L250 34 Z" fill={day ? c.panelOn : c.panel} />
          <Path d="M90 58 L170 58 L166 70 L94 70 Z" fill={day ? c.panelOn : c.panel} />
          <Path d="M220 58 L300 58 L296 70 L224 70 Z" fill={day ? c.panelOn : c.panel} />
          {/* the wall of windows with the city behind */}
          <Rect x="0" y={WINDOWS.y} width={SCENE_W} height={WINDOWS.h} fill="url(#oSky)" />
          {day ? <Circle cx="300" cy="140" r="24" fill="#fff6c8" /> : <Circle cx="300" cy="132" r="12" fill="#f6f1c8" opacity={weather === 'clear' ? 0.9 : 0.35} />}
          {FAR_CITY.map(([x, w, top], i) => <Rect key={`f${i}`} x={x} y={top} width={w} height={WINDOWS.y + WINDOWS.h - top} fill={c.cityFar} />)}
          {NEAR_CITY.map(([x, w, top], i) => (
            <G key={`n${i}`}>
              <Rect x={x} y={top} width={w} height={WINDOWS.y + WINDOWS.h - top} fill={c.city} />
              {Array.from({ length: Math.floor((WINDOWS.y + WINDOWS.h - top - 14) / 16) }, (_, r) =>
                Array.from({ length: Math.floor((w - 8) / 12) }, (_, q) =>
                  (r * 7 + q * 3 + i) % 4 === 0 ? <Rect key={`${r}-${q}`} x={x + 6 + q * 12} y={top + 8 + r * 16} width="6" height="7" fill={c.lit} opacity={day ? 0.5 : 0.85} /> : null,
                ),
              )}
            </G>
          ))}
          {/* mullions */}
          {[0, 65, 130, 195, 260, 325, 390].map((x) => <Rect key={x} x={x - 3} y={WINDOWS.y} width="6" height={WINDOWS.h} fill={c.mullion} />)}
          <Rect x="0" y={WINDOWS.y - 4} width={SCENE_W} height="8" fill={c.mullion} />
          <Rect x="0" y={WINDOWS.y + WINDOWS.h - 4} width={SCENE_W} height="10" fill={c.mullion} />
          {/* lower wall + carpet */}
          <Rect x="0" y={WINDOWS.y + WINDOWS.h + 6} width={SCENE_W} height="60" fill={c.wall} />
          <Rect x="0" y="390" width={SCENE_W} height={SCENE_H - 390} fill="url(#oFloor)" />
          {/* far row of desks */}
          <Rect x="10" y="384" width="370" height="10" fill={c.deskTop} />
          {[30, 120, 210, 300].map((x, i) => (
            <G key={`fd${i}`}>
              <Rect x={x} y="356" width="44" height="28" rx="2" fill={c.monitor} />
              <Rect x={x + 3} y="359" width="38" height="22" fill={i === 1 || day ? c.monitor : c.screen} opacity={i === 1 ? 1 : 0.9} />
              <Rect x={x + 20} y="384" width="4" height="4" fill={c.monitor} />
              {i === 1 && <Circle cx={x + 40} cy="381" r="1.2" fill="#ff9a2e" />}
            </G>
          ))}
          <Rect x="10" y="394" width="370" height="20" fill={c.desk} />
          {/* a potted plant on the far desk, between two monitors; the water cooler (right) */}
          {[[-9, -22], [-2, -30], [6, -26], [11, -18], [-6, -14]].map(([dx, dy], i) => (
            <Ellipse key={i} cx={274 + dx} cy={366 + dy * 0.8} rx="5" ry="12" fill={c.plant} transform={`rotate(${dx * 2.4} ${274 + dx} ${366 + dy * 0.8})`} />
          ))}
          <Path d="M262 364 L286 364 L282 384 L266 384 Z" fill={day ? '#c96a3a' : '#7a4028'} />
          <Rect x="260" y="362" width="28" height="4" rx="2" fill={day ? '#d98050' : '#8a4a30'} />
          <Rect x={COOLER.x - 16} y={COOLER.y + 40} width="32" height="64" rx="4" fill={day ? '#f0f2f6' : '#8a93a8'} />
          <Rect x={COOLER.x - 13} y={COOLER.y} width="26" height="42" rx="10" fill="#7cc7ff" opacity={0.65} />
          <Rect x={COOLER.x - 6} y={COOLER.y + 56} width="12" height="5" rx="2" fill="#5ec8ff" />
          {/* near row: desks with monitors, chairs */}
          <Rect x="-10" y="470" width="410" height="16" fill={c.deskTop} />
          {[0, 1, 2].map((i) => {
            const x = 20 + i * 130;
            return (
              <G key={`nd${i}`}>
                <Rect x={x} y="418" width="78" height="52" rx="3" fill={c.monitor} />
                <Rect x={x + 5} y="423" width="68" height="40" fill={day || i === 2 ? c.monitor : c.screen} />
                <Rect x={x + 34} y="470" width="10" height="6" fill={c.monitor} />
              </G>
            );
          })}
          <Rect x="-10" y="486" width="410" height="34" fill={c.desk} />
          {/* office chairs, seen from behind: mesh back on a frame, seat, armrests, gas lift, five-star base on casters */}
          {[60, 196, 330].map((x, i) => (
            <G key={`ch${i}`} transform={`rotate(${[-6, 4, -3][i]} ${x} 560)`}>
              <Rect x={x - 3} y="548" width="6" height="22" fill={day ? '#8a92a6' : '#2a3044'} />
              {/* base: five legs (three show) with casters */}
              <Path d={`M${x} 570 L${x - 24} 578 M${x} 570 L${x + 24} 578 M${x} 570 L${x} 581`} stroke={c.chair} strokeWidth="4" strokeLinecap="round" />
              {[[x - 25, 580], [x + 25, 580], [x, 583]].map(([cx, cy], j) => <Circle key={j} cx={cx} cy={cy} r="3" fill={day ? '#1a1e2a' : '#0a0c14'} />)}
              {/* seat (the front edge peeks out on both sides of the back) */}
              <Ellipse cx={x} cy="546" rx="30" ry="7" fill={c.chair} />
              {/* armrests */}
              <Path d={`M${x - 27} 548 L${x - 27} 530 L${x - 18} 530`} stroke={c.chair} strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
              <Path d={`M${x + 27} 548 L${x + 27} 530 L${x + 18} 530`} stroke={c.chair} strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
              {/* backrest: frame + mesh + lumbar band */}
              <Path d={`M${x - 22} 540 Q${x - 26} 512 ${x - 18} 496 Q${x} 488 ${x + 18} 496 Q${x + 26} 512 ${x + 22} 540 Z`} fill={c.chair} />
              <Path d={`M${x - 17} 534 Q${x - 20} 512 ${x - 13} 500 Q${x} 494 ${x + 13} 500 Q${x + 20} 512 ${x + 17} 534 Z`} fill={day ? '#4a5470' : '#1c2234'} />
              {[0, 1, 2, 3].map((j) => <Path key={j} d={`M${x - 16 + j} ${504 + j * 8} L${x + 16 - j} ${504 + j * 8}`} stroke={c.chair} strokeWidth="1" opacity={0.6} />)}
              <Rect x={x - 17} y="524" width="34" height="5" rx="2.5" fill={c.chair} />
              <Path d={`M${x - 10} 500 Q${x} 496 ${x + 10} 500`} stroke="#ffffff" strokeWidth="1.5" opacity={day ? 0.35 : 0.22} fill="none" strokeLinecap="round" />
              {/* the screens' glow catching the top of the frame */}
              {!day && <Path d={`M${x - 18} 497 Q${x} 489 ${x + 18} 497`} stroke="#5e8bff" strokeWidth="2" opacity={0.45} fill="none" strokeLinecap="round" />}
            </G>
          ))}
          {/* your desk */}
          <Path d="M-20 600 L410 600 L410 844 L-20 844 Z" fill="url(#oMyDesk)" />
          <Rect x="-20" y="598" width="430" height="6" fill="#ffffff" opacity={0.12} />
          {/* your monitor */}
          <Rect x={SCREEN.x - 10} y={SCREEN.y - 10} width={SCREEN.w + 20} height={SCREEN.h + 22} rx="6" fill={c.monitor} />
          <Rect x={SCREEN.x} y={SCREEN.y} width={SCREEN.w} height={SCREEN.h} fill="#05070e" />
          <Rect x={SCREEN.x + SCREEN.w / 2 - 12} y={SCREEN.y + SCREEN.h + 12} width="24" height="26" fill={c.monitor} />
          <Ellipse cx={SCREEN.x + SCREEN.w / 2} cy={SCREEN.y + SCREEN.h + 40} rx="44" ry="8" fill={c.monitor} />
          {/* sticky notes */}
          <Rect x={SCREEN.x + SCREEN.w + 2} y={SCREEN.y + 8} width="22" height="22" fill="#ffd23f" transform={`rotate(6 ${SCREEN.x + SCREEN.w + 13} ${SCREEN.y + 19})`} />
          <Rect x={SCREEN.x + SCREEN.w + 4} y={SCREEN.y + 36} width="22" height="22" fill="#ff7eb6" transform={`rotate(-5 ${SCREEN.x + SCREEN.w + 15} ${SCREEN.y + 47})`} />
          <Path d={`M${SCREEN.x + SCREEN.w + 6} ${SCREEN.y + 18} l12 0 M${SCREEN.x + SCREEN.w + 6} ${SCREEN.y + 23} l9 0`} stroke="#8a6a10" strokeWidth="1.4" />
          {/* keyboard + mouse */}
          <Path d="M54 652 L232 652 L246 700 L40 700 Z" fill={day ? '#e6e9ef' : '#2a3044'} />
          {Array.from({ length: 4 }, (_, r) => Array.from({ length: 12 }, (_, q) => <Rect key={`k${r}-${q}`} x={52 + q * 15 - r * 3.5 + 6} y={657 + r * 10.5} width="11" height="7" rx="1.5" fill={day ? '#ffffff' : '#3c4460'} />))}
          <Ellipse cx="270" cy="680" rx="14" ry="20" fill={day ? '#e6e9ef' : '#2a3044'} />
          {/* mug */}
          <Rect x={MUG.x - 16} y={MUG.y} width="32" height="34" rx="5" fill="#ff7eb6" />
          <Path d={`M${MUG.x + 16} ${MUG.y + 8} q12 0 12 9 q0 9 -12 9`} stroke="#ff7eb6" strokeWidth="4" fill="none" />
          {/* night: the screens' blue light on your desk */}
          {!day && <Ellipse cx="140" cy="640" rx="160" ry="50" fill="url(#oGlow)" />}
          {!day && <Ellipse cx={OFFICE_PHONE_REST.x} cy={OFFICE_PHONE_REST.y + 10} rx="40" ry="12" fill="#9fb4ff" opacity={0.14} />}
          {/* your left hand on the desk */}
          <Ellipse cx="96" cy="770" rx="34" ry="22" fill="#e1a27c" />
          <Ellipse cx="116" cy="752" rx="9" ry="15" fill="#e1a27c" />
          <Rect x="-10" y="770" width="80" height="80" rx="24" fill="#3c4a8f" />
        </>,
        <>
          <LinearGradient id="oSky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={c.sky[0]} />
            <Stop offset="1" stopColor={c.sky[1]} />
          </LinearGradient>
          <LinearGradient id="oFloor" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={c.floor[0]} />
            <Stop offset="1" stopColor={c.floor[1]} />
          </LinearGradient>
          <LinearGradient id="oMyDesk" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={c.myDesk[0]} />
            <Stop offset="1" stopColor={c.myDesk[1]} />
          </LinearGradient>
          <RadialGradient id="oGlow" cx="0.5" cy="0.5" r="0.5">
            <Stop offset="0" stopColor="#5e8bff" stopOpacity="0.25" />
            <Stop offset="1" stopColor="#5e8bff" stopOpacity="0" />
          </RadialGradient>
        </>,
      )}

      {/* city windows switching on and off */}
      {TWINKLE.map(([x, y], i) => (
        <Piece key={i} W={W} H={H} box={{ x, y, w: 6, h: 7 }} opacity={twinkle.interpolate({ inputRange: [0, (i + 0.5) / 7, (i + 1) / 7, 1], outputRange: [day ? 0 : 0.9, day ? 0 : 0.9, 0, 0], extrapolate: 'clamp' })}>
          <Rect x={x} y={y} width="6" height="7" fill={c.lit} />
        </Piece>
      ))}
      {/* rain on the windows, lightning */}
      {wet && (
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: win.y, width: W, height: WINDOWS.h * k, overflow: 'hidden' }}>
          <Animated.View style={{ position: 'absolute', left: 0, top: -WINDOWS.h * k, width: W, height: WINDOWS.h * k * 2, transform: [{ translateY: rain.interpolate({ inputRange: [0, 1], outputRange: [0, WINDOWS.h * k] }) }] }}>
            <Svg width={W} height={WINDOWS.h * k * 2} viewBox={`0 0 ${SCENE_W} ${WINDOWS.h * 2}`} preserveAspectRatio="none">
              {[0, WINDOWS.h].map((off) => Array.from({ length: 16 }, (_, i) => <Path key={`${off}-${i}`} d={`M${12 + i * 24} ${off + ((i * 67) % (WINDOWS.h - 30))} l-3 20`} stroke="#c9d6ff" strokeWidth={1.4} opacity={0.5} strokeLinecap="round" />))}
            </Svg>
          </Animated.View>
        </View>
      )}
      {weather === 'stormy' && (
        <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, top: win.y, width: W, height: WINDOWS.h * k, backgroundColor: '#f2f5ff', opacity: flash.interpolate({ inputRange: [0, 1], outputRange: [0, 0.6] }) }} />
      )}

      {/* the flickering ceiling panel (night) */}
      {!day && (
        <Piece W={W} H={H} box={{ x: 240, y: 14, w: 120, h: 20 }} opacity={flick}>
          <Path d="M240 14 L360 14 L354 34 L250 34 Z" fill={c.panelOn} />
        </Piece>
      )}
      {!day && (
        <Piece W={W} H={H} box={{ x: 170, y: 0, w: 260, h: 260 }} opacity={flick.interpolate({ inputRange: [0, 1], outputRange: [0, 1] })}>
          <Defs>
            <RadialGradient id="oPanel" cx="0.5" cy="0.1" r="0.6">
              <Stop offset="0" stopColor="#cfe0ff" stopOpacity="0.28" />
              <Stop offset="1" stopColor="#cfe0ff" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect x="170" y="0" width="260" height="260" fill="url(#oPanel)" />
        </Piece>
      )}
      {/* a far monitor cycling colours (someone's slideshow) */}
      <Piece W={W} H={H} box={{ x: 123, y: 359, w: 38, h: 22 }} opacity={hue.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.3, 1, 0.3] })}>
        <Rect x="123" y="359" width="38" height="22" fill="#7c5cff" />
      </Piece>
      <Piece W={W} H={H} box={{ x: 123, y: 359, w: 38, h: 22 }} opacity={hue.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.8, 0, 0.8] })}>
        <Rect x="123" y="359" width="38" height="22" fill="#3ddc84" />
      </Piece>
      {/* bubbles in the water cooler */}
      <Piece W={W} H={H} box={{ x: COOLER.x - 13, y: COOLER.y, w: 26, h: 42 }} shift={{ y: bubble.interpolate({ inputRange: [0, 1], outputRange: [0, -30] }) }} opacity={bubble.interpolate({ inputRange: [0, 0.1, 0.8, 1], outputRange: [0, 0.9, 0.9, 0] })}>
        <Circle cx={COOLER.x - 3} cy={COOLER.y + 36} r="3" fill="#ffffff" opacity={0.8} />
        <Circle cx={COOLER.x + 4} cy={COOLER.y + 30} r="2" fill="#ffffff" opacity={0.8} />
      </Piece>

      {/* looking busy: a spreadsheet on your screen (for a few seconds after the boss event) */}
      {busy && (
        <View pointerEvents="none" style={{ position: 'absolute', left: scr.x, top: scr.y, width: sw, height: sh, overflow: 'hidden' }} testID="office-spreadsheet">
          <Spreadsheet width={sw} height={sh} />
        </View>
      )}
      {/* your screensaver: a logo bouncing around */}
      {!busy && <View pointerEvents="none" style={{ position: 'absolute', left: scr.x, top: scr.y, width: sw, height: sh, overflow: 'hidden' }}>
        <Animated.View
          style={{
            position: 'absolute',
            width: logoW,
            height: logoH,
            alignItems: 'center',
            justifyContent: 'center',
            transform: [{ translateX: bx.interpolate({ inputRange: [0, 1], outputRange: [0, sw - logoW] }) }, { translateY: by.interpolate({ inputRange: [0, 1], outputRange: [0, sh - logoH] }) }],
          }}
          testID="office-screensaver"
        >
          {/* the game's logo (GameLogo: it follows when the logo changes) */}
          <GameLogo size={10 * k} />
        </Animated.View>
      </View>}

      {/* steam from the mug */}
      <Piece W={W} H={H} box={{ x: MUG.x - 16, y: MUG.y - 52, w: 32, h: 52 }} shift={{ y: steam.interpolate({ inputRange: [0, 1], outputRange: [8, -10] }) }} opacity={steam.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 0.6, 0] })}>
        <Path d={`M${MUG.x - 4} ${MUG.y - 4} q-6 -10 0 -20 q6 -10 0 -22`} stroke="#ffffff" strokeWidth="3" fill="none" strokeLinecap="round" />
        <Path d={`M${MUG.x + 5} ${MUG.y - 6} q-5 -9 0 -18 q5 -9 0 -18`} stroke="#ffffff" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      </Piece>
    </View>
  );
}

/** Spreadsheet columns: [x, width] in the screen's 200 × 132 space (row numbers, A label, B–D numbers, E–F chart) */
const COLS: [number, number][] = [[0, 10], [10, 44], [54, 30], [84, 30], [114, 30], [144, 56]];
const ROWS = ['', 'Region', 'North', 'South', 'East', 'West', 'Online', 'Retail', 'Partners', '', 'TOTAL', '', ''];
const NUMS = [
  ['Q1', 'Q2', 'Q3'],
  ['48,210', '51,904', '55,120'],
  ['39,880', '41,002', '44,760'],
  ['22,315', '24,870', '23,995'],
  ['31,640', '30,118', '35,402'],
  ['67,904', '72,551', '81,233'],
  ['18,220', '17,960', '19,045'],
  ['9,876', '11,240', '12,908'],
];
const BARS = [0.52, 0.44, 0.27, 0.38, 0.9, 0.21, 0.14];

/** A very serious spreadsheet (the screen's 200 × 132 design space, stretched to the monitor) */
function Spreadsheet({ width, height }: { width: number; height: number }) {
  const rowY = (r: number) => 30 + r * 7;
  return (
    <Svg width={width} height={height} viewBox="0 0 200 132" preserveAspectRatio="none">
      <G fontFamily={Platform.OS === 'web' ? 'Arial, Helvetica, sans-serif' : undefined}>
      <Rect x="0" y="0" width="200" height="132" fill="#ffffff" />
      {/* title bar, ribbon, formula bar */}
      <Rect x="0" y="0" width="200" height="11" fill="#1d7a46" />
      <Rect x="4" y="3" width="5" height="5" rx="1" fill="#ffffff" />
      <SvgText x="12" y="7.8" fontSize="5.4" fontWeight="bold" fill="#ffffff">
        Q3_Forecast_FINAL_v7(2).xlsx
      </SvgText>
      <SvgText x="196" y="7.8" fontSize="5.4" fill="#ffffff" textAnchor="end">
        –  □  ×
      </SvgText>
      <Rect x="0" y="11" width="200" height="10" fill="#f3f3f3" />
      {['File', 'Home', 'Insert', 'Formulas', 'Data', 'Review'].map((t, i) => (
        <SvgText key={t} x={5 + [0, 14, 31, 49, 73, 89][i]} y="18" fontSize="4.6" fill={i === 1 ? '#1d7a46' : '#444444'} fontWeight={i === 1 ? 'bold' : 'normal'}>
          {t}
        </SvgText>
      ))}
      <Rect x="19" y="19.6" width="13" height="1" fill="#1d7a46" />
      <Rect x="0" y="21" width="200" height="9" fill="#ffffff" stroke="#d0d7de" strokeWidth="0.5" />
      <SvgText x="4" y="27.4" fontSize="4.6" fill="#666666">
        D11
      </SvgText>
      <SvgText x="20" y="27.4" fontSize="4.6" fill="#333333" fontStyle="italic">
        fx
      </SvgText>
      <SvgText x="28" y="27.4" fontSize="4.6" fill="#222222">
        =SUM(D3:D9)
      </SvgText>
      {/* the grid: header row and row numbers */}
      <Rect x="0" y="30" width="200" height="7" fill="#eef0f2" />
      <Rect x="0" y="30" width="10" height="94" fill="#eef0f2" />
      {COLS.slice(1).map(([x, w], i) => (
        <SvgText key={i} x={x + w / 2} y="35.3" fontSize="4.4" fill="#555555" textAnchor="middle">
          {'ABCDE'[i]}
        </SvgText>
      ))}
      {ROWS.slice(1).map((_, r) => (
        <SvgText key={r} x="5" y={rowY(r + 1) + 5.2} fontSize="4.2" fill="#777777" textAnchor="middle">
          {r + 1}
        </SvgText>
      ))}
      {COLS.map(([x], i) => <Rect key={`v${i}`} x={x} y="30" width="0.5" height="94" fill="#d0d7de" />)}
      {Array.from({ length: 14 }, (_, r) => <Rect key={`h${r}`} x="0" y={rowY(r)} width="200" height="0.5" fill="#d0d7de" />)}
      {/* the numbers */}
      {ROWS.map((t, r) =>
        t ? (
          <SvgText key={`l${r}`} x="12" y={rowY(r) + 5.2} fontSize="4.6" fill="#222222" fontWeight={r === 1 || r === 10 ? 'bold' : 'normal'}>
            {t}
          </SvgText>
        ) : null,
      )}
      <Rect x="10" y={rowY(1)} width="134" height="7" fill="#1d7a46" opacity={0.12} />
      {NUMS.map((row, r) =>
        row.map((n, q) => (
          <SvgText key={`n${r}-${q}`} x={COLS[q + 2][0] + COLS[q + 2][1] - 2} y={rowY(r + 1) + 5.2} fontSize="4.6" fill="#222222" fontWeight={r === 0 ? 'bold' : 'normal'} textAnchor="end">
            {n}
          </SvgText>
        )),
      )}
      {['238,045', '249,645', '272,463'].map((n, q) => (
        <SvgText key={`t${q}`} x={COLS[q + 2][0] + COLS[q + 2][1] - 2} y={rowY(10) + 5.2} fontSize="4.6" fill="#1d7a46" fontWeight="bold" textAnchor="end">
          {n}
        </SvgText>
      ))}
      <Rect x="54" y={rowY(10) - 0.3} width="90" height="0.8" fill="#222222" />
      {/* the selected cell (D11) */}
      <Rect x="114" y={rowY(10)} width="30" height="7" fill="none" stroke="#1d7a46" strokeWidth="1.2" />
      <Rect x="142.4" y={rowY(10) + 5.6} width="2.4" height="2.4" fill="#1d7a46" />
      {/* a chart, because charts look like work */}
      <Rect x="148" y="40" width="48" height="62" fill="#ffffff" stroke="#c8ccd2" strokeWidth="0.6" />
      <SvgText x="172" y="46" fontSize="4.2" fill="#333333" textAnchor="middle" fontWeight="bold">
        Q3 by region
      </SvgText>
      {BARS.map((v, i) => (
        <Rect key={`b${i}`} x={152 + i * 6} y={96 - v * 44} width="4" height={v * 44} fill={i === 4 ? '#1d7a46' : '#4a90d9'} />
      ))}
      <Rect x="150" y="96" width="44" height="0.6" fill="#888888" />
      {/* sheet tabs + status bar */}
      <Rect x="0" y="124" width="200" height="8" fill="#f3f3f3" />
      <Rect x="12" y="124" width="22" height="5" fill="#ffffff" />
      <SvgText x="14" y="128" fontSize="3.8" fill="#1d7a46" fontWeight="bold">
        Sheet1
      </SvgText>
      <SvgText x="38" y="128" fontSize="3.8" fill="#666666">
        Sheet2   Final   Final(old)
      </SvgText>
      <SvgText x="196" y="128" fontSize="3.8" fill="#666666" textAnchor="end">
        Ready   Sum: 272,463
      </SvgText>
      </G>
    </Svg>
  );
}
