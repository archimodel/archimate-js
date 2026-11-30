import bpmnIoPlugin from 'eslint-plugin-bpmn-io';

// bpmn.io rules, as in diagram-js and bpmn-js.
// The formatting rules are off for now: the existing code does not follow them
// and fixing them would rewrite every file. Re-enable them in a dedicated
// reformatting commit (npx eslint . --fix).
const formattingRules = [
  'array-bracket-spacing', 'indent', 'keyword-spacing', 'lines-around-comment',
  'no-multi-spaces', 'no-trailing-spaces', 'object-curly-spacing', 'quotes',
  'semi', 'space-before-blocks', 'space-before-function-paren', 'space-in-parens',
  'space-infix-ops', 'spaced-comment'
];

export default [
  {
    ignores: [ 'node_modules', 'dist', 'coverage', 'archimate-font', 'assets' ]
  },
  ...bpmnIoPlugin.configs.browser,
  {
    rules: {
      ...Object.fromEntries(formattingRules.map(rule => [ rule, 'off' ])),

      // dead code to clean up progressively
      'no-unused-vars': 'warn'
    }
  },
  {
    files: [ '*.mjs' ],
    languageOptions: bpmnIoPlugin.configs.node.at(-1).languageOptions
  },
  {
    files: [ 'test/**/*.js' ],
    languageOptions: {
      globals: {
        describe: false, it: false, expect: false,
        beforeEach: false, afterEach: false
      }
    }
  }
];
