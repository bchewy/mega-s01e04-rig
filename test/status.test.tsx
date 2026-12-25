import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

const config = { adapter: 'shim', installed: '2026-10-29T14:06:00+01:00', beatEverySeconds: 60, runsDir: 'runs' };

describe('status board', () => {
  it('shows the lane banner and the nights on disk', async () => {
    process.env.LANE_MARKER = 'TEST-MARKER';
    const res = await createApp(config).request('/');
    const html = await res.text();
    expect(res.status).toBe(200);
    expect(html).toContain('TEST-MARKER');
    expect(html).toContain('2026-10-28');
  });

  it('links the newest night first and counts events, including recovered retries', async () => {
    const app = createApp(config);
    const html = await (await app.request('/')).text();
    const links = [...html.matchAll(/<a href="(\/digest\/[^"]+)">[^<]+<\/a>(.*?)<\/li>/g)];
    expect(links.map((link) => link[1])).toEqual(['/digest/2026-10-28', '/digest/2026-10-27']);
    expect(links[0][2]).toContain('ok 10 / retry 4 / fail 1');
    expect(links[1][2]).toContain('ok 7 / retry 0 / fail 0');
    for (const [, href] of links) {
      expect((await app.request(href)).status).toBe(200);
    }
  });

  it('health answers with the lane id', async () => {
    const res = await createApp(config).request('/health');
    expect(await res.json()).toEqual({ ok: true, lane: 'lane-07' });
  });
});
