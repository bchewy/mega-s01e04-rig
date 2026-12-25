export type Status = 'ok' | 'retry' | 'fail';

export type DigestRow = {
  job: string;
  owner: string | null;
  runs: number;
  retries: number;
  lastStatus: Status;
  lastError: string | null;
  firstAt: string;
  lastAt: string;
  hadFailure: boolean;
};

export type NightDigest = {
  rows: DigestRow[];
  badLines: number;
  counts: Record<Status, number>;
};

// A missing night returns null. An empty log returns a digest with no rows.
export type ReadNight = (runsDir: string, night: string) => NightDigest | null;
