import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import type { NightDigest } from '../src/digest/types.js';

const night = '2026-11-03';
const first = '2026-11-03T23:26:00+03:00';
const last = '2026-11-04T00:02:00+03:00';
const sync = JSON.stringify({ at: first, job: 'sync', owner: 'east', status: 'ok' });
const backup = JSON.stringify({ at: last, job: 'backup', owner: null, status: 'fail', error: 'disk full' });

describe('morning digest routes', () => {
  let runsDir: string;
  beforeEach(() => {
    runsDir = mkdtempSync(join(tmpdir(), 'rig-digest-'));
  });
  afterEach(() => rmSync(runsDir, { recursive: true, force: true }));

  function requestBoth(log?: string) {
    if (log !== undefined) writeFileSync(join(runsDir, `${night}.jsonl`), log);
    const app = createApp({ adapter: 'shim', installed: first, beatEverySeconds: 60, runsDir });
    return Promise.all([app.request(`/digest/${night}`), app.request(`/api/digest/${night}`)]);
  }

  async function readBoth(log: string) {
    const [page, api] = await requestBoth(log);
    expect([page.status, api.status]).toEqual([200, 200]);
    expect(page.headers.get('content-type')).toContain('text/html');
    expect(api.headers.get('content-type')).toContain('application/json');
    const html = await page.text();
    const digest = (await api.json()) as NightDigest;
    const jobs = Array.from(html.matchAll(/<th\b[^>]*scope="row"[^>]*>(.*?)<\/th>/gs),
      ([, cell]) => cell.replace(/<[^>]*>/g, '').trim());
    expect(jobs).toEqual(digest.rows.map((row) => row.job));
    return { html, digest };
  }

  it('sorts the same jobs on both routes and preserves unowned failures and offsets', async () => {
    const { html, digest } = await readBoth([sync, backup].join('\n'));
    expect(digest.rows.map((row) => row.job)).toEqual(['backup', 'sync']);
    expect(digest.rows[0]).toMatchObject({ owner: null, lastStatus: 'fail', lastError: 'disk full' });
    expect(digest.badLines).toBe(0);
    expect(html).toContain('—');
    expect(html).toContain('disk full');
    expect(html).toContain(first);
    expect(html).toContain(last);
  });

  it('returns 404 from both routes when the file is missing', async () => {
    const [page, api] = await requestBoth();
    expect([page.status, api.status]).toEqual([404, 404]);
  });

  it('distinguishes an empty file from a missing night', async () => {
    const { html, digest } = await readBoth('');
    expect(html).toContain('nothing ran');
    expect(digest).toMatchObject({ rows: [], badLines: 0, counts: { ok: 0, retry: 0, fail: 0 } });
  });

  it('keeps jobs on both sides of a malformed line and reports the loss', async () => {
    const { html, digest } = await readBoth([sync, '{"at":', backup, ''].join('\n'));
    expect(html).toContain('1 bad line');
    expect(digest.badLines).toBe(1);
    expect(digest.rows.map((row) => row.job)).toEqual(['backup', 'sync']);
    expect(digest.counts).toEqual({ ok: 1, retry: 0, fail: 1 });
  });
});
