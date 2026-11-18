import { LinearGradient } from 'expo-linear-gradient';
import { IconText } from '../components/Icons';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ConfirmModal } from '../components/ConfirmModal';
import { SettingsPanel } from '../components/SettingsPanel';
import { DIFFICULTIES } from '../game/balance';
import { totalNights, weekOf } from '../game/run';
import { SaveData } from '../game/types';
import { colors } from '../theme';

interface Props {
  save: SaveData;
  update: (s: SaveData) => void;
  /** A run is in progress (you've played or skipped at least one night) */
  canContinue: boolean;
  onContinue: () => void;
  onNewRun: () => void;
  /** End the current run without starting a new night */
  onAbandon: () => void;
}

/** Title screen: Continue · New run · Settings. */
export function MenuScreen({ save, update, canContinue, onContinue, onNewRun, onAbandon }: Props) {
  const insets = useSafeAreaInsets();
  const [settings, setSettings] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [abandonAsk, setAbandonAsk] = useState(false);

  const newRun = () => (canContinue ? setConfirm(true) : onNewRun());

  return (
    <LinearGradient colors={['#1b1030', colors.bg, colors.bg]} style={[styles.root, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 28 }]}>
      <View style={styles.logoWrap}>
        <IconText style={styles.logoIcon}>📱</IconText>
        <Text style={styles.logo}>
          Doom<Text style={{ color: colors.accent }}>Scroll</Text>
        </Text>
        <Text style={styles.tagline}>scroll · like · stay awake</Text>
      </View>

      <View style={styles.buttons}>
        {canContinue && (
          <Pressable style={[styles.btn, styles.primary]} onPress={onContinue} testID="menu-continue">
            <Text style={styles.btnText}>Continue</Text>
            <IconText style={styles.btnSub}>
              Week {weekOf(save.day)} · Night {save.day} of {totalNights(save)} · 🧠 {save.dopamine}
            </IconText>
          </Pressable>
        )}
        <Pressable style={[styles.btn, canContinue ? styles.secondary : styles.primary]} onPress={newRun} testID="menu-new-run">
          <Text style={styles.btnText}>New run</Text>
          <Text style={styles.btnSub}>{DIFFICULTIES[save.difficulty].label}</Text>
        </Pressable>
        <Pressable style={[styles.btn, styles.secondary]} onPress={() => setSettings(true)} testID="menu-settings">
          <IconText style={styles.btnText}>⚙️ Settings</IconText>
        </Pressable>
      </View>

      <IconText style={styles.best}>
        Best run: {save.meta.bestDay} nights · best night 🧠 {save.meta.bestNight}
      </IconText>

      <Modal visible={settings} animationType="slide" transparent onRequestClose={() => setSettings(false)}>
        <View style={styles.sheetBg}>
          <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]} testID="settings">
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Settings</Text>
              <Pressable onPress={() => setSettings(false)} hitSlop={10} testID="settings-close">
                <IconText style={styles.close}>✕</IconText>
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={{ paddingBottom: 12 }}>
              <SettingsPanel save={save} update={update} />
              {canContinue && (
                <Pressable style={styles.abandon} onPress={() => setAbandonAsk(true)} testID="abandon-run">
                  <IconText style={styles.abandonText}>🏳️ Abandon run</IconText>
                  <Text style={styles.abandonSub}>
                    Week {weekOf(save.day)} · Night {save.day}
                  </Text>
                </Pressable>
              )}
            </ScrollView>
            <ConfirmModal
              visible={abandonAsk}
              title="Abandon this run?"
              message="Your dopamine, friends, apps and upgrades are lost. Best stats are kept."
              confirmLabel="Abandon"
              destructive
              onCancel={() => setAbandonAsk(false)}
              onConfirm={() => {
                setAbandonAsk(false);
                setSettings(false);
                onAbandon();
              }}
            />
          </View>
        </View>
      </Modal>

      <ConfirmModal
        visible={confirm}
        title="Start a new run?"
        message="Your current run (dopamine, friends, apps, upgrades) is lost. Best stats are kept."
        confirmLabel="New run"
        destructive
        onCancel={() => setConfirm(false)}
        onConfirm={() => {
          setConfirm(false);
          onNewRun();
        }}
      />
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 24, justifyContent: 'space-between' },
  logoWrap: { alignItems: 'center', marginTop: 40, gap: 6 },
  logoIcon: { fontSize: 64 },
  logo: { color: colors.text, fontSize: 46, fontWeight: '900', letterSpacing: -1 },
  tagline: { color: colors.textDim, fontWeight: '700', letterSpacing: 2, fontSize: 13 },
  buttons: { gap: 12 },
  btn: { borderRadius: 20, paddingVertical: 16, alignItems: 'center', gap: 2 },
  primary: { backgroundColor: colors.accent },
  secondary: { backgroundColor: colors.surface2 },
  btnText: { color: '#fff', fontWeight: '900', fontSize: 19 },
  btnSub: { color: 'rgba(255,255,255,0.8)', fontWeight: '700', fontSize: 12 },
  best: { color: colors.textDim, textAlign: 'center', fontSize: 12 },
  sheetBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 18, maxHeight: '88%' },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sheetTitle: { color: colors.text, fontWeight: '900', fontSize: 22 },
  close: { color: colors.textDim, fontSize: 22, fontWeight: '900' },
  abandon: { marginTop: 22, borderRadius: 16, borderWidth: 2, borderColor: colors.danger, backgroundColor: 'rgba(229,57,53,0.12)', paddingVertical: 14, alignItems: 'center' },
  abandonText: { color: colors.danger, fontWeight: '900', fontSize: 17 },
  abandonSub: { color: colors.textDim, fontSize: 12, marginTop: 2 },
});
