import { Modal, StyleSheet, Text, View } from 'react-native';
import { Pressable } from './Pressable';
import { ReactNode } from 'react';
import { FONT, OutlinedText } from './AnimeText';
import { IconText } from './Icons';
import { S, sticker, StickerButton } from './Sticker';
import { tr } from '../i18n';

interface Props {
  visible: boolean;
  title: string;
  message?: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  /** Extra content under the message (e.g. a visual) */
  children?: ReactNode;
}

/** In-app confirmation (same look on iOS and web). */
export function ConfirmModal({ visible, title, message, confirmLabel, cancelLabel = tr('Cancel'), destructive, onConfirm, onCancel, children }: Props) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={styles.bg} onPress={onCancel}>
        <Pressable haptic={null} style={styles.box} onPress={() => {}} testID="confirm-modal">
          <OutlinedText style={styles.title}>{title}</OutlinedText>
          {message ? <Text style={styles.msg}>{message}</Text> : null}
          {children}
          <View style={styles.row}>
            <StickerButton kind="dark" size="s" label={cancelLabel} onPress={onCancel} style={{ flex: 1 }} testID="confirm-cancel" />
            <StickerButton kind={destructive ? 'red' : 'main'} size="s" onPress={onConfirm} style={{ flex: 1 }} testID="confirm-ok" accessibilityLabel={confirmLabel}>
              <IconText style={styles.btnText}>{confirmLabel}</IconText>
            </StickerButton>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1, backgroundColor: 'rgba(10,6,24,0.75)', justifyContent: 'center', padding: 28 },
  box: { ...sticker, backgroundColor: S.box, borderRadius: 24, padding: 20, gap: 10 },
  title: { color: '#fff', fontSize: 21, lineHeight: 29, textAlign: 'center' },
  msg: { color: S.soft, fontFamily: FONT.heavy, fontSize: 14, textAlign: 'center', lineHeight: 20 },
  row: { flexDirection: 'row', gap: 14, marginTop: 8 },
  btnText: { color: '#fff', fontFamily: FONT.black, fontSize: 15, textAlign: 'center' },
});
