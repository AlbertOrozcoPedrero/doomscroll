import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';
import { ReactNode } from 'react';
import { IconText } from './Icons';
import { tourRef } from '../tour/tour';
import { TourOverlay } from '../tour/TourOverlay';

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
export function ConfirmModal({ visible, title, message, confirmLabel, cancelLabel = 'Cancel', destructive, onConfirm, onCancel, children }: Props) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={styles.bg} onPress={onCancel}>
        <Pressable style={styles.box} onPress={() => {}} testID="confirm-modal">
          <Text style={styles.title}>{title}</Text>
          {message ? <Text style={styles.msg}>{message}</Text> : null}
          {children}
          <View style={styles.row}>
            <Pressable style={[styles.btn, styles.cancel]} onPress={onCancel} testID="confirm-cancel">
              <Text style={styles.btnText}>{cancelLabel}</Text>
            </Pressable>
            <Pressable style={[styles.btn, { backgroundColor: destructive ? colors.danger : colors.accent }]} onPress={onConfirm} ref={tourRef("confirm-ok")} testID="confirm-ok">
              <IconText style={styles.btnText}>{confirmLabel}</IconText>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
      <TourOverlay layer="modal" />
    </Modal>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', padding: 28 },
  box: { backgroundColor: colors.surface, borderRadius: 22, padding: 20, gap: 10 },
  title: { color: colors.text, fontWeight: '900', fontSize: 19, textAlign: 'center' },
  msg: { color: colors.textDim, fontSize: 14, textAlign: 'center', lineHeight: 20 },
  row: { flexDirection: 'row', gap: 10, marginTop: 6 },
  btn: { flex: 1, borderRadius: 14, paddingVertical: 12, alignItems: 'center' },
  cancel: { backgroundColor: colors.surface2 },
  btnText: { color: '#fff', fontWeight: '900', fontSize: 15 },
});
