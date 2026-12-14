import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { Brain, Icon, ICON_COLOR, IconText, isIconName } from './Icons';
import { OutlinedText } from './AnimeText';
import { colors, fmt } from '../theme';

export interface FloatItem {
  key: number;
  amount: number;
  label?: string;
  /** shown instead of the number (a gift: "🔋 Power Bank") */
  text?: string;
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
      style={[styles.floater, { opacity, transform: [{ translateX: ((item.key % 3) - 1) * 70 }, { translateY }, { scale }, { rotate: '-5deg' }] }]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        {isIconName(item.label) ? (
          <Icon name={item.label} size={34} fill={item.label === 'heart' ? ICON_COLOR.heart : undefined} color={ICON_COLOR[item.label]} />
        ) : item.label ? (
          <Text style={[styles.text, { color }]}>{item.label}</Text>
        ) : null}
        {item.text ? (
          <IconText style={[styles.text, styles.gift]}>{item.text}</IconText>
        ) : (
          <>
            <OutlinedText style={[styles.num, { color }]} stroke={4}>{fmt(item.amount)}</OutlinedText>
            <Brain size={34} />
          </>
        )}
      </View>
      {/* two sparkles, anime style */}
      {!item.text && (
        <>
          <OutlinedText style={[styles.spark, { color: '#fff' }]} stroke={1.5} wrapStyle={{ position: 'absolute', left: -18, top: -10 }}>✦</OutlinedText>
          <OutlinedText style={[styles.spark, { color: colors.dopamine, fontSize: 14 }]} stroke={1.5} wrapStyle={{ position: 'absolute', right: -14, bottom: -6 }}>✧</OutlinedText>
        </>
      )}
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
  gift: { color: '#fff', fontSize: 24 },
  num: { fontSize: 38 },
  spark: { fontSize: 20 },
  // above the hand strip (at 60%)
  floater: { position: 'absolute', alignSelf: 'center', top: '40%' },
  text: {
    fontSize: 36,
    fontWeight: '900',
    textShadowColor: 'rgba(0,0,0,0.7)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
  },
});
