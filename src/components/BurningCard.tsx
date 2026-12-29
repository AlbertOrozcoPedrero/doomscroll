import { ReactElement, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, View } from 'react-native';
import { Canvas, drawAsImage, Group, Image, Path, RoundedRect, Skia, SkImage } from '@shopify/react-native-skia';
import { TYPE_PATHS } from './iconPaths';
import { TYPE_MAP } from '../game/content';
import type { TypeId } from '../game/types';
import { RevealLayer } from './RevealLayer';

/**
 * A post's card (the pot's look: its category's colour and icon, a white border) that burns away (`burning`) with the
 * same Skia burn as an object's change on a post (RevealLayer's shader). Drawn in Skia into an image first (drawAsImage: Skia can't
 * snapshot a view on the web); no image (tests): a plain card that fades.
 */
export function BurningCard({ type, w, h, burning, burnMs }: { type: TypeId; w: number; h: number; burning: boolean; burnMs: number }) {
  const fade = useRef(new Animated.Value(1)).current;
  const [image, setImage] = useState<SkImage | null>(null);
  const path = useMemo(() => (Skia?.Path ? Skia.Path.MakeFromSVGString(TYPE_PATHS[type]) : null), [type]);
  useEffect(() => {
    if (burning && !image) Animated.timing(fade, { toValue: 0, duration: burnMs, useNativeDriver: false }).start();
  }, [burning, image, burnMs, fade]);
  const k = 2;
  const r = Math.round(w * 0.2);
  const g = (w * 0.55) / 24;
  const color = TYPE_MAP[type].colors[0][0];
  const card = (
    <Group transform={[{ scale: k }]}>
      <RoundedRect x={1} y={1} width={w - 2} height={h - 2} r={r} color={color} />
      <RoundedRect x={1} y={1} width={w - 2} height={h - 2} r={r} style="stroke" strokeWidth={2} color="#fff" />
      {path && (
        <Group transform={[{ translateX: w / 2 - 12 * g }, { translateY: h / 2 - 12 * g }, { scale: g }]}>
          <Path path={path} style="stroke" strokeWidth={2.4} color="#fff" strokeJoin="round" strokeCap="round" />
        </Group>
      )}
    </Group>
  );
  return (
    <Animated.View style={{ width: w, height: h, opacity: fade }} testID={burning ? 'card-burning' : undefined}>
      <Draw icon={card} box={w} boxH={h} k={k} onImage={setImage} />
      {!image && <View style={{ position: 'absolute', width: w, height: h, borderRadius: r, backgroundColor: color, borderWidth: 2, borderColor: '#fff' }} />}
      {image && !burning && (
        <Canvas style={{ width: w, height: h }}>
          <Image image={image} x={0} y={0} width={w} height={h} fit="fill" />
        </Canvas>
      )}
      {image && burning && <RevealLayer image={image} width={w} height={h} mode="burn" duration={burnMs} />}
    </Animated.View>
  );
}

/** Draws the icon into an image once (Skia's offscreen drawing) */
function Draw({ icon, box, boxH = box, k, onImage }: { icon: ReactElement; box: number; boxH?: number; k: number; onImage: (i: SkImage) => void }) {
  useEffect(() => {
    let alive = true;
    if (!Skia?.Path) return;
    drawAsImage(icon, { width: box * k, height: boxH * k })
      // (a plain CPU copy: the image is drawn again in another canvas, and on the web a GPU image only works in its own)
      .then((i) => alive && i && onImage(i.makeNonTextureImage() ?? i))
      .catch(() => {});
    return () => {
      alive = false;
    };
    // (once)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}
