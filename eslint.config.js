// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  { ignores: ['dist/*', 'node_modules/*'] },
  { rules: { 'react/no-unescaped-entities': 'off', 'import/no-unresolved': 'error', 'import/named': 'error', 'no-undef': 'error', 'react-hooks/set-state-in-effect': 'off', 'react-hooks/use-memo': 'off', 'react-hooks/purity': 'off', 'react-hooks/refs': 'off', 'react-hooks/exhaustive-deps': 'off', 'import/no-named-as-default-member': 'off' } },
]);
