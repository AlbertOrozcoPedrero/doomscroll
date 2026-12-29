/**
 * Viral posts: a holographic foil drawn with Skia (a runtime shader), like a holo trading card.
 * Trending posts: just the foil's colour sheen, fainter: no diagonal lines, no glare, no glitter.
 *
 * With a picture, the shader draws the picture itself and lays the foil into it: rainbow colours that shift
 * with the picture's brightness and the angle across the card (so it reads as foil, not a tint), fine
 * diagonal foil lines, and a bright glare band that sweeps across every few seconds. Without a picture, only
 * the foil, see-through, over what's under it.
 *
 * It sits right over the post's picture (under its filter and caption). While Skia or the picture is still
 * loading, nothing draws and the plain picture under it shows. No animation in tests.
 * On the web, Skia needs CanvasKit loaded first (index.ts → src/skiaWeb.web.ts).
 */
import { RefObject, useEffect, useMemo, useState } from 'react';
import { ImageSourcePropType, StyleSheet, View } from 'react-native';
import { AlphaType, Canvas, ColorShader, ColorType, Fill, ImageShader, Shader, Skia, SkImage } from '@shopify/react-native-skia';
import type { ViewRef } from './Popover';
import { snapshot } from './RevealLayer';

const ANIMATE = process.env.NODE_ENV !== 'test';

const SKSL = `
uniform shader image;
uniform float2 size;
uniform float t;
uniform float hasImg;
uniform float light; // 1: Trending's foil, only the sheen and fainter; 0: Viral's, with its lines, glare and glitter

half3 hue2rgb(float h) {
  float r = abs(h * 6.0 - 3.0) - 1.0;
  float g = 2.0 - abs(h * 6.0 - 2.0);
  float b = 2.0 - abs(h * 6.0 - 4.0);
  return half3(clamp(r, 0.0, 1.0), clamp(g, 0.0, 1.0), clamp(b, 0.0, 1.0));
}

half4 main(float2 xy) {
  float2 uv = xy / size;
  half4 base = hasImg > 0.5 ? image.eval(xy) : half4(0.0);
  float lum = dot(base.rgb, half3(0.299, 0.587, 0.114));
  // the angle across the card, slowly drifting: the rainbow moves like tilting a holo card
  float d = uv.x * 0.8 + uv.y * 1.3;
  float hue = fract(d * 1.1 - t * 0.08 + lum * 0.9 + 0.12 * sin(uv.y * 7.0 + uv.x * 3.0 + t * 0.7));
  half3 holo = mix(hue2rgb(hue), half3(1.0), 0.12);
  // fine diagonal foil lines
  float lines = 0.5 + 0.5 * sin((xy.x - xy.y) * 0.7);
  // glitter: a few tiny points that flash on and off
  float2 cell = floor(xy / 14.0);
  float rnd = fract(sin(dot(cell, float2(12.9898, 78.233))) * 43758.5453);
  float2 at = (cell + 0.2 + 0.6 * fract(float2(rnd * 7.13, rnd * 3.71))) * 14.0;
  float dot1 = 1.0 - smoothstep(0.3, 1.4, length(xy - at));
  float glit = (1.0 - light) * step(0.8, rnd) * dot1 * max(0.0, sin(t * 2.2 + rnd * 60.0));
  // the glare: a bright diagonal band sweeping across every few seconds
  float g = d - (mod(t * 0.45, 3.6) - 0.6);
  float glare = exp(-g * g * 14.0);
  // Trending: no lines and no glare, just a fainter sheen
  if (light > 0.5) { lines = 0.5; glare = 0.0; }
  float k = ((0.30 + 0.16 * lines) * (0.45 + lum) + glare * 0.55) * (light > 0.5 ? 0.7 : 1.0);
  if (hasImg < 0.5) return half4(holo * k + glit * 0.6, k * 0.8 + glit * 0.6);
  // screen the foil into the picture (brightens with colour, never darkens)
  half3 c = 1.0 - (1.0 - base.rgb) * (1.0 - holo * k);
  c += glare * 0.10 + glit * 0.55;
  return half4(min(c, half3(1.0)), 1.0);
}`;

let effect: ReturnType<typeof Skia.RuntimeEffect.Make> | undefined;
const foilEffect = () => (effect ??= Skia.RuntimeEffect.Make(SKSL));

/** seconds since mount, ~30 fps (0 in tests) */
function useTime() {
  const [t, setT] = useState(0);
  useEffect(() => {
    if (!ANIMATE) return;
    let raf = 0;
    let last = 0;
    const start = Date.now();
    const tick = (now: number) => {
      if (now - last > 33) {
        last = now;
        setT((Date.now() - start) / 1000);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return t;
}

/** no picture by then: the foil goes on see-through, without it */
const WAIT_MS = 1200;

/**
 * The post's picture as Skia takes it: a snapshot of the one on screen (`view`), once it's `there`. Skia can't read the
 * picture's own file (an AVIF: scripts/shrink-art.ts). `failed`: it can't be had (the web), or it didn't come in time.
 */
function usePicture(art: ImageSourcePropType | undefined, view: RefObject<ViewRef | null>, there: boolean): { img: SkImage | null; failed: boolean } {
  const [got, setGot] = useState<{ art: unknown; img: SkImage | null } | null>(null);
  const mine = got?.art === art ? got : null;
  useEffect(() => {
    if (art === undefined || mine) return;
    let here = true;
    const late = setTimeout(() => here && setGot({ art, img: null }), WAIT_MS);
    if (there) {
      void snapshot(view).then((img) => {
        // (nothing in it yet: as good as none, or it'd cover the picture in black)
        const px = img?.readPixels(Math.floor(img.width() / 2), Math.floor(img.height() / 2), { width: 1, height: 1, colorType: ColorType.RGBA_8888, alphaType: AlphaType.Unpremul });
        const ok = !!px && px[3] > 0;
        if (!ok || !here) img?.dispose();
        if (here) setGot({ art, img: ok ? img : null });
      });
    }
    return () => {
      here = false;
      clearTimeout(late);
    };
  }, [art, there, mine, view]);
  return { img: mine?.img ?? null, failed: !!mine && !mine.img };
}

/** `picture`: the view with the post's picture in it (`art`), `there`: it's on the screen */
export function ViralFoil({ art, picture, there = false, width, height, light = false }: { art?: ImageSourcePropType; picture: RefObject<ViewRef | null>; there?: boolean; width: number; height: number; light?: boolean }) {
  const t = useTime();
  const { img, failed } = usePicture(art, picture, there);
  const source = useMemo(() => foilEffect(), []);
  const waiting = !source || (art !== undefined && !img && !failed);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" testID="look-foil">
      {!waiting && (
        <Canvas style={{ width, height }}>
          <Fill>
            <Shader source={source!} uniforms={{ size: [width, height], t, hasImg: img ? 1 : 0, light: light ? 1 : 0 }}>
              {img ? <ImageShader image={img} fit="cover" rect={{ x: 0, y: 0, width, height }} /> : <ColorShader color="transparent" />}
            </Shader>
          </Fill>
        </Canvas>
      )}
    </View>
  );
}
