import { defineConfig } from 'vite';

// https://vitejs.dev/config
export default defineConfig({
  build: {
    commonjsOptions: {
      include: [/node_modules/],
      requireReturnsDefault: 'auto',
    },
    rollupOptions: {
      external: [
        'electron',
        'electron-squirrel-startup',
      ],
    },
  },
});
