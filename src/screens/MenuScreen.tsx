import { LinearGradient } from 'expo-linear-gradient';
import { IconText } from '../components/Icons';
import { GameLogo } from '../components/GameLogo';
import { EventsScreen } from './EventsScreen';
import { nightTarget, targetFor } from '../game/engine';
import { runBalance } from '../game/locations';
import { useEffect, useState } from 'react';
import { preloadRoster } from '../components/Pic';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { HandScoreLayer, holdScoring, Lit } from '../components/HandScoreLayer';
import { LoadoutBar } from '../components/LoadoutBar';
import { PICS } from '../components/postArt.generated';
import { randomHand } from '../game/demoHand';
import { FRIENDS } from '../game/friends';
import { FRIEND_ART } from '../components/friendArt.generated';
import { picOwner } from '../game/postArt';
import { cashOutCue } from '../game/voiceCues';
import { HandScore } from '../game/hands';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ConfirmModal } from '../components/ConfirmModal';
import { MenuWall } from '../components/MenuWall';
import { CollectionScreen } from './CollectionScreen';
import { GalleryScreen } from './GalleryScreen';
import { NewRunScreen } from './NewRunScreen';
import { characterOf, feedPic } from '../game/characters';
import { MinigamesScreen } from './MinigamesScreen';
import { SettingsScreen } from './SettingsScreen';
import { FONT } from '../components/AnimeText';
import { MenuStickers } from '../components/MenuStickers';
import { StickerButton } from '../components/Sticker';
import { getBalance } from '../game/balance';
import { totalNights, weekOf } from '../game/run';
import { SaveData } from '../game/types';
import { colors, short } from '../theme';

interface Props {
  save: SaveData;
  /** A run is in progress (you've played or skipped at least one night) */
  canContinue: boolean;
  onContinue: () => void;
  /** Start a new run as this character */
  onNewRun: (character: string) => void;
  /** End the current run without starting a new night */
  onAbandon: () => void;
  /** Practice a location event (a throwaway night where it happens right away) */
  onPracticeEvent?: (id: string) => void;
  /** Coming back from a practice night: open the Events screen on this event ('' = the first) */
  openEvents?: string;
}

/** Title screen: Continue · New run · Settings. */
export function MenuScreen({ save, canContinue, onContinue, onNewRun, onAbandon, onPracticeEvent, openEvents }: Props) {
  const insets = useSafeAreaInsets();
  const [settings, setSettings] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [abandonAsk, setAbandonAsk] = useState(false);
  const [picking, setPicking] = useState(false);
  // every upgrade and boss, with filters
  const [collection, setCollection] = useState(false);
  // every picture in the game, by category and girl
  const [gallery, setGallery] = useState(false);
  const [games, setGames] = useState(false);
  const [events, setEvents] = useState(openEvents !== undefined);
  // a random hand scoring, only to see how it looks (nothing saved, nothing paid)
  const [demo, setDemo] = useState<{ hand: HandScore; pics: Record<string, string>; friends: string[] } | null>(null);
  // its bar's strip: the cash out leaves it lit, as at night
  const [demoLit, setDemoLit] = useState<Lit | undefined>(undefined);
  const { width: W, height: H } = useWindowDimensions();
  // a sticker is in your hand (drawn over the buttons)
  const [holding, setHolding] = useState(false);

  // (so the character select never shows an empty tile)
  useEffect(() => void preloadRoster(), []);

  // New run → (confirm if a run is in progress) → choose who you play as → play
  const newRun = () => (canContinue ? setConfirm(true) : setPicking(true));

  return (
    <LinearGradient
      colors={['#1b1030', colors.bg, colors.bg]}
      style={[styles.root, { paddingTop: insets.top + (H < 740 ? 12 : 40), paddingBottom: insets.bottom + (H < 740 ? 12 : 28) }]}
      // as at night: a finger held anywhere slows a cash out down (the menu still gets the touch)
      onTouchStart={() => holdScoring(true)}
      onTouchEnd={(e) => holdScoring(e.nativeEvent.touches.length > 0)}
      onTouchCancel={() => holdScoring(false)}
    >
      <MenuWall paused={picking || events || games || collection || gallery || settings} />
      <View style={[styles.logoWrap, holding && { zIndex: 1 }]}>
        <GameLogo size={46} layout="stacked" />
        <Text style={styles.tagline}>scroll · like · stay awake</Text>
        <MenuStickers feed={save.feed ?? 'girls'} onHold={setHolding} />
      </View>

      {/* (closer together on a short phone, or they'd run into the stickers) */}
      <View style={[styles.buttons, H < 740 && { gap: 8 }]}>
        {canContinue && <StickerButton label="Continue" sub={`Week ${weekOf(save.day)} · Night ${save.day} of ${totalNights(save)} · 👑 ${short(save.clout)}`} onPress={onContinue} testID="menu-continue" />}
        <StickerButton kind={canContinue ? 'light' : 'main'} label="New run" onPress={newRun} testID="menu-new-run" />
        <View style={styles.pair}>
          <StickerButton kind="dark" size="s" icon="grid" label="Collection" onPress={() => setCollection(true)} style={{ flex: 1 }} testID="menu-collection" />
          <StickerButton kind="dark" size="s" icon="camera" label="Gallery" onPress={() => setGallery(true)} style={{ flex: 1 }} testID="menu-gallery" />
        </View>
        <View style={styles.pair}>
          <StickerButton
            kind="dark" size="s" icon="sparkle" label="Random hand" style={{ flex: 1 }} testID="menu-random-hand"
            onPress={() => {
              holdScoring(false);
              // (friends with a picture only: the strips show it)
              const d = randomHand(Math.random, FRIENDS.filter((f) => FRIEND_ART[f.id]));
              setDemo({ ...d, pics: Object.fromEntries(Object.entries(d.pics).map(([k, p]) => [k, feedPic(p, save.feed)])) });
            }}
          />
          <StickerButton kind="dark" size="s" icon="gear" label="Settings" onPress={() => setSettings(true)} style={{ flex: 1 }} testID="menu-settings" />
        </View>
        <StickerButton kind="dark" size="s" icon="gamepad" label="Minigames" onPress={() => setGames(true)} testID="menu-minigames" />
        {/* hidden for now (the screen is still here): Events (EventsScreen; a practice night comes back to it) */}
        <IconText style={styles.best}>
          Best run: {save.meta.bestDay} nights · best night 🧠 {save.meta.bestNight}
        </IconText>
      </View>

      {settings && <SettingsScreen save={save} canAbandon={canContinue} onAbandon={() => setAbandonAsk(true)} onBack={() => setSettings(false)} />}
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

      <ConfirmModal
        visible={confirm}
        title="Start a new run?"
        message="Your current run (clout, upgrades) is lost. Best stats are kept."
        confirmLabel="New run"
        destructive
        onCancel={() => setConfirm(false)}
        onConfirm={() => {
          setConfirm(false);
          setPicking(true);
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
      {games && <MinigamesScreen b={runBalance(save)} onBack={() => setGames(false)} />}
      {collection && <CollectionScreen b={runBalance(save)} onBack={() => setCollection(false)} />}
      {gallery && <GalleryScreen onBack={() => setGallery(false)} />}

      {/* New run: who you play as */}
      {picking && (
        <NewRunScreen
          character={characterOf(save).id}
          onBack={() => setPicking(false)}
          onStart={(c) => {
            setPicking(false);
            onNewRun(c);
          }}
        />
      )}
      {demo && (
        <HandScoreLayer
          friends={demo.friends}
          queue={[demo.hand]}
          to={{ x: W / 2, y: insets.top + 20 }}
          lit={demoLit}
          screenW={W}
          artOf={(id) => (demo.pics[id] ? PICS[demo.pics[id]] : undefined)}
          // its girl saying her line, chibi and bubble (jackpot: half of night 1's target), to try them out
          onHaptic={() => {}}
          speech={(h) => {
            const posts = h.postIds.map((id) => ({ id, girl: demo.pics[id] ? picOwner(demo.pics[id])?.girl : undefined }));
            const cue = cashOutCue(h.postIds, h.total, targetFor(getBalance(), 1), posts);
            return cue && { ...cue, always: true };
          }}
          onLand={() => {}}
          onNext={() => setDemo(null)}
        />
      )}
      {/* its friends' bar: not seen, only where their panels grow out of and go back to */}
      {demo && (
        <View style={[styles.demoBar, { top: insets.top + 8, opacity: 0 }]} pointerEvents="none" testID="demo-friends" onLayout={(e) => setDemoLit({ top: e.nativeEvent.layout.y - 4, bottom: e.nativeEvent.layout.y + e.nativeEvent.layout.height + 4 })}>
          <LoadoutBar friends={demo.friends} objectSlots={0} />
        </View>
      )}
    </LinearGradient>
  );
}

// text that sits on the moving wall (logo, tagline, best run) gets a soft shadow so it reads on any card
const readable = { textShadowColor: 'rgba(10,6,30,0.75)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 6 } as const;

const styles = StyleSheet.create({
  demoBar: { position: 'absolute', left: 16, right: 16 },
  root: { flex: 1, paddingHorizontal: 20, justifyContent: 'space-between' },
  logoWrap: { alignItems: 'center', marginTop: 8, gap: 4 },
  tagline: { color: '#fff', fontFamily: FONT.heavy, letterSpacing: 2, fontSize: 13, ...readable },
  buttons: { gap: 15 },
  pair: { flexDirection: 'row', gap: 13 },
  best: { color: '#fff', fontFamily: FONT.heavy, textAlign: 'center', fontSize: 12, ...readable },
});
