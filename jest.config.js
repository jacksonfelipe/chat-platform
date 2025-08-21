const { createDefaultPreset } = require("ts-jest");

// Use ts-jest preset and point it to the backend tsconfig which enables esModuleInterop
/** @type {import("jest").Config} **/
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  transform: {
    '^.+\\.(ts|tsx)$': ['ts-jest', { tsconfig: '<rootDir>/backend/tsconfig.json' }]
  },
  moduleDirectories: ['node_modules', '<rootDir>/backend/node_modules'],
  globalTeardown: '<rootDir>/backend/jest.teardown.js'
};