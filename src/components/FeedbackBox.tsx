/** Settings: write to us (a bug, a weak character, anything). It goes to our Worker (server/) with the game's version, and the phone's scrambled id for the limit of messages a day (it isn't kept with the message) */
import { useRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import app from '../../app.json';
import { haptic } from '../haptics';
import { tr } from '../i18n';
import { post, randomId } from '../server';
import { phoneId } from '../state/phone';
import { S, sticker, StickerButton } from './Sticker';

/** the most the Worker takes */
const MAX = 1000;

export function FeedbackBox() {
  const [text, setText] = useState('');
  const [at, setAt] = useState<'writing' | 'sending' | 'sent' | 'failed'>('writing');
  // the same message sent again (the answer got lost) keeps its id, so it arrives once
  const id = useRef(randomId());
  const send = async () => {
    setAt('sending');
    const ok = await phoneId()
      .then((phone) => post('/feedback', { id: id.current, phone, text: text.trim(), version: app.expo.version }))
      .then((r) => r.ok, () => false);
    haptic(ok ? 'success' : 'error');
    setAt(ok ? 'sent' : 'failed');
    if (!ok) return;
    setText('');
    id.current = randomId();
  };
  const label = { writing: tr('Send'), sending: tr('Sending…'), sent: tr('Sent, thank you!'), failed: tr('Not sent. Try again') }[at];
  return (
    <View style={{ gap: 12 }}>
      <TextInput
        value={text}
        onChangeText={(t) => {
          setText(t);
          setAt('writing');
          id.current = randomId();
        }}
        editable={at !== 'sending'}
        multiline
        maxLength={MAX}
        placeholder={tr('A bug, a weak character, an idea…')}
        placeholderTextColor={S.soft}
        accessibilityLabel={tr('Feedback')}
        style={[sticker, styles.input]}
        testID="feedback-text"
      />
      <StickerButton size="s" kind="light" label={label} disabled={at === 'sending' || !text.trim()} onPress={() => void send()} testID="feedback-send" />
    </View>
  );
}

const styles = StyleSheet.create({
  // (the phone's own font: people write characters the game's doesn't have)
  input: { backgroundColor: S.box, borderRadius: 18, padding: 14, minHeight: 100, maxHeight: 200, color: '#fff', fontSize: 16, lineHeight: 22, textAlignVertical: 'top' },
});
