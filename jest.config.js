// Tests: src/**/__tests__/*.test.ts(x).
//   npm test           the fast tier: engine, stores and screens (seconds)
//   npm run test:slow  *.slow.test.ts(x) only (jest.slow.config.js): whole-run fuzzing, bot balance guard rails,
//                      minigame beatability sims
//   npm run test:all   typecheck + both tiers + the e2e smoke on the web build
module.exports = {
  preset: 'jest-expo',
  setupFiles: ['<rootDir>/test/setup.js'],
  testMatch: ['<rootDir>/src/**/__tests__/**/*.test.ts?(x)'],
  testPathIgnorePatterns: ['/node_modules/', '\\.slow\\.test\\.tsx?$'],
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@sentry/react-native|native-base|react-native-svg|zustand)',
  ],
};
