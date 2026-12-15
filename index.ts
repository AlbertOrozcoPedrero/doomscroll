import { registerRootComponent } from 'expo';
import { Platform } from 'react-native';

import { loadSkia } from './src/skiaWeb';

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately.
// On the web, Skia (the Viral foil) needs CanvasKit loaded before any Skia module is imported: App comes after.
const start = () => registerRootComponent(require('./App').default);
if (Platform.OS === 'web') loadSkia().then(start);
else start();
