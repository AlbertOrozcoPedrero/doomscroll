import { Platform } from 'react-native';

/** While we make the game, and on the web (only for testing): Test mode and the pretend store. Never in a build players get */
export const TRYING = __DEV__ || Platform.OS === 'web';
