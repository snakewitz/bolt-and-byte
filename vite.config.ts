import { defineConfig } from 'vitest/config';

// GitHub Pages serves the game at /bolt-and-byte/ - keep this in sync with the repo name.
// The Windows app (BOLT_TARGET=app, see build-release.bat) loads the files from its own protocol, so paths are relative.
declare const process: { env: Record<string, string | undefined> };
const appBuild = process.env['BOLT_TARGET'] === 'app';

export default defineConfig({
  base: appBuild ? './' : '/bolt-and-byte/',
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
});
