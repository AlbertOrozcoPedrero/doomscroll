/**
 * A burn: a snapshot of how something looked (an SkImage, Skia's makeImageFromView) burns away over it, revealing
 * what's underneath now. Drawn with Skia (a runtime shader): a ragged edge eats it from the bottom up, charred
 * dark just inside the edge and glowing ember-orange right on it.
 *
 * The object packs use it on a post being changed: its old look burns and its new look shows below
 * (ObjectPackScreen). `delay` starts it later (posts burn one after another); `onDone` when it's all gone.
 * No animation in tests (Skia draws nothing there).
 */
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Canvas, Fill, ImageShader, Shader, Skia, SkImage } from '@shopify/react-native-skia';

const SKSL = `
uniform shader image;
uniform float2 size;
uniform float p; // 0: all there; 1: all burnt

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

half4 main(float2 xy) {
  float2 uv = xy / size;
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
}`;

let effect: ReturnType<typeof Skia.RuntimeEffect.Make> | undefined;
const burnEffect = () => (effect ??= Skia.RuntimeEffect.Make(SKSL));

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

export function BurnReveal({ image, width, height, delay = 0, duration = 750, onDone = () => {} }: { image: SkImage; width: number; height: number; delay?: number; duration?: number; onDone?: () => void }) {
  const p = useProgress(delay, duration, onDone);
  const source = useMemo(() => burnEffect(), []);
  if (!source) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" testID="burn">
      <Canvas style={{ width, height }}>
        <Fill>
          <Shader source={source} uniforms={{ size: [width, height], p }}>
            <ImageShader image={image} fit="fill" rect={{ x: 0, y: 0, width, height }} />
          </Shader>
        </Fill>
      </Canvas>
    </View>
  );
}
