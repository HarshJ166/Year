// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  // TypeScript already checks this, and the rule misreads expo-notifications.
  { rules: { 'import/namespace': 'off' } },
]);
