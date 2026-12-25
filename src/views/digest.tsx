import type { NightDigest } from '../digest/types.js';

export function DigestPage({ night, digest }: { night: string; digest: NightDigest }) {
  const { rows, badLines } = digest;
  return (
    <>
      <h1>morning digest</h1>
      <p>
        <time dateTime={night}>{night}</time> · {rows.length} {rows.length === 1 ? 'job' : 'jobs'}
        {badLines > 0 && (
          <span class="warn"> · {badLines} bad {badLines === 1 ? 'line' : 'lines'} skipped</span>
        )}
      </p>
      {rows.length === 0 ? (
        <p class="mute">nothing ran</p>
      ) : (
        <table class="digest" aria-label={`Jobs for ${night}`}>
          <thead>
            <tr>
              <th scope="col">job</th>
              <th scope="col">owner</th>
              <th scope="col">runs</th>
              <th scope="col">retries</th>
              <th scope="col">last status</th>
              <th scope="col">last error</th>
              <th scope="col">first time</th>
              <th scope="col">last time</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr>
                <th scope="row">{row.job}</th>
                <td data-label="owner">{row.owner ?? '—'}</td>
                <td data-label="runs">{row.runs}</td>
                <td data-label="retries" class={row.retries >= 3 ? 'warn' : undefined}>{row.retries}</td>
                <td data-label="last status" class={row.hadFailure ? 'warn' : undefined}>
                  {row.lastStatus}
                  {row.hadFailure && row.lastStatus !== 'fail' && ' (earlier fail)'}
                </td>
                <td data-label="last error">{row.lastError ?? '—'}</td>
                <td data-label="first time"><time dateTime={row.firstAt}>{row.firstAt}</time></td>
                <td data-label="last time"><time dateTime={row.lastAt}>{row.lastAt}</time></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
