import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
// one import per weight: the package's main file pulls in all 7 weights (~3.3 MB each), and the game uses 2
import { MPLUSRounded1c_800ExtraBold } from '@expo-google-fonts/m-plus-rounded-1c/800ExtraBold';
import { MPLUSRounded1c_900Black } from '@expo-google-fonts/m-plus-rounded-1c/900Black';
import { useEffect } from 'react';
import { ActivityIndicator, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { LocationScene } from './src/components/scenes/LocationScene';
import { isLocationId } from './src/game/locations';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AdHost } from './src/ads/AdHost';
import { PopoverLayer } from './src/components/Popover';
import { initSound, startMusic } from './src/audio/sound';
import { NowPlaying } from './src/components/NowPlaying';
import { loadSave, writeSave } from './src/game/storage';
import { HomeScreen } from './src/screens/HomeScreen';
import { MenuScreen } from './src/screens/MenuScreen';
import { MorningScreen } from './src/screens/MorningScreen';
import { NightScreen } from './src/screens/NightScreen';
import { SummaryScreen } from './src/screens/SummaryScreen';
import { WeekScreen } from './src/screens/WeekScreen';
import { persistRun, useRunStore } from './src/state/runStore';
import { colors } from './src/theme';

// Web testing only: ?scene=bus&time=morning&weather=rainy shows a location scene on its own (animated).
const SCENE_PREVIEW = Platform.OS === 'web' && typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;

export default function App() {
  if (SCENE_PREVIEW?.get('scene')) return <ScenePreview q={SCENE_PREVIEW} />;
  return <Game />;
}

function ScenePreview({ q }: { q: URLSearchParams }) {
  const { width, height } = useWindowDimensions();
  const loc = q.get('scene');
  return (
    <LocationScene
      location={isLocationId(loc) ? loc : 'bed'}
      width={width}
      height={height}
      time={q.get('time') === 'morning' ? 'morning' : 'night'}
      weather={(['clear', 'cloudy', 'rainy', 'stormy'] as const).find((w) => w === q.get('weather')) ?? 'clear'}
      animate={q.get('still') !== '1'}
    />
  );
}

function Game() {
  const save = useRunStore((s) => s.save);
  const screen = useRunStore((s) => s.screen);
  const run = useRunStore.getState;
  // the feed's anime type (components/AnimeText); a font that fails to load falls back to the system font
  const [fontsLoaded, fontError] = useFonts({ MPLUSRounded1c_800ExtraBold, MPLUSRounded1c_900Black });

  // Web is only for quick testing: stop the page itself from bouncing/scrolling.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    for (const el of [document.documentElement, document.body]) {
      el.style.overflow = 'hidden';
      el.style.overscrollBehavior = 'none';
    }
  }, []);

  // Load once, then write every change of the save to storage.
  useEffect(() => {
    const stop = persistRun(writeSave);
    initSound();
    loadSave().then((s) => run().hydrate(s));
    return () => {
      stop();
    };
  }, [run]);

  // the music starts with the first screen (the menu), then plays on everywhere
  const ready = !!save && (fontsLoaded || !!fontError);
  useEffect(() => {
    if (ready) startMusic();
  }, [ready]);

  if (!save || (!fontsLoaded && !fontError)) {
    return (
      <View style={[styles.root, styles.center]}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <PopoverLayer style={styles.root}>
        {screen.name === 'menu' && (
          <MenuScreen save={save} canContinue={run().canContinue()} onContinue={() => run().resume()} onNewRun={(d, l) => run().newRun(d, l)} onAbandon={() => run().abandon()} onPracticeEvent={(id) => run().practiceEvent(id)} openEvents={screen.events} />
        )}
        {screen.name === 'home' && !screen.morning && <HomeScreen save={save} onStart={() => run().toWeek()} />}
        {screen.name === 'home' && screen.morning && <MorningScreen save={save} onStart={() => run().toWeek()} />}
        {screen.name === 'week' && <WeekScreen save={save} onPlay={() => run().playNight()} onSkip={() => run().skipNight()} onExit={() => run().toMenu()} />}
        {screen.name === 'night' && <NightScreen key={screen.key} save={save} onFinish={(r) => run().bankNight(r)} onExit={() => run().toMenu()} onPracticeAgain={() => save.practiceEvent && run().practiceEvent(save.practiceEvent)} onBackToEvents={() => run().backToEvents()} />}
        {screen.name === 'summary' && (
          <SummaryScreen
            result={screen.result}
            save={save}
            isFirstNight={screen.first}
            onContinue={() => run().toHome()}
            onMenu={() => run().toMenu()}
            onNewRun={() => run().newRun()}
          />
        )}
      </PopoverLayer>
      <AdHost />
      <NowPlaying />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  center: { alignItems: 'center', justifyContent: 'center' },
});
