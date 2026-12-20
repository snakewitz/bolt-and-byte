import { defineConfig } from 'vitest/config';
import pkg from './package.json' with { type: 'json' };

declare const process: { env: Record<string, string | undefined> };

// GitHub Pages serves the game at /bolt-and-byte/ - keep this in sync with the repo name.
// The Windows app (BOLT_TARGET=app, see build-release.bat) loads the files from its own protocol, so paths are relative.
const appBuild = process.env['BOLT_TARGET'] === 'app';
const build = (process.env['GITHUB_SHA'] ?? 'dev').slice(0, 7);
const built = new Date().toISOString().slice(0, 10);

export default defineConfig({
  base: appBuild ? './' : '/bolt-and-byte/',
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
  define: { __APP_VERSION__: JSON.stringify(pkg.version), __APP_BUILD__: JSON.stringify(build), __APP_BUILT__: JSON.stringify(built) },
  plugins: [
    {
      // version.json lets a running game ask the website which version is the newest.
      name: 'emit-version-json',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version: pkg.version, build, built }) });
      },
    },
  ],
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
});
