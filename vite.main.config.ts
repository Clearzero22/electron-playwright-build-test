import { defineConfig } from 'vite';

// https://vitejs.dev/config
export default defineConfig({
  build: {
    rollupOptions: {
      external: [
        'chromium-bidi',
        /chromium-bidi/,
        /playwright-core/,
      ],
    },
  },
});
