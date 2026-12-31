// Tests: src/**/__tests__/*.test.ts(x).
//   npm test           the fast tier: engine, stores and screens (seconds)
//   npm run test:slow  *.slow.test.ts(x) only (jest.slow.config.js): whole-run fuzzing, bot balance guard rails,
//                      minigame beatability sims
//   npm run test:all   typecheck + both tiers + the e2e smoke on the web build
module.exports = {
  preset: 'jest-expo',
  // (several sessions test at once on the same PC: one process per core filled its memory, and Expo was killed)
  maxWorkers: 4,
  // (an AVIF is its own path, and so is a sound, as every other picture: without this they'd all be the same one; first: the first that fits is the one used)
  transform: { '^.+\\.(avif|m4a)$': require.resolve('@react-native/jest-preset/jest/assetFileTransformer.js'), ...require('jest-expo/jest-preset').transform },
  setupFiles: ['<rootDir>/test/setup.js'],
  testMatch: ['<rootDir>/src/**/__tests__/**/*.test.ts?(x)'],
  testPathIgnorePatterns: ['/node_modules/', '\\.slow\\.test\\.tsx?$'],
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@sentry/react-native|native-base|react-native-svg|zustand)',
  ],
};
