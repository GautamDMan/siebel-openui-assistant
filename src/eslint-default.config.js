const js = require("@eslint/js");
const globals = require("globals");
const sonar = require("eslint-plugin-sonarjs");
const noJquery = require("eslint-plugin-no-jquery");
const sonarjs = sonar.default || sonar;

module.exports = [
  { ignores: ["**/*.min.js"] },
  js.configs.recommended,
  sonarjs.configs.recommended,
  {
    files: ["**/*.js"],
    plugins: { "no-jquery": noJquery },
    languageOptions: {
      sourceType: "script",
      globals: {
        ...globals.browser,
        ...globals.jquery,
        ...globals.amd,
        SiebelApp: "readonly",
        SiebelAppFacade: "writable",
        SiebelJS: "readonly",
        Siebel: "readonly"
      }
    },
    rules: {
      // General
      "eqeqeq": "error",
      "no-console": "error",
      "no-alert": "error",
      "no-eval": "error",

      // RequireJS: use define() with a dependency array
      "no-restricted-syntax": ["error",
        {
          selector: "CallExpression[callee.name='define'][arguments.length=1]",
          message: "define() needs a module ID or dependency array."
        },
        {
          selector: "CallExpression[callee.name='require'][arguments.0.type='Literal']",
          message: "Use require([deps], callback), not synchronous require."
        }
      ],

      // jQuery
      "no-jquery/no-bind": "error",
      "no-jquery/no-delegate": "error",
      "no-jquery/no-size": "error",
      "no-jquery/no-and-self": "error",
      "no-jquery/no-load-shorthand": "error",
      "no-jquery/no-ajax": "warn",
      "no-jquery/no-global-selector": "warn",

      // SonarJS
      "sonarjs/cognitive-complexity": ["error", 15],
      "sonarjs/no-duplicate-string": ["warn", { threshold: 3 }],
      "sonarjs/no-identical-functions": "error"
    }
  },
  {
    // A Presentation Model must not touch the DOM
    files: ["**/*PM.js"],
    rules: {
      "no-restricted-globals": ["error", "$", "jQuery", "document"]
    }
  }
];
