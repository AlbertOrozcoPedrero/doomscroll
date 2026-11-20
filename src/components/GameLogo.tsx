/**
 * The game's logo, in ONE place: the main menu and anything in the world that shows it (the office
 * screensaver…). TODO: the logo is getting redesigned; swap it here (e.g. for an image) and every place
 * that shows it follows.
 */
import { StyleSheet, Text, TextStyle, View } from 'react-native';
import { colors } from '../theme';
import { Icon } from './Icons';

interface Props {
  /** height of the wordmark's letters */
  size: number;
  /** icon above the wordmark (main menu) or beside it (small badges) */
  layout?: 'stacked' | 'inline';
  /** extra style for the wordmark (e.g. a text shadow on the menu) */
  textStyle?: TextStyle;
}

export function GameLogo({ size, layout = 'inline', textStyle }: Props) {
  const stacked = layout === 'stacked';
  return (
    <View style={[styles.wrap, stacked ? styles.stacked : styles.inline, { gap: stacked ? size * 0.15 : size * 0.2 }]} testID="game-logo">
      <Icon name="phone" size={stacked ? size * 1.4 : size * 1.1} color="#fff" strokeWidth={stacked ? 1.6 : 2.2} />
      <Text style={[styles.word, { fontSize: size, letterSpacing: -size * 0.02 }, textStyle]}>
        Doom<Text style={{ color: colors.accent }}>Scroll</Text>
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center' },
  stacked: { flexDirection: 'column' },
  inline: { flexDirection: 'row' },
  word: { color: colors.text, fontWeight: '900' },
});
