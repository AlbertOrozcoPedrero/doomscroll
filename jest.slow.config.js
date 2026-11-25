// The slow tier (npm run test:slow): only *.slow.test.ts(x). See jest.config.js.
const base = require('./jest.config');
module.exports = { ...base, testMatch: ['<rootDir>/src/**/__tests__/**/*.slow.test.ts?(x)'], testPathIgnorePatterns: ['/node_modules/'] };
