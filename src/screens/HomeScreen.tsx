import { useState } from 'react';
import { Alert, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { canBuy, MAX_LEVEL, UPGRADES, upgradeCost } from '../game/economy';
import { SaveData, UpgradeId } from '../game/types';
import { colors } from '../theme';

// CHANGEME: public URL of store/privacy-policy.md
export const PRIVACY_URL = 'https://example.com/doomscroll/privacy';

interface Props {
  save: SaveData;
  onBuy: (id: UpgradeId) => void;
  onStart: () => void;
  onDismissTutorial: () => void;
  onReset: () => void;
}

export function HomeScreen({ save, onBuy, onStart, onDismissTutorial, onReset }: Props) {
  const insets = useSafeAreaInsets();
  const [showHelp, setShowHelp] = useState(!save.tutorialDone);
  const s = save.stats;

  const confirmReset = () => {
    if (Platform.OS === 'web') {
      onReset();
      return;
    }
    Alert.alert('Reset progress?', 'This deletes all dopamine, upgrades and stats.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Reset', style: 'destructive', onPress: onReset },
    ]);
  };

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 16, paddingBottom: 140 }]}>
        <View style={styles.header}>
          <Text style={styles.logo}>Doom Scroll</Text>
          <Pressable onPress={() => setShowHelp(true)} hitSlop={10} testID="help-button">
            <Text style={styles.help}>?</Text>
          </Pressable>
        </View>

        <View style={styles.balance}>
          <Text style={styles.balanceLabel}>Dopamine</Text>
          <Text style={styles.balanceValue} testID="balance">
            🧠 {save.dopamine}
          </Text>
          <Text style={styles.balanceSub}>Day {save.day} · lifetime {save.lifetimeDopamine}</Text>
        </View>

        <Text style={styles.section}>Upgrades</Text>
        {UPGRADES.map((u) => {
          const level = save.upgrades[u.id];
          const maxed = level >= MAX_LEVEL;
          const cost = upgradeCost(u, level);
          const affordable = canBuy(save, u.id);
          return (
            <View key={u.id} style={styles.upgrade}>
              <Text style={styles.upEmoji}>{u.emoji}</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.upName}>
                  {u.name} <Text style={styles.upLevel}>Lv {level}</Text>
                </Text>
                <Text style={styles.upDesc}>{u.description(level)}</Text>
                {!maxed && <Text style={styles.upNext}>Next: {u.description(level + 1)}</Text>}
              </View>
              <Pressable
                disabled={!affordable}
                onPress={() => onBuy(u.id)}
                style={[styles.buyBtn, !affordable && styles.buyBtnDisabled]}
                testID={`buy-${u.id}`}
              >
                <Text style={styles.buyText}>{maxed ? 'MAX' : `🧠 ${cost}`}</Text>
              </Pressable>
            </View>
          );
        })}

        <Text style={styles.section}>Stats</Text>
        <View style={styles.stats}>
          <Text style={styles.stat}>Nights: {s.nights}</Text>
          <Text style={styles.stat}>Posts seen: {s.postsSeen}</Text>
          <Text style={styles.stat}>
            Screen time: {Math.floor(s.minutesScrolled / 60)}h {s.minutesScrolled % 60}m
          </Text>
          <Text style={styles.stat}>
            Fell asleep {s.fellAsleep}× · phone died {s.phoneDied}×
          </Text>
          <Text style={styles.stat}>Best night: 🧠 {s.bestNight}</Text>
        </View>

        <View style={styles.footer}>
          <Pressable onPress={() => Linking.openURL(PRIVACY_URL)}>
            <Text style={styles.link}>Privacy policy</Text>
          </Pressable>
          <Pressable onPress={confirmReset} testID="reset-button">
            <Text style={[styles.link, { color: colors.danger }]}>Reset progress</Text>
          </Pressable>
        </View>
      </ScrollView>

      <View style={[styles.startWrap, { paddingBottom: insets.bottom + 16 }]}>
        <Pressable style={styles.startBtn} onPress={onStart} testID="start-night">
          <Text style={styles.startText}>🛏️ Go to bed (Night {save.day})</Text>
        </Pressable>
      </View>

      <Modal visible={showHelp} transparent animationType="fade" onRequestClose={() => setShowHelp(false)}>
        <View style={styles.modalBg}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>It’s 11 PM. Just one more post…</Text>
            <Text style={styles.modalLine}>👆 Swipe up to scroll. Every new post gives (or takes) dopamine 🧠 just for looking.</Text>
            <Text style={styles.modalLine}>❤️ Like a post (or double-tap) to collect its like reward. Likes are limited each night.</Text>
            <Text style={styles.modalLine}>🚩 Report a post and you’ll see less of that category.</Text>
            <Text style={styles.modalLine}>🔋 Every post drains battery. 😴 Every post makes you sleepier.</Text>
            <Text style={styles.modalLine}>The night ends when your phone dies or you fall asleep. Falling asleep gives a +15% bonus.</Text>
            <Text style={styles.modalLine}>🔁 Same kind of post again? Less dopamine each time. Variety is key.</Text>
            <Pressable
              style={styles.startBtn}
              onPress={() => {
                setShowHelp(false);
                onDismissTutorial();
              }}
              testID="tutorial-ok"
            >
              <Text style={styles.startText}>Got it</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 18 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  logo: { color: colors.text, fontSize: 30, fontWeight: '900', letterSpacing: -0.5 },
  help: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '900',
    width: 32,
    height: 32,
    lineHeight: 32,
    textAlign: 'center',
    borderRadius: 16,
    backgroundColor: colors.surface2,
    overflow: 'hidden',
  },
  balance: { backgroundColor: colors.surface, borderRadius: 20, padding: 20, alignItems: 'center', marginTop: 16 },
  balanceLabel: { color: colors.textDim, fontWeight: '600' },
  balanceValue: { color: colors.dopamine, fontSize: 42, fontWeight: '900', fontVariant: ['tabular-nums'] },
  balanceSub: { color: colors.textDim, marginTop: 2 },
  section: { color: colors.text, fontWeight: '800', fontSize: 18, marginTop: 24, marginBottom: 10 },
  upgrade: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    gap: 12,
  },
  upEmoji: { fontSize: 30 },
  upName: { color: colors.text, fontWeight: '800', fontSize: 15 },
  upLevel: { color: colors.textDim, fontWeight: '600', fontSize: 13 },
  upDesc: { color: colors.text, fontSize: 13, marginTop: 2 },
  upNext: { color: colors.textDim, fontSize: 12, marginTop: 1 },
  buyBtn: { backgroundColor: colors.accent2, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, minWidth: 76, alignItems: 'center' },
  buyBtnDisabled: { backgroundColor: colors.surface2 },
  buyText: { color: '#fff', fontWeight: '800', fontVariant: ['tabular-nums'] },
  stats: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, gap: 6 },
  stat: { color: colors.textDim },
  footer: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 24 },
  link: { color: colors.textDim, textDecorationLine: 'underline' },
  startWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 18,
    paddingTop: 12,
    backgroundColor: 'rgba(11,11,18,0.95)',
  },
  startBtn: { backgroundColor: colors.accent, borderRadius: 28, paddingVertical: 16, alignItems: 'center', marginTop: 8 },
  startText: { color: '#fff', fontWeight: '900', fontSize: 18 },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', padding: 20 },
  modal: { backgroundColor: colors.surface, borderRadius: 20, padding: 22, gap: 10 },
  modalTitle: { color: colors.text, fontSize: 20, fontWeight: '900', marginBottom: 4 },
  modalLine: { color: colors.text, fontSize: 15, lineHeight: 21 },
});
