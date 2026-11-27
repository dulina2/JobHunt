import path from 'path';
import tailwindcss from '@tailwindcss/vite';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

export default defineConfig(() => {
  const apiTarget = process.env.VITE_DEV_API_PROXY || 'http://127.0.0.1:4000';

  return {
    root: path.resolve(import.meta.dirname),
    plugins: [vue(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, 'src'),
      },
    },
    build: {
      outDir: path.resolve(import.meta.dirname, '../dist'),
      emptyOutDir: true,
    },
    server: {
      // Proxy /api requests to Express so httpOnly + SameSite cookies work on a single origin in dev
      proxy: {
        '/api': {
          target: apiTarget,
          changeOrigin: true,
          secure: false,
        },
      },
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
