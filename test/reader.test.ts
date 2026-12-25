import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readNight } from '../src/digest/read-night.js';

const night = '2026-10-28';

function readSample(lines: string[]) {
  const dir = mkdtempSync(join(tmpdir(), 'rig-reader-'));
  try {
    writeFileSync(join(dir, `${night}.jsonl`), lines.join('\r\n'));
    return readNight(dir, night);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe('readNight', () => {
  it('keeps all five jobs despite a truncated line and a missing owner', () => {
    const digest = readNight('runs', night);
    expect(digest?.badLines).toBe(1);
    expect(digest?.counts).toEqual({ ok: 10, retry: 4, fail: 1 });
    expect(digest?.rows.map(row => row.job)).toEqual([
      'digest/render', 'fixtures/refresh', 'lane/sync', 'notes/backup', 'rig/rotate-logs',
    ]);
    expect(digest?.rows[0]).toMatchObject({ owner: null, runs: 1, lastError: null });
    expect(digest?.rows[1]).toMatchObject({
      owner: 'rook', runs: 4, retries: 3, lastStatus: 'ok', lastError: 'upstream 503',
      firstAt: '2026-10-29T01:30:00+01:00', lastAt: '2026-10-29T01:37:00+01:00',
      hadFailure: false,
    });
    expect(digest?.rows[3]).toMatchObject({
      lastStatus: 'fail', lastError: 'quota exceeded', hadFailure: true,
    });
  });

  it('orders events by instant and remembers a failure after recovery', () => {
    const job = 'sync';
    const digest = readSample([
      JSON.stringify({ job, at: '2026-10-29T01:45:00+01:00', owner: null, status: 'ok' }),
      JSON.stringify({ job, at: '2026-10-29T00:40:00Z', owner: 'a', status: 'fail', error: 'full' }),
      JSON.stringify({ job, at: '2026-10-29T02:15:00+02:00', owner: 'b', status: 'retry', error: 'busy' }),
      '',
    ]);
    expect(digest?.badLines).toBe(0);
    expect(digest?.rows).toEqual([{
      job, owner: null, runs: 3, retries: 1, lastStatus: 'ok', hadFailure: true,
      firstAt: '2026-10-29T02:15:00+02:00', lastAt: '2026-10-29T01:45:00+01:00',
      lastError: 'full',
    }]);
  });

  it('counts bad syntax and invalid records without dropping the next valid event', () => {
    const run = { job: 'copy', at: '2026-10-28T21:00:00Z', owner: 'a', status: 'ok' };
    const digest = readSample([
      '{', 'null', '', JSON.stringify({ ...run, status: 'unknown' }),
      JSON.stringify({ ...run, at: 'bad' }), JSON.stringify(run),
    ]);
    expect(digest?.badLines).toBe(5);
    expect(digest?.counts).toEqual({ ok: 1, retry: 0, fail: 0 });
    expect(digest?.rows).toHaveLength(1);
  });

  it('distinguishes empty files from missing and unsafe nights', () => {
    expect(readSample([])).toEqual({ rows: [], badLines: 0, counts: { ok: 0, retry: 0, fail: 0 } });
    expect(readNight('runs', '1900-01-01')).toBeNull();
    expect(readNight('runs', '../runs/2026-10-28')).toBeNull();
  });
});
