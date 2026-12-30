import { defineConfig } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';

// The tests run in a real browser (headless Chromium): archimate-js renders SVG
export default defineConfig({

  // prepared before the tests: found during a test, they would reload it
  optimizeDeps: {
    include: [
      '@bpmn-io/properties-panel',
      '@bpmn-io/properties-panel/preact',
      '@bpmn-io/properties-panel/preact/hooks',
      'diagram-js/lib/features/keyboard/KeyboardUtil',
      'diagram-js/lib/util/GraphicsUtil'
    ]
  },
  test: {
    include: [ 'test/spec/**/*.spec.js' ],
    browser: {
      enabled: true,
      headless: true,
      provider: playwright(),
      instances: [ { browser: 'chromium' } ],
      screenshotFailures: false,

      // a desktop window (the default is a phone): popup menus open where they are asked to
      viewport: { width: 1280, height: 900 }
    },

    // the library logs a lot in development mode: keep only warnings and errors
    onConsoleLog: (log, type) => type !== 'stdout'
  }
});
