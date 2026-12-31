import { registerRootComponent } from 'expo';
import { createElement, useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { setLang } from './src/i18n';
import { loadLang } from './src/i18n/prefs';
import { loadSkia } from './src/skiaWeb';
import { startSound } from './src/sound';
import { watchErrors } from './src/state/errors';
import { loadFeel } from './src/state/feel';

void watchErrors();

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately.
// On the web, Skia (the Viral foil) needs CanvasKit loaded before any Skia module is imported: App comes after.
// And the language (src/i18n) is set before any text of the game is made: App comes after that too. Meanwhile the app shows nothing.
const start = () => require('./App').default as typeof import('./App').default;
const ready = Promise.all([loadLang().then(setLang), loadFeel(), Platform.OS === 'web' ? loadSkia() : null]).then(start);
void ready.then(startSound);
registerRootComponent(function Root() {
  const [App, setApp] = useState<ReturnType<typeof start> | null>(null);
  useEffect(() => void ready.then((a) => setApp(() => a)), []);
  return App && createElement(App);
});
