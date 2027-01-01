// Used when the PM/PR folder has no working ESLint config of its own
const js = require('@eslint/js');
const globals = require('globals');
const sonar = require('eslint-plugin-sonarjs');
const noJquery = require('eslint-plugin-no-jquery');
const sonarjs = sonar.default || sonar;

module.exports = [
  js.configs.recommended,
  sonarjs.configs.recommended,
  {
    files: ['**/*.js'],
    plugins: { 'no-jquery': noJquery },
    // Deprecated jQuery APIs only: Siebel PRs legitimately use jQuery
    rules: Object.fromEntries(['no-bind', 'no-delegate', 'no-size', 'no-load-shorthand', 'no-and-self']
      .map(r => [`no-jquery/${r}`, 'warn'])),
    languageOptions: {
      sourceType: 'script',
      globals: {
        ...globals.browser, ...globals.jquery, ...globals.amd,
        SiebelApp: 'readonly', SiebelAppFacade: 'writable', SiebelJS: 'readonly', Siebel: 'readonly'
      }
    }
  }
];
