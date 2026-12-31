/** Something broke while drawing the game: instead of a blank screen, a way back to the menu. It's reported (state/errors.ts) */
import { Component, ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { tr } from '../i18n';
import { reportError } from '../state/errors';
import { FONT, OutlinedText } from './AnimeText';
import { Backdrop, S, StickerButton } from './Sticker';

export class ErrorCatcher extends Component<{ onMenu: () => void; children: ReactNode }, { broken: boolean }> {
  state = { broken: false };

  static getDerivedStateFromError() {
    return { broken: true };
  }

  componentDidCatch(error: unknown, info: { componentStack?: string | null }) {
    void reportError(error, { fatal: true, components: info.componentStack ?? undefined });
  }

  render() {
    if (!this.state.broken) return this.props.children;
    return (
      <View style={styles.root} testID="error-screen">
        <Backdrop />
        <OutlinedText style={styles.title}>{tr('Something went wrong')}</OutlinedText>
        <Text style={styles.text}>{tr('Your run is saved')}</Text>
        <StickerButton label={tr('Back to the menu')} onPress={() => (this.props.onMenu(), this.setState({ broken: false }))} testID="error-menu" />
      </View>
    );
  }
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'center', gap: 22, paddingHorizontal: 32, backgroundColor: S.night[2] },
  title: { fontFamily: FONT.black, color: '#fff', fontSize: 28, lineHeight: 36, textAlign: 'center' },
  text: { fontFamily: FONT.heavy, color: S.soft, fontSize: 17, lineHeight: 24, textAlign: 'center' },
});
