import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const gatewayUrl = process.env.VITE_GATEWAY_URL ?? 'http://localhost:4000';

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    proxy: {
      '/api': {
        target: gatewayUrl,
        changeOrigin: true,
      },
      '/health': {
        target: gatewayUrl,
        changeOrigin: true,
      },
      '/ws': {
        target: gatewayUrl,
        ws: true,
        changeOrigin: true,
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/tests/setup.ts'],
    include: ['src/tests/**/*.test.{ts,tsx}'],
  },
});
