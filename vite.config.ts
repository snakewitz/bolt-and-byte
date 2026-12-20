import { defineConfig } from 'vitest/config';

// GitHub Pages serves the game at /bolt-and-byte/ - keep this in sync with the repo name.
export default defineConfig({
  base: '/bolt-and-byte/',
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
});
