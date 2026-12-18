import { LinearGradient } from 'expo-linear-gradient';
import { Icon, IconText } from '../components/Icons';
import { MinigamesScreen } from './MinigamesScreen';
import { GameLogo } from '../components/GameLogo';
import { EventsScreen } from './EventsScreen';
import { nightTarget } from '../game/engine';
import { runBalance } from '../game/locations';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ConfirmModal } from '../components/ConfirmModal';
import { MenuWall } from '../components/MenuWall';
import { CollectionScreen } from './CollectionScreen';
import { NumbersScreen } from './NumbersScreen';
import { AnimationLabScreen } from './AnimationLabScreen';
import { GalleryScreen } from './GalleryScreen';
import { NewRunScreen } from './NewRunScreen';
import { LocationId, locationOf } from '../game/locations';
import { BottomSheet } from '../components/BottomSheet';
import { SettingsPanel } from '../components/SettingsPanel';
import { HowToPlay } from '../components/HowToPlay';
import { Difficulty, DIFFICULTIES } from '../game/balance';
import { totalNights, weekOf } from '../game/run';
import { SaveData } from '../game/types';
import { colors, short } from '../theme';

interface Props {
  save: SaveData;
  /** A run is in progress (you've played or skipped at least one night) */
  canContinue: boolean;
  onContinue: () => void;
  onNewRun: (difficulty: Difficulty, location: LocationId) => void;
  /** End the current run without starting a new night */
  onAbandon: () => void;
  /** Practice a location event (a throwaway night where it happens right away) */
  onPracticeEvent?: (id: string) => void;
  /** Try the shop's stages with 99999 clout (a throwaway run) */
  onPracticeShop?: () => void;
  /** Coming back from a practice night: open the Events screen on this event ('' = the first) */
  openEvents?: string;
}

/** Title screen: Continue · New run · Settings. */
export function MenuScreen({ save, canContinue, onContinue, onNewRun, onAbandon, onPracticeEvent, onPracticeShop, openEvents }: Props) {
  const [howTo, setHowTo] = useState(false);
  const insets = useSafeAreaInsets();
  const [settings, setSettings] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [abandonAsk, setAbandonAsk] = useState(false);
  const [pickDifficulty, setPickDifficulty] = useState(false);
  // practice minigames: a full screen like New run
  const [games, setGames] = useState(false);
  // every upgrade and boss, with filters
  const [collection, setCollection] = useState(false);
  const [numbers, setNumbers] = useState(false);
  // the animation lab: hand scoring and the feed's effects, replayed on their own
  const [anims, setAnims] = useState(false);
  // every picture in the game, by category and girl
  const [gallery, setGallery] = useState(false);
  const [events, setEvents] = useState(openEvents !== undefined);

  // New run → (confirm if a run is in progress) → choose the difficulty → play
  const newRun = () => (canContinue ? setConfirm(true) : setPickDifficulty(true));

  return (
    <LinearGradient colors={['#1b1030', colors.bg, colors.bg]} style={[styles.root, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 28 }]}>
      <MenuWall paused={pickDifficulty || games || events || collection || anims || gallery} />
      <View style={styles.logoWrap}>
        <GameLogo size={46} layout="stacked" textStyle={styles.logo} />
        <Text style={styles.tagline}>scroll · like · stay awake</Text>
      </View>

      <View style={styles.buttons}>
        {canContinue && (
          <Pressable style={[styles.btn, styles.primary]} onPress={onContinue} testID="menu-continue">
            <Text style={styles.btnText}>Continue</Text>
            <IconText style={styles.btnSub}>
              Week {weekOf(save.day)} · Night {save.day} of {totalNights(save)} · 👑 {short(save.clout)}
            </IconText>
          </Pressable>
        )}
        <Pressable style={[styles.btn, canContinue ? styles.secondary : styles.primary]} onPress={newRun} testID="menu-new-run">
          <Text style={styles.btnText}>New run</Text>
          <Text style={styles.btnSub}>{DIFFICULTIES[save.difficulty].label} · {locationOf(save).name}</Text>
        </Pressable>
        <View style={styles.pair}>
          <Pressable style={[styles.btn, styles.secondary, styles.btnRow, { flex: 1 }]} onPress={() => setHowTo(true)} testID="menu-how-to-play">
            <Icon name="question" size={22} />
            <Text style={styles.btnTextSm}>How to play</Text>
          </Pressable>
          <Pressable style={[styles.btn, styles.secondary, styles.btnRow, { flex: 1 }]} onPress={() => setCollection(true)} testID="menu-collection">
            <Icon name="grid" size={22} />
            <Text style={styles.btnTextSm}>Collection</Text>
          </Pressable>
        </View>
        {/* testing corner: minigames and location events on their own */}
        <View style={styles.pair}>
          <Pressable style={[styles.btn, styles.secondary, styles.btnRow, { flex: 1 }]} onPress={() => setGames(true)} testID="menu-minigames">
            <Icon name="gamepad" size={22} />
            <Text style={styles.btnTextSm}>Minigames</Text>
          </Pressable>
          <Pressable style={[styles.btn, styles.secondary, styles.btnRow, { flex: 1 }]} onPress={() => setEvents(true)} testID="menu-events">
            <Icon name="burst" size={24} />
            <Text style={styles.btnTextSm}>Events</Text>
          </Pressable>
        </View>
        <View style={styles.pair}>
          <Pressable style={[styles.btn, styles.secondary, styles.btnRow, { flex: 1 }]} onPress={() => setNumbers(true)} testID="menu-numbers">
            <Icon name="chart" size={22} />
            <Text style={styles.btnTextSm}>Numbers</Text>
          </Pressable>
          <Pressable style={[styles.btn, styles.secondary, styles.btnRow, { flex: 1 }]} onPress={() => setSettings(true)} testID="menu-settings">
            <Icon name="gear" size={22} />
            <Text style={styles.btnTextSm}>Settings</Text>
          </Pressable>
        </View>
        <View style={styles.pair}>
          <Pressable style={[styles.btn, styles.secondary, styles.btnRow, { flex: 1 }]} onPress={() => setAnims(true)} testID="menu-animations">
            <Icon name="bolt" size={22} />
            <Text style={styles.btnTextSm}>Animations</Text>
          </Pressable>
          <Pressable style={[styles.btn, styles.secondary, styles.btnRow, { flex: 1 }]} onPress={() => setGallery(true)} testID="menu-gallery">
            <Icon name="camera" size={22} />
            <Text style={styles.btnTextSm}>Gallery</Text>
          </Pressable>
          {/* (testing) the morning shop's stages with 99999 clout; your run is kept aside */}
          {onPracticeShop && (
            <Pressable style={[styles.btn, styles.secondary, styles.btnRow, { flex: 1 }]} onPress={onPracticeShop} testID="menu-shop-test">
              <Icon name="bag" size={22} />
              <Text style={styles.btnTextSm}>Shop test</Text>
            </Pressable>
          )}
        </View>
      </View>

      <IconText style={styles.best}>
        Best run: {save.meta.bestDay} nights · best night 🧠 {save.meta.bestNight}
      </IconText>

      <HowToPlay
        visible={howTo}
        onClose={() => setHowTo(false)}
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
              message="Your clout and upgrades are lost. Best stats are kept."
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


      <ConfirmModal
        visible={confirm}
        title="Start a new run?"
        message="Your current run (clout, upgrades) is lost. Best stats are kept."
        confirmLabel="New run"
        destructive
        onCancel={() => setConfirm(false)}
        onConfirm={() => {
          setConfirm(false);
          setPickDifficulty(true);
        }}
      />

      {events && (
        <EventsScreen
          b={runBalance(save)}
          target={nightTarget(save, save.day)}
          initial={openEvents || undefined}
          onBack={() => setEvents(false)}
          onPlay={(id) => {
            setEvents(false);
            onPracticeEvent?.(id);
          }}
        />
      )}
      {collection && <CollectionScreen b={runBalance(save)} onBack={() => setCollection(false)} />}
      {numbers && <NumbersScreen b={runBalance(save)} label={`${DIFFICULTIES[save.difficulty].label} · ${locationOf(save).name}`} onBack={() => setNumbers(false)} />}
      {anims && <AnimationLabScreen onBack={() => setAnims(false)} />}
      {gallery && <GalleryScreen onBack={() => setGallery(false)} />}
      {games && <MinigamesScreen b={runBalance(save)} rulesLabel={`${DIFFICULTIES[save.difficulty].label} · ${locationOf(save).name}`} onBack={() => setGames(false)} />}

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
  logo: { color: colors.text, fontSize: 46, fontWeight: '900', letterSpacing: -1, ...readable },
  tagline: { color: '#cfc8ee', fontWeight: '700', letterSpacing: 2, fontSize: 13, ...readable },
  buttons: { gap: 12 },
  btn: { borderRadius: 20, paddingVertical: 16, alignItems: 'center', gap: 2 },
  primary: { backgroundColor: colors.accent },
  secondary: { backgroundColor: colors.surface2 },
  btnText: { color: '#fff', fontWeight: '900', fontSize: 19 },
  btnRow: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  pair: { flexDirection: 'row', gap: 12 },
  btnTextSm: { color: '#fff', fontWeight: '900', fontSize: 17 },
  btnSub: { color: 'rgba(255,255,255,0.8)', fontWeight: '700', fontSize: 12 },
  best: { color: '#cfc8ee', textAlign: 'center', fontSize: 12, ...readable },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sheetTitle: { color: colors.text, fontWeight: '900', fontSize: 22 },
  close: { color: colors.textDim, fontSize: 22, fontWeight: '900' },
  abandon: { marginTop: 22, borderRadius: 16, borderWidth: 2, borderColor: colors.danger, backgroundColor: 'rgba(229,57,53,0.12)', paddingVertical: 14, alignItems: 'center' },
  abandonText: { color: colors.danger, fontWeight: '900', fontSize: 17 },
  abandonSub: { color: colors.textDim, fontSize: 12, marginTop: 2 },
});
