import { defineConfig } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';

// The tests run in a real browser (headless Chromium): archimate-js renders SVG
export default defineConfig({
  test: {
    include: [ 'test/spec/**/*.spec.js' ],
    browser: {
      enabled: true,
      headless: true,
      provider: playwright(),
      instances: [ { browser: 'chromium' } ],
      screenshotFailures: false
    },

    // the library logs a lot in development mode: keep only warnings and errors
    onConsoleLog: (log, type) => type !== 'stdout'
  }
});
