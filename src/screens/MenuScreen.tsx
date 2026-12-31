import { LinearGradient } from 'expo-linear-gradient';
import { GameLogo } from '../components/GameLogo';
import { runBalance } from '../game/runBalance';
import { useEffect, useState } from 'react';
import { preloadFromMenu } from '../components/preloads';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ConfirmModal } from '../components/ConfirmModal';
import { MenuWall } from '../components/MenuWall';
import { CollectionScreen } from './CollectionScreen';
import { GalleryScreen } from './GalleryScreen';
import { HowToPlayScreen } from './HowToPlayScreen';
import { MusicGamesScreen } from './MusicGamesScreen';
import { NewRunScreen } from './NewRunScreen';
import { characterOf } from '../game/characters';
import { SettingsScreen } from './SettingsScreen';
import { drawStickers, MenuStickers } from '../components/MenuStickers';
import { StickerButton } from '../components/Sticker';
import { startGuide } from '../state/guide';
import { totalNights } from '../game/run';
import { SaveData } from '../game/types';
import { colors, short } from '../theme';
import { tr } from '../i18n';

interface Props {
  save: SaveData;
  /** A run is in progress (you've played or skipped at least one night) */
  canContinue: boolean;
  onContinue: () => void;
  /** Start a new run as this character */
  onNewRun: (character: string, difficulty: number) => void;
  /** Straight on to starting a new run (from the guided run) */
  starting?: boolean;
  /** End the current run without starting a new night */
  onAbandon: () => void;
}

/** Title screen: Continue · New run · Music games · How to play, Gallery · Collection, Settings. */
export function MenuScreen({ save, canContinue, starting = false, onContinue, onNewRun, onAbandon }: Props) {
  const insets = useSafeAreaInsets();
  const [settings, setSettings] = useState(false);
  const [confirm, setConfirm] = useState(starting && canContinue);
  const [abandonAsk, setAbandonAsk] = useState(false);
  const [picking, setPicking] = useState(starting && !canContinue);
  // how to play: from its button, or before a new player's first run ('first': then on to it)
  const [howTo, setHowTo] = useState<'menu' | 'first' | null>(null);
  const [told, setTold] = useState(starting);
  // every upgrade and boss, with filters
  const [collection, setCollection] = useState(false);
  // every picture in the game, by category and girl
  const [gallery, setGallery] = useState(false);
  // a rhythm game for each girl
  const [music, setMusic] = useState(false);
  const { height: H } = useWindowDimensions();
  // a sticker is in your hand (drawn over the buttons)
  const [holding, setHolding] = useState(false);

  // who's on it this time (others when Settings changes whose posts your feed shows)
  const feed = save.feed ?? 'girls';
  const [drawn, setDrawn] = useState(() => ({ feed, ids: drawStickers(feed) }));
  if (drawn.feed !== feed) setDrawn({ feed, ids: drawStickers(feed) });
  // where you can go from here, loaded while you look at it
  useEffect(() => void preloadFromMenu(save, canContinue, drawn.ids), []); // eslint-disable-line react-hooks/exhaustive-deps

  // New run → (how to play, the very first time; confirm if a run is in progress) → choose who you play as → play
  const newRun = () => (canContinue ? setConfirm(true) : !save.firstNightDone && !told ? setHowTo('first') : setPicking(true));

  return (
    <LinearGradient
      colors={['#1b1030', colors.bg, colors.bg]}
      style={[styles.root, { paddingTop: insets.top + (H < 740 ? 12 : 40), paddingBottom: insets.bottom + (H < 740 ? 12 : 28) }]}
    >
      <MenuWall paused={picking || !!howTo || collection || gallery || music || settings} />
      <View style={[styles.logoWrap, holding && { zIndex: 1 }]}>
        <GameLogo size={46} layout="stacked" />
        <MenuStickers key={drawn.feed} ids={drawn.ids} onHold={setHolding} />
      </View>

      {/* (closer together on a short phone, or they'd run into the stickers) */}
      <View style={[styles.buttons, H < 740 && { gap: 8 }]}>
        {canContinue && <StickerButton label={tr('Continue')} sub={tr`Target ${save.day} of ${totalNights(save)} · 👑 ${short(save.clout)}`} onPress={onContinue} testID="menu-continue" />}
        <StickerButton kind={canContinue ? 'light' : 'main'} label={tr('New run')} onPress={newRun} testID="menu-new-run" />
        <StickerButton kind="dark" icon="music" label={tr('Music games')} onPress={() => setMusic(true)} testID="menu-music" />
        <View style={styles.pair}>
          <StickerButton kind="dark" size="s" icon="info" label={tr('How to play')} onPress={() => setHowTo('menu')} style={{ flex: 1 }} testID="menu-how-to" />
          <StickerButton kind="dark" size="s" icon="camera" label={tr('Gallery')} onPress={() => setGallery(true)} style={{ flex: 1 }} testID="menu-gallery" />
        </View>
        <View style={styles.pair}>
          <StickerButton kind="dark" size="s" icon="grid" label={tr('Collection')} onPress={() => setCollection(true)} style={{ flex: 1 }} testID="menu-collection" />
          <StickerButton kind="dark" size="s" icon="gear" label={tr('Settings')} onPress={() => setSettings(true)} style={{ flex: 1 }} testID="menu-settings" />
        </View>
      </View>

      {settings && <SettingsScreen save={save} canAbandon={canContinue} onAbandon={() => setAbandonAsk(true)} onBack={() => setSettings(false)} />}
      <ConfirmModal
        visible={abandonAsk}
        title={tr('Abandon this run?')}
        message={tr('Your clout and subscriptions are lost. Best stats are kept.')}
        confirmLabel={tr('Abandon')}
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
        title={tr('Start a new run?')}
        message={tr('Your current run (clout, subscriptions) is lost. Best stats are kept.')}
        confirmLabel={tr('New run')}
        destructive
        onCancel={() => setConfirm(false)}
        onConfirm={() => {
          setConfirm(false);
          setPicking(true);
        }}
      />

      {collection && <CollectionScreen wins={save.meta.wins} b={runBalance(save)} onBack={() => setCollection(false)} />}
      {music && <MusicGamesScreen b={runBalance(save)} best={save.meta.songs} onBack={() => setMusic(false)} />}
      {gallery && <GalleryScreen onBack={() => setGallery(false)} />}

      {howTo && (
        <HowToPlayScreen
          onClose={() => {
            setTold(true);
            setHowTo(null);
            if (howTo === 'first') setPicking(true);
          }}
          onGuided={startGuide}
        />
      )}

      {/* New run: who you play as */}
      {picking && (
        <NewRunScreen
          character={characterOf(save).id}
          meta={save.meta}
          test={save.test}
          onBack={() => setPicking(false)}
          onStart={(c, difficulty) => {
            setPicking(false);
            onNewRun(c, difficulty);
          }}
        />
      )}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 20, justifyContent: 'space-between' },
  logoWrap: { alignItems: 'center', marginTop: 8, gap: 4 },
  buttons: { gap: 15 },
  pair: { flexDirection: 'row', gap: 13 },
});
