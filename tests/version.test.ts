import { describe, expect, it } from 'vitest';
import { VERSION, checkLatest, describeVersion } from '../src/version';

const reply = (body: unknown, ok = true): typeof fetch => (async () => ({ ok, json: async () => body }) as Response) as typeof fetch;

describe('version check', () => {
  it('describes the running version', () => {
    expect(describeVersion()).toMatch(/^v\d+\.\d+\.\d+ \u00b7 build /);
  });
  it('knows when it is up to date, outdated or offline', async () => {
    expect(await checkLatest(reply({ version: VERSION, build: 'abc1234' }))).toEqual({ state: 'latest' });
    expect(await checkLatest(reply({ version: '99.0.0', build: 'abc1234' }))).toEqual({ state: 'update', version: '99.0.0' });
    expect(await checkLatest(reply({}, false))).toEqual({ state: 'unknown' });
    expect(await checkLatest((async () => { throw new Error('offline'); }) as typeof fetch)).toEqual({ state: 'unknown' });
  });
});
