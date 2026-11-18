import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

/** Design space of the illustration; rendered with "slice" so it always fills the screen. */
export const SCENE_W = 390;
export const SCENE_H = 844;
/** Where the phone rests on the nightstand, in scene coordinates. */
export const PHONE_REST = { x: 322, y: 590 };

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
 * Window with moon on the left, poster on the wall, nightstand on the right.
 */
export function BedroomScene({ width, height }: { width: number; height: number }) {
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${SCENE_W} ${SCENE_H}`} preserveAspectRatio="xMidYMid slice">
      <Defs>
        <LinearGradient id="wall" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#1d2148" />
          <Stop offset="1" stopColor="#12142e" />
        </LinearGradient>
        <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#24387a" />
          <Stop offset="1" stopColor="#0e1638" />
        </LinearGradient>
        <LinearGradient id="blanket" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#5a64b8" />
          <Stop offset="1" stopColor="#2a3170" />
        </LinearGradient>
        <LinearGradient id="wood" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#4a3326" />
          <Stop offset="1" stopColor="#2b1d15" />
        </LinearGradient>
        <RadialGradient id="moonGlow" cx="0.5" cy="0.5" r="0.5">
          <Stop offset="0" stopColor="#fff7c2" stopOpacity="0.55" />
          <Stop offset="1" stopColor="#fff7c2" stopOpacity="0" />
        </RadialGradient>
        <LinearGradient id="beam" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#bcd0ff" stopOpacity="0.16" />
          <Stop offset="1" stopColor="#bcd0ff" stopOpacity="0" />
        </LinearGradient>
      </Defs>

      {/* Wall + floor */}
      <Rect x="0" y="0" width={SCENE_W} height={SCENE_H} fill="url(#wall)" />
      <Rect x="0" y="470" width={SCENE_W} height="80" fill="#0c0e22" />

      {/* Window */}
      <Rect x="34" y="84" width="146" height="186" rx="6" fill="#2a2f5e" />
      <Rect x="42" y="92" width="130" height="170" fill="url(#sky)" />
      {STARS.map(([x, y, r], i) => (
        <Circle key={i} cx={x} cy={y} r={r} fill="#ffffff" opacity={0.8} />
      ))}
      <Circle cx="132" cy="138" r="46" fill="url(#moonGlow)" />
      <Circle cx="132" cy="138" r="20" fill="#f6f1c8" />
      <Circle cx="125" cy="133" r="4" fill="#e3dcae" />
      <Circle cx="139" cy="146" r="3" fill="#e3dcae" />
      <Rect x="105" y="92" width="4" height="170" fill="#2a2f5e" />
      <Rect x="42" y="175" width="130" height="4" fill="#2a2f5e" />
      {/* Curtains */}
      <Path d="M26 76 Q46 170 30 290 L16 290 L16 76 Z" fill="#6b3a6e" />
      <Path d="M188 76 Q168 170 184 290 L198 290 L198 76 Z" fill="#6b3a6e" />
      <Rect x="12" y="70" width="190" height="8" rx="4" fill="#3a2a40" />

      {/* Poster + shelf */}
      <Rect x="250" y="110" width="96" height="128" rx="4" fill="#3d2f66" />
      <Circle cx="298" cy="160" r="26" fill="#ff3d7f" opacity={0.85} />
      <Path d="M262 226 L298 180 L334 226 Z" fill="#7c5cff" opacity={0.9} />
      <Rect x="236" y="300" width="130" height="8" rx="3" fill="#3b2a20" />
      <Rect x="250" y="270" width="16" height="30" rx="3" fill="#ffd23f" opacity={0.7} />
      <Rect x="270" y="278" width="12" height="22" rx="3" fill="#5ec8ff" opacity={0.7} />
      <Path d="M320 300 Q316 270 330 262 Q344 270 338 300 Z" fill="#3ddc84" opacity={0.7} />

      {/* Moonlight beam onto the bed */}
      <Path d="M42 262 L172 262 L300 700 L60 760 Z" fill="url(#beam)" />

      {/* Footboard */}
      <Rect x="18" y="430" width="354" height="54" rx="10" fill="url(#wood)" />
      <Rect x="18" y="430" width="354" height="6" rx="3" fill="#5d4232" />

      {/* Blanket rising toward the viewer, with feet bumps at the far end */}
      <Path
        d="M-30 844 L-30 650 Q40 560 110 512 Q195 474 280 512 Q350 560 420 650 L420 844 Z"
        fill="url(#blanket)"
      />
      <Ellipse cx="166" cy="492" rx="30" ry="24" fill="#5f69bd" />
      <Ellipse cx="226" cy="492" rx="30" ry="24" fill="#5f69bd" />
      <Ellipse cx="160" cy="484" rx="16" ry="8" fill="#7480d6" opacity={0.6} />
      <Ellipse cx="220" cy="484" rx="16" ry="8" fill="#7480d6" opacity={0.6} />
      {/* Folds */}
      <Path d="M70 640 Q150 600 196 560" stroke="#7480d6" strokeWidth="4" fill="none" opacity={0.35} strokeLinecap="round" />
      <Path d="M300 660 Q240 610 214 566" stroke="#7480d6" strokeWidth="4" fill="none" opacity={0.35} strokeLinecap="round" />
      <Path d="M120 730 Q200 690 270 720" stroke="#1f2558" strokeWidth="5" fill="none" opacity={0.5} strokeLinecap="round" />
      {/* Sheet edge near the chest */}
      <Path d="M-30 800 Q195 760 420 800 L420 844 L-30 844 Z" fill="#c9cfe8" opacity={0.9} />

      {/* Nightstand on the right with the phone resting on it */}
      <G>
        <Path d="M268 572 L420 560 L420 610 L268 616 Z" fill="#5d4232" />
        <Path d="M268 616 L420 610 L420 760 L272 760 Z" fill="url(#wood)" />
        <Rect x="290" y="660" width="80" height="6" rx="3" fill="#6e4f3c" />
        {/* Lamp (off) */}
        <Rect x="372" y="500" width="10" height="62" fill="#3a2a40" />
        <Path d="M350 460 L404 460 L392 502 L362 502 Z" fill="#8c6a9e" />
      </G>

      {/* Your left hand resting on the blanket */}
      <Ellipse cx="78" cy="790" rx="34" ry="22" fill="#e1a27c" />
      <Ellipse cx="60" cy="772" rx="10" ry="16" fill="#e1a27c" />
      <Rect x="-10" y="790" width="80" height="60" rx="20" fill="#3c4a8f" />
    </Svg>
  );
}
