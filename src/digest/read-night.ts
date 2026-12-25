import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { DigestRow, ReadNight, Status } from './types.js';

type Run = {
  at: string;
  job: string;
  owner: string | null;
  status: Status;
  error?: string;
};

function parseRun(line: string): Run | null {
  let value: unknown;
  try {
    value = JSON.parse(line);
  } catch {
    return null;
  }
  if (!value || typeof value !== 'object') return null;
  const { at, job, owner, status, error } = value as Record<string, unknown>;
  if (
    typeof at !== 'string' || !Number.isFinite(Date.parse(at)) ||
    typeof job !== 'string' || !job.trim() ||
    (owner !== null && typeof owner !== 'string') ||
    (status !== 'ok' && status !== 'retry' && status !== 'fail') ||
    (error !== undefined && typeof error !== 'string')
  ) return null;
  return { at, job, owner, status, error };
}

export const readNight: ReadNight = (runsDir, night) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(night)) return null;
  let contents: string;
  try {
    contents = readFileSync(join(runsDir, `${night}.jsonl`), 'utf8');
  } catch (err) {
    if (err instanceof Error && 'code' in err && err.code === 'ENOENT') return null;
    throw err;
  }

  const jobs = new Map<string, { row: DigestRow; lastErrorAt: number }>();
  const counts = { ok: 0, retry: 0, fail: 0 };
  let badLines = 0;
  const lines = contents.split(/\r?\n/);
  if (lines.at(-1) === '') lines.pop();

  for (const line of lines) {
    const run = parseRun(line);
    if (!run) {
      badLines++;
      continue;
    }
    const { job, at, owner, status, error } = run;
    counts[status]++;
    let entry = jobs.get(job);
    if (!entry) {
      entry = {
        row: {
          job, owner, runs: 0, retries: 0, lastStatus: status, lastError: null,
          firstAt: at, lastAt: at, hadFailure: false,
        },
        lastErrorAt: -Infinity,
      };
      jobs.set(job, entry);
    }

    // Compare instants, but preserve the offsets as logged. A recovery keeps the last error.
    const time = Date.parse(at);
    const { row } = entry;
    row.runs++;
    if (status === 'retry') row.retries++;
    if (status === 'fail') row.hadFailure = true;
    if (time < Date.parse(row.firstAt)) row.firstAt = at;
    if (time >= Date.parse(row.lastAt)) {
      row.lastAt = at;
      row.lastStatus = status;
      row.owner = owner;
    }
    if (error !== undefined && time >= entry.lastErrorAt) {
      row.lastError = error;
      entry.lastErrorAt = time;
    }
  }

  const rows = Array.from(jobs.values(), ({ row }) => row);
  rows.sort((a, b) => a.job.localeCompare(b.job));
  return { rows, badLines, counts };
};
