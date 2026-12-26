/**
 * Something that burns away where it is (`burning`): how it looks is taken as a picture and burnt with the posts' burn
 * (RevealLayer). No picture to be had (the web): it shrinks and fades.
 */
import { ReactNode, useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import type { SkImage } from '@shopify/react-native-skia';
import { RevealLayer, snapshot } from './RevealLayer';

export function Burnable({ width, height, burning, ms = 650, onDone, children }: { width: number; height: number; burning: boolean; ms?: number; onDone: () => void; children: ReactNode }) {
  const ref = useRef<React.ComponentRef<typeof View>>(null);
  const [image, setImage] = useState<SkImage | null>(null);
  // (what's under the burn stays for its first frames: a new canvas can take one to draw)
  const [still, setStill] = useState(true);
  const fade = useRef(new Animated.Value(1)).current;
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (!burning) return;
    let alive = true;
    let t: ReturnType<typeof setTimeout> | undefined;
    void snapshot(ref).then((i) => {
      if (!alive) return;
      if (!i) return Animated.timing(fade, { toValue: 0, duration: ms * 0.7, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => alive && done.current());
      setImage(i);
      t = setTimeout(() => setStill(false), 60);
    });
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [burning]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Animated.View style={{ width, height, opacity: fade, transform: [{ scale: fade.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }}>
      {still && (
        <View ref={ref} collapsable={false} style={[StyleSheet.absoluteFill, styles.middle]}>
          {children}
        </View>
      )}
      {image && <RevealLayer image={image} width={width} height={height} duration={ms} onDone={() => done.current()} />}
    </Animated.View>
  );
}

const styles = StyleSheet.create({ middle: { alignItems: 'center', justifyContent: 'center' } });
