# rig

The lane's resident service: keeps a heartbeat, serves the status board, reads the night's run
log. Hono + JSX, rendered on the server, Node 22+.

Read first: `docs/vision.md`, `docs/styleguide.md`. Decisions: `docs/adr/`.

## Commands

- `pnpm dev` / `pnpm start`: serves on `PORT` (8787). Needs `.env` (copy `.env.example`).
- `pnpm test`: vitest. `pnpm typecheck`: tsc.

## How work moves here

1. A feature starts as a plan: `plan.md` at the root (one at a time). Finished plans live in
   `docs/plans/done/`.
2. The plan is split into GitHub issues: skill `plan-to-issues` (`.agents/skills/`). A human
   reviews the split before anything is published. GitHub issues out of reach: files in
   `docs/issues/` (ADR 0004).
3. Issues are worked by workers, one issue per worker, each on its own branch or worktree.
   Pick the model per issue: the strongest for logic, a cheaper one for views and tests.
4. A worker closes its issue with a closing comment, exactly this shape:

   ```
   done: <what changed, one line>
   worker: <harness> · <model> · <effort>
   commit: <sha or "none">
   ```

5. An issue is closed only when its "Done when" holds. If it can't hold yet, leave it open and
   say what it waits on.

## Skills

Shared skills live in `.agents/skills/`, one folder each, `SKILL.md` inside. That folder is the
one source for every harness on the team. If yours loads skills from somewhere else, point it
here (a link or a config entry). Don't copy: copies drift.

## Rules

- Never commit `.env`, tokens or previews.
- Don't touch `runs/`: those are real nights, read-only fixtures.
- No client JS (ADR 0001).

## Morning digest handover

The owner approved this issue format. Start each body with `Source: plan.md § <section>`.
Apply the `plan:morning-digest` label and include `Scope`, `Done when` and `Blocked by`.
Use the numbered dependencies from GitHub. Once the shared type contract lands, separate
workers can take the page, JSON route, board links and route tests in parallel.

## Review a public sample with Wrangler

1. Confirm the owner has approved the public upload and replacement. Use only the course
   sample plus its review marker. Keep the page and Worker configuration outside this repo.
2. Save the running digest with `curl --fail --silent --show-error http://localhost:8787/digest/2026-10-28 -o "$PREVIEW_DIR/index.html"`.
   Use a dedicated static Worker with preview URLs disabled and a no-store response.
3. Run `wrangler deploy --config "$PREVIEW_DIR/wrangler.json"` for that isolated Worker.
   Fetch the HTTPS page without credentials and compare its bytes with the saved file.
4. Leave the review issue open until the reviewer confirms they have read the page.
   Keep the marker in place during the wait.
5. Restart rig with `LANE_MARKER` unset. Capture and deploy again with the same configuration.
   Check the same public address for “no marker set” and verify the old marker is gone.
   Only then close cleanup and archive the plan with its issue list.
