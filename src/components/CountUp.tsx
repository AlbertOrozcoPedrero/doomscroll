/** Numbers that count to their new value instead of jumping */
import { useEffect, useRef, useState } from 'react';
import { Animated, StyleProp, TextStyle } from 'react-native';
import { useFx } from '../state/fx';
import { short } from '../theme';

const ANIMATE = process.env.NODE_ENV !== 'test';

/** `value`, counted to over `ms` when it changes (`wait`: not yet) */
export function useCount(value: number, ms = 450, wait = false): number {
  const [shown, setShown] = useState(value);
  const at = useRef(value);
  useEffect(() => {
    if (!ANIMATE || wait || at.current === value) return;
    const from = at.current;
    const start = Date.now();
    let raf = 0;
    const tick = () => {
      const k = Math.min(1, (Date.now() - start) / ms);
      at.current = k >= 1 ? value : from + (value - from) * (1 - (1 - k) * (1 - k));
      setShown(at.current);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, ms, wait]);
  return ANIMATE ? shown : value;
}

/** Your clout: it counts and bumps when it changes, gold on the way up, red on the way down. Crowns still flying to it (a sale) aren't in yet */
export function CloutCount({ value, color, style, testID }: { value: number; color: string; style?: StyleProp<TextStyle>; testID?: string }) {
  const flying = useFx((s) => s.crowns > 0);
  const last = useRef(value);
  const wait = flying && value > last.current;
  const shown = useCount(value, 450, wait);
  const [way, setWay] = useState<'up' | 'down' | null>(null);
  const bump = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (wait || value === last.current) return;
    setWay(value > last.current ? 'up' : 'down');
    last.current = value;
    bump.setValue(0);
    Animated.timing(bump, { toValue: 1, duration: 420, useNativeDriver: true }).start();
    const t = setTimeout(() => setWay(null), 650);
    return () => clearTimeout(t);
  }, [value, wait, bump]);
  return (
    <Animated.Text style={[style, { color: way === 'up' ? '#ffd23f' : way === 'down' ? '#ff5b6e' : color, transform: [{ scale: bump.interpolate({ inputRange: [0, 0.3, 1], outputRange: [1, 1.3, 1] }) }] }]} testID={testID}>
      {short(Math.round(shown))}
    </Animated.Text>
  );
}
