declare const __APP_VERSION__: string;
declare const __APP_BUILD__: string;
declare const __APP_BUILT__: string;

export const VERSION = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0.0.0';
export const BUILD = typeof __APP_BUILD__ === 'string' ? __APP_BUILD__ : 'dev';
export const BUILT = typeof __APP_BUILT__ === 'string' ? __APP_BUILT__ : '';
/** Where the newest published build describes itself (GitHub Pages, sends CORS headers). */
export const LATEST_URL = 'https://snakewitz.github.io/bolt-and-byte/version.json';

export type UpdateStatus = { state: 'latest' } | { state: 'update'; version: string } | { state: 'unknown' };

export function describeVersion(): string {
  return `v${VERSION} \u00b7 build ${BUILD}${BUILT ? ` \u00b7 ${BUILT}` : ''}`;
}

/** Asks the website for the newest version. Never throws. */
export async function checkLatest(fetchFn: typeof fetch = fetch): Promise<UpdateStatus> {
  try {
    const res = await fetchFn(`${LATEST_URL}?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return { state: 'unknown' };
    const j = (await res.json()) as { version?: string; build?: string };
    if (!j.version) return { state: 'unknown' };
    if (BUILD === 'dev') return j.version === VERSION ? { state: 'latest' } : { state: 'update', version: j.version };
    return j.build === BUILD && j.version === VERSION ? { state: 'latest' } : { state: 'update', version: j.version };
  } catch {
    return { state: 'unknown' };
  }
}
