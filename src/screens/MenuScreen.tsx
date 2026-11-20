import { LinearGradient } from 'expo-linear-gradient';
import { Icon, IconText } from '../components/Icons';
import { MinigameHost } from '../components/minigames/MinigameHost';
import { MINIGAMES } from '../game/minigames';
import { runBalance } from '../game/locations';
import { RichText } from '../components/Chips';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ConfirmModal } from '../components/ConfirmModal';
import { MenuWall } from '../components/MenuWall';
import { NewRunScreen } from './NewRunScreen';
import { LocationId, locationOf } from '../game/locations';
import { BottomSheet } from '../components/BottomSheet';
import { SettingsPanel } from '../components/SettingsPanel';
import { HowToPlay } from '../components/HowToPlay';
import { Difficulty, DIFFICULTIES } from '../game/balance';
import { totalNights, weekOf } from '../game/run';
import { SaveData } from '../game/types';
import { colors } from '../theme';

interface Props {
  save: SaveData;
  /** A run is in progress (you've played or skipped at least one night) */
  canContinue: boolean;
  onContinue: () => void;
  onNewRun: (difficulty: Difficulty, location: LocationId) => void;
  /** End the current run without starting a new night */
  onAbandon: () => void;
  /** Start the guided demo (How to Play) */
  onDemo?: () => void;
}

/** Title screen: Continue · New run · Settings. */
export function MenuScreen({ save, canContinue, onContinue, onNewRun, onAbandon, onDemo }: Props) {
  const [howTo, setHowTo] = useState(false);
  const insets = useSafeAreaInsets();
  const [settings, setSettings] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [abandonAsk, setAbandonAsk] = useState(false);
  const [pickDifficulty, setPickDifficulty] = useState(false);
  // practice minigames: the list, then the game (opened once the list has closed)
  const [gamesList, setGamesList] = useState(false);
  const [nextGame, setNextGame] = useState<string | null>(null);
  const [game, setGame] = useState<string | null>(null);

  // New run → (confirm if a run is in progress) → choose the difficulty → play
  const newRun = () => (canContinue ? setConfirm(true) : setPickDifficulty(true));

  return (
    <LinearGradient colors={['#1b1030', colors.bg, colors.bg]} style={[styles.root, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 28 }]}>
      <MenuWall paused={pickDifficulty} />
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
          <Text style={styles.btnSub}>{DIFFICULTIES[save.difficulty].label} · {locationOf(save).name}</Text>
        </Pressable>
        <Pressable style={[styles.btn, styles.secondary]} onPress={() => setHowTo(true)} testID="menu-how-to-play">
          <IconText style={styles.btnText}>❓ How to play</IconText>
        </Pressable>
        <Pressable style={[styles.btn, styles.secondary, styles.btnRow]} onPress={() => setGamesList(true)} testID="menu-minigames">
          <Icon name="gamepad" size={24} />
          <Text style={styles.btnText}>Play a minigame</Text>
        </Pressable>
        <Pressable style={[styles.btn, styles.secondary]} onPress={() => setSettings(true)} testID="menu-settings">
          <IconText style={styles.btnText}>⚙️ Settings</IconText>
        </Pressable>
      </View>

      <IconText style={styles.best}>
        Best run: {save.meta.bestDay} nights · best night 🧠 {save.meta.bestNight}
      </IconText>

      <HowToPlay
        visible={howTo}
        onClose={() => setHowTo(false)}
        onDemo={() => {
          setHowTo(false);
          onDemo?.();
        }}
      />

      <BottomSheet visible={settings} onClose={() => setSettings(false)} testID="settings">
          <View>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Settings</Text>
              <Pressable onPress={() => setSettings(false)} hitSlop={10} testID="settings-close">
                <IconText style={styles.close}>✕</IconText>
              </Pressable>
            </View>
            <View style={{ paddingBottom: 12 }}>
              <SettingsPanel save={save} />
              {canContinue && (
                <Pressable style={styles.abandon} onPress={() => setAbandonAsk(true)} testID="abandon-run">
                  <IconText style={styles.abandonText}>🏳️ Abandon run</IconText>
                  <Text style={styles.abandonSub}>
                    Week {weekOf(save.day)} · Night {save.day}
                  </Text>
                </Pressable>
              )}
            </View>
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
      </BottomSheet>

      <BottomSheet
        visible={gamesList}
        onClose={() => setGamesList(false)}
        onClosed={() => {
          if (nextGame) setGame(nextGame);
          setNextGame(null);
        }}
        testID="minigames"
      >
        <View style={{ gap: 12, paddingBottom: 12 }}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Minigames</Text>
            <Pressable onPress={() => setGamesList(false)} hitSlop={10} testID="minigames-close">
              <IconText style={styles.close}>✕</IconText>
            </Pressable>
          </View>
          <Text style={styles.diffDesc}>The games you find in playable ads, with the same rules ({DIFFICULTIES[save.difficulty].label} · {locationOf(save).name}). Nothing at stake here.</Text>
          {MINIGAMES.map((g) => (
            <Pressable
              key={g.id}
              style={styles.diff}
              onPress={() => {
                setNextGame(g.id);
                setGamesList(false);
              }}
              testID={`minigame-${g.id}`}
            >
              <Text style={styles.diffName}>
                {g.icon} {g.name}
              </Text>
              <RichText text={g.rules(runBalance(save))} size={13} color={colors.textDim} iconTypes />
            </Pressable>
          ))}
        </View>
      </BottomSheet>

      <MinigameHost visible={!!game} gameId={game ?? ''} b={runBalance(save)} onDone={() => setGame(null)} />

      <ConfirmModal
        visible={confirm}
        title="Start a new run?"
        message="Your current run (dopamine, friends, apps, upgrades) is lost. Best stats are kept."
        confirmLabel="New run"
        destructive
        onCancel={() => setConfirm(false)}
        onConfirm={() => {
          setConfirm(false);
          setPickDifficulty(true);
        }}
      />

      {/* New run: difficulty + location, full screen (not a drawer) */}
      {pickDifficulty && (
        <NewRunScreen
          difficulty={save.difficulty}
          location={locationOf(save).id}
          onBack={() => setPickDifficulty(false)}
          onStart={(d, l) => {
            setPickDifficulty(false);
            onNewRun(d, l);
          }}
        />
      )}
    </LinearGradient>
  );
}

// text that sits on the moving wall (logo, tagline, best run) gets a soft shadow so it reads on any card
const readable = { textShadowColor: 'rgba(10,6,30,0.75)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 6 } as const;

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 24, justifyContent: 'space-between' },
  logoWrap: { alignItems: 'center', marginTop: 40, gap: 6 },
  logoIcon: { fontSize: 64 },
  logo: { color: colors.text, fontSize: 46, fontWeight: '900', letterSpacing: -1, ...readable },
  tagline: { color: '#cfc8ee', fontWeight: '700', letterSpacing: 2, fontSize: 13, ...readable },
  buttons: { gap: 12 },
  btn: { borderRadius: 20, paddingVertical: 16, alignItems: 'center', gap: 2 },
  primary: { backgroundColor: colors.accent },
  secondary: { backgroundColor: colors.surface2 },
  btnText: { color: '#fff', fontWeight: '900', fontSize: 19 },
  btnRow: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  btnSub: { color: 'rgba(255,255,255,0.8)', fontWeight: '700', fontSize: 12 },
  best: { color: '#cfc8ee', textAlign: 'center', fontSize: 12, ...readable },
  sheetBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 18, maxHeight: '88%' },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sheetTitle: { color: colors.text, fontWeight: '900', fontSize: 22 },
  close: { color: colors.textDim, fontSize: 22, fontWeight: '900' },
  diff: { backgroundColor: colors.surface, borderRadius: 16, padding: 14, borderWidth: 2, borderColor: 'transparent', gap: 2 },
  diffSelected: { borderColor: colors.accent },
  diffTest: { borderStyle: 'dashed', borderColor: colors.dopamine },
  diffName: { color: colors.text, fontWeight: '900', fontSize: 17 },
  diffDesc: { color: colors.textDim, fontSize: 13 },
  abandon: { marginTop: 22, borderRadius: 16, borderWidth: 2, borderColor: colors.danger, backgroundColor: 'rgba(229,57,53,0.12)', paddingVertical: 14, alignItems: 'center' },
  abandonText: { color: colors.danger, fontWeight: '900', fontSize: 17 },
  abandonSub: { color: colors.textDim, fontSize: 12, marginTop: 2 },
});
