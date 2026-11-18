import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text } from 'react-native';
import { colors, fmt } from '../theme';

export interface FloatItem {
  key: number;
  amount: number;
  label?: string;
}

function Floater({ item, onDone }: { item: FloatItem; onDone: (key: number) => void }) {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(anim, { toValue: 1, duration: 1100, useNativeDriver: true }).start(() => onDone(item.key));
  }, [anim, item.key, onDone]);
  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [0, -90] });
  const opacity = anim.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] });
  const scale = anim.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0.6, 1.2, 1] });
  const color = item.amount >= 0 ? colors.dopamine : colors.danger;
  return (
    <Animated.View
      style={[styles.floater, { opacity, transform: [{ translateX: ((item.key % 3) - 1) * 70 }, { translateY }, { scale }] }]}
    >
      <Text style={[styles.text, { color }]}>
        {item.label ? `${item.label} ` : ''}
        {fmt(item.amount)} 🧠
      </Text>
    </Animated.View>
  );
}

export function FloatingRewards({ items, onDone }: { items: FloatItem[]; onDone: (key: number) => void }) {
  return (
    <>
      {items.map((it) => (
        <Floater key={it.key} item={it} onDone={onDone} />
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  floater: { position: 'absolute', alignSelf: 'center', top: '38%' },
  text: {
    fontSize: 36,
    fontWeight: '900',
    textShadowColor: 'rgba(0,0,0,0.7)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
  },
});
