import { defineConfig } from 'vite';

// The example page (`npm start`): archimate-js on its own, from its sources
export default defineConfig({
  server: {
    port: 5174,
    open: '/example/index.html'
  },
  optimizeDeps: {
    entries: [ 'example/index.html' ]
  }
});
