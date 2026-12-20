// Native modules that don't exist under Jest.
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(async () => {}),
  notificationAsync: jest.fn(async () => {}),
  selectionAsync: jest.fn(async () => {}),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
// Sound (src/audio/sound.ts): players that play nothing; tests read what was asked from `createAudioPlayer.mock`.
jest.mock('expo-audio', () => {
  const player = () => ({ play: jest.fn(), pause: jest.fn(), replace: jest.fn(), seekTo: jest.fn(async () => {}), remove: jest.fn() });
  return { createAudioPlayer: jest.fn(player), setAudioModeAsync: jest.fn(async () => {}) };
});
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
// Skia (the Viral foil, the pack's burn) draws on the GPU: under Jest its components render nothing and pictures never load.
jest.mock('@shopify/react-native-skia', () => {
  const none = () => null;
  return {
    Canvas: none, Fill: none, Shader: none, ImageShader: none, ColorShader: none,
    Circle: none, Group: none, Image: none, LinearGradient: none, Path: none, RoundedRect: none,
    vec: (x, y) => ({ x, y }),
    drawAsImage: async () => null,
    Skia: { RuntimeEffect: { Make: () => ({}) }, Path: { MakeFromSVGString: () => null } },
    useImage: () => null,
    makeImageFromView: async () => null,
  };
});

// Tests always use real prices, even if shop.free is flipped on for playtesting.
const { getBalance } = require('../src/game/balance');
for (const d of ['easy', 'normal', 'hard']) getBalance(d).shop.free = false;
