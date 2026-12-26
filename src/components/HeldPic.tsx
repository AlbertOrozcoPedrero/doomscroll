/**
 * A friend or an object in your hand (pulled out of your bar, or an open pack's): it grows from its size there into its picture in the store,
 * and shrinks back when it's let go.
 */
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet } from 'react-native';
import { STORE_PIC, StorePic } from './ItemPic';
import { StoreShadow } from './LiftShadow';

/** `size`: how big it's drawn when not held · `box`: what it's drawn in the middle of. `out`: the big picture is there (hide the small one) */
export function useHeldPic({ id, lifted, size, box }: { id: string; lifted: boolean; size: number; box: { width: number; height: number } }) {
  const grow = useRef(new Animated.Value(0)).current;
  const [shrinking, setShrinking] = useState(false);
  useEffect(() => {
    if (lifted) setShrinking(true);
    const a = Animated.timing(grow, { toValue: lifted ? 1 : 0, duration: 130, easing: Easing.out(Easing.quad), useNativeDriver: true });
    a.start(({ finished }) => finished && !lifted && setShrinking(false));
    return () => a.stop();
  }, [lifted, grow]);
  const out = lifted || shrinking;
  const pic = out ? (
    <Animated.View pointerEvents="none" style={[styles.big, { left: (box.width - STORE_PIC) / 2, top: (box.height - STORE_PIC) / 2, transform: [{ scale: grow.interpolate({ inputRange: [0, 1], outputRange: [size / STORE_PIC, 1] }) }] }]} testID="held-pic">
      <StoreShadow id={id} size={STORE_PIC} up={grow} />
      <StorePic id={id} />
    </Animated.View>
  ) : null;
  return { out, pic };
}

const styles = StyleSheet.create({
  big: { position: 'absolute', width: STORE_PIC, height: STORE_PIC, alignItems: 'center', justifyContent: 'center' },
});
