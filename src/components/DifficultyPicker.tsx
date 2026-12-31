/** New run: which difficulty. A star on the ones beaten as this character, a lock on the ones still to open (you can look at what they change) */
import { StyleSheet, Text, View } from 'react-native';
import { difficulties, difficultyRules } from '../game/difficulty';
import { tr } from '../i18n';
import { FONT, INK } from './AnimeText';
import { RichText } from './Chips';
import { Icon } from './Icons';
import { Pressable } from './Pressable';
import { S, stickerSm } from './Sticker';

/** What a difficulty changes, with the ones before it */
export function DifficultyRules({ n, size = 14 }: { n: number; size?: number }) {
  return <RichText text={difficultyRules(n).join(' · ')} size={size} />;
}

export function DifficultyPicker({ value, beaten, open, name, onPick }: { value: number; beaten: number; open: number; /** who you play as */ name: string; onPick: (n: number) => void }) {
  return (
    <View style={styles.box} testID="difficulty">
      <View style={styles.line}>
        <Text style={styles.title}>{tr('Difficulty')}</Text>
        {Array.from({ length: difficulties() }, (_, i) => i + 1).map((n) => (
          <Pressable
            key={n}
            onPress={() => onPick(n)}
            sound="toggle"
            style={[stickerSm, styles.one, n === value && { backgroundColor: S.pink }, n > open && n !== value && { opacity: 0.55 }]}
            accessibilityRole="button"
            accessibilityLabel={n > open ? tr`Difficulty ${n}, locked` : n <= beaten ? tr`Difficulty ${n}, beaten` : tr`Difficulty ${n}`}
            accessibilityState={{ selected: n === value }}
            testID={`difficulty-${n}`}
          >
            {n > open ? <Icon name="lock" size={16} color="#fff" strokeWidth={2.6} shadow={false} /> : <Text style={styles.n}>{n}</Text>}
            {n <= beaten && <View style={styles.star} testID={`difficulty-star-${n}`}><Icon name="star" size={16} fill={S.gold} strokeWidth={1.5} outline={INK} /></View>}
          </Pressable>
        ))}
      </View>
      <View style={styles.rules} testID="difficulty-rules">
        {value > open && <Text style={styles.locked} testID="difficulty-locked">{tr`Win on difficulty ${value - 1} as ${name} to open it`}</Text>}
        <DifficultyRules n={value} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 8 },
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 },
  title: { color: S.gold, fontFamily: FONT.black, fontSize: 16, lineHeight: 22, flex: 1 },
  one: { width: 40, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: S.dark },
  n: { color: '#fff', fontFamily: FONT.black, fontSize: 16, lineHeight: 22 },
  star: { position: 'absolute', right: -7, bottom: -6 },
  // (room for the longest, so the screen doesn't jump from one to another)
  rules: { minHeight: 64 },
  locked: { color: S.soft, fontFamily: FONT.heavy, fontSize: 13, lineHeight: 18 },
});
