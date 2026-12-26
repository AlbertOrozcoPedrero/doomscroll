/**
 * A post's new look, revealed: a snapshot of how it looked (an SkImage, Skia's makeImageFromView) goes away over it,
 * showing what's underneath now. Drawn with Skia (a runtime shader), in one of these ways (`mode`):
 *
 *   burn    a ragged edge eats it from the bottom up, charred dark just inside the edge and glowing ember-orange on
 *           it. For what changes the post itself: a new category (the new one shows below), a delete (nothing).
 *   wipe    a soft, bright line sweeps diagonally from the top left to the bottom right: a filter going on.
 *   frame   only the border is uncovered, drawn from the top left round both sides to the bottom right (and the
 *           rarity's tag, `badge`, as the line reaches it); then the rest fades over: a rarity.
 *
 * The object packs (ObjectPackScreen) and the night (NightScreen) use it. `delay` starts it later (posts go one
 * after another); `onDone` when it's all gone. No animation in tests (Skia draws nothing there).
 */
import { ReactNode, RefObject, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Platform, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { Canvas, Fill, ImageShader, makeImageFromView, Shader, Skia, SkImage } from '@shopify/react-native-skia';
import type { ObjectGives } from '../game/objects';

export type RevealMode = 'burn' | 'wipe' | 'frame';
const MODE: Record<RevealMode, number> = { burn: 0, wipe: 1, frame: 2 };

const SKSL = `
uniform shader image;
uniform float2 size;
uniform float p; // 0: all there; 1: all gone
uniform float mode; // 0 burn, 1 wipe, 2 frame
uniform float4 badge; // frame: the tag's box (x, y, w, h; w 0: none)

float hash(float2 q) { return fract(sin(dot(q, float2(127.1, 311.7))) * 43758.5453); }
float noise(float2 q) {
  float2 i = floor(q);
  float2 f = fract(q);
  float2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + float2(1.0, 0.0)), u.x), mix(hash(i + float2(0.0, 1.0)), hash(i + float2(1.0, 1.0)), u.x), u.y);
}
float fbm(float2 q) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise(q); q *= 2.0; a *= 0.5; }
  return v;
}

half4 burn(float2 xy, float2 uv) {
  // ragged, and from the bottom up
  float n = fbm(uv * float2(5.0, 5.0 * size.y / size.x)) * 0.6 + (uv.y) * -0.4 + 0.4;
  float d = n - (p * 1.3 - 0.15);
  if (d < 0.0) return half4(0.0);
  half4 c = image.eval(xy);
  // charred just inside the edge, glowing right on it
  float charK = 1.0 - smoothstep(0.0, 0.09, d);
  c.rgb = mix(c.rgb, half3(0.10, 0.04, 0.02), charK * 0.85 * c.a);
  float glow = 1.0 - smoothstep(0.0, 0.025, d);
  c.rgb += half3(1.0, 0.55, 0.12) * glow * 1.5 * c.a;
  return c;
}

half4 wipe(float2 xy) {
  // how far along the diagonal (0 top left, 1 bottom right); the line runs a little past both ends
  float t = (xy.x + xy.y) / (size.x + size.y);
  float edge = p * 1.2 - 0.1;
  float d = t - edge;
  if (d < 0.0) return half4(0.0);
  half4 c = image.eval(xy);
  // a soft bright line where it's going on
  float line = 1.0 - smoothstep(0.0, 0.05, d);
  c.rgb = mix(c.rgb, half3(1.0), line * 0.75 * c.a);
  return c * (0.35 + 0.65 * smoothstep(0.0, 0.04, d));
}

half4 frame(float2 xy) {
  // the border (and the tag): drawn from the top left, round both sides, to the bottom right
  float t = (xy.x + xy.y) / (size.x + size.y);
  float edge = min(xy.x, min(xy.y, min(size.x - xy.x, size.y - xy.y)));
  bool onTag = badge.z > 0.0 && xy.x >= badge.x && xy.x <= badge.x + badge.z && xy.y >= badge.y && xy.y <= badge.y + badge.w;
  float drawn = p / 0.8; // the line reaches the bottom right at 80%, then the rest fades over
  half4 c = image.eval(xy);
  if ((edge < 10.0 || onTag) && t < drawn) return half4(0.0);
  // a bright tip where the line is drawing
  float tip = (edge < 10.0 || onTag) ? 1.0 - smoothstep(0.0, 0.03, t - drawn) : 0.0;
  c.rgb = mix(c.rgb, half3(1.0), tip * 0.8 * c.a);
  float fade = 1.0 - smoothstep(0.8, 1.0, p);
  return c * fade;
}

half4 main(float2 xy) {
  if (mode < 0.5) return burn(xy, xy / size);
  if (mode < 1.5) return wipe(xy);
  return frame(xy);
}`;

let effect: ReturnType<typeof Skia.RuntimeEffect.Make> | undefined;
/** How a view looks now, for its new look to be revealed under (null when it can't be had, as on the web: the change shows at once) */
export const snapshot = (view: RefObject<unknown>): Promise<SkImage | null> => (Platform.OS === 'web' ? Promise.resolve(null) : makeImageFromView(view as never).catch(() => null));

export const revealEffect = () => (effect ??= Skia.RuntimeEffect.Make(SKSL));

/** 0 → 1 over `duration` ms, after `delay` ms (~60 fps) */
function useProgress(delay: number, duration: number, onDone: () => void) {
  const [p, setP] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = Date.now() + delay;
    let finished = false;
    const tick = () => {
      const k = Math.max(0, Math.min(1, (Date.now() - start) / duration));
      setP(k);
      if (k >= 1) {
        if (!finished) {
          finished = true;
          onDone();
        }
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // (runs once: the burn starts when it mounts)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return p;
}

export function RevealLayer({ image, width, height, mode = 'burn', badge, delay = 0, duration = 750, onDone = () => {} }: {
  image: SkImage;
  width: number;
  height: number;
  mode?: RevealMode;
  /** frame: where the rarity's tag is on it (uncovered as the line passes) */
  badge?: { x: number; y: number; w: number; h: number };
  delay?: number;
  duration?: number;
  onDone?: () => void;
}) {
  const p = useProgress(delay, duration, onDone);
  const source = useMemo(() => revealEffect(), []);
  if (!source) return null;
  const b = badge ? [badge.x, badge.y, badge.w, badge.h] : [0, 0, 0, 0];
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" testID={`reveal-${mode}`}>
      <Canvas style={{ width, height }}>
        <Fill>
          <Shader source={source} uniforms={{ size: [width, height], p, mode: MODE[mode], badge: b }}>
            <ImageShader image={image} fit="fill" rect={{ x: 0, y: 0, width, height }} />
          </Shader>
        </Fill>
      </Canvas>
    </View>
  );
}

/** how each object's change is shown on a post: a category or a delete burns, a filter wipes on, a rarity draws its
 *  frame; a hashtag (null) has no reveal: its sticker pops onto the post */
export function revealFor(kind: ObjectGives['kind']): RevealMode | null {
  // (these don't change how the post looks)
  if (kind === 'bonus' || kind === 'copy' || kind === 'level' || kind === 'run' || kind === 'pack') return null;
  return kind === 'filter' || kind === 'layer' ? 'wipe' : kind === 'rarity' ? 'frame' : kind === 'seal' ? null : 'burn';
}

/** A hashtag going on: it pops in (grows past its size and settles) after `delay` ms; no `delay`: just there */
export function PopIn({ delay, style, children }: { delay?: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const k = useRef(new Animated.Value(delay === undefined ? 1 : 0)).current;
  useEffect(() => {
    if (delay === undefined) return;
    k.setValue(0);
    Animated.sequence([Animated.delay(delay), Animated.spring(k, { toValue: 1, speed: 14, bounciness: 14, useNativeDriver: true })]).start();
  }, [delay, k]);
  const scale = k.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] });
  const opacity = k.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1], extrapolate: 'clamp' });
  return <Animated.View style={[style, { opacity, transform: [{ scale }] }]}>{children}</Animated.View>;
}
