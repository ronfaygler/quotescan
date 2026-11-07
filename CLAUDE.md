# QuoteScan

Next.js (App Router) + TypeScript lead-capture survey app. See `plan.md` for product context.

## Testing

- Test runner: **Vitest** (`vitest.config.ts`), with `@testing-library/react` + `@testing-library/user-event` for components, and jsdom as the environment.
- Commands:
  - `npm test` — run the suite once
  - `npm run test:watch` — watch mode
  - `npm run test:coverage` — run with coverage (v8 provider)
- Test files live next to the source file they cover (e.g. `lib/format-email.ts` → `lib/format-email.test.ts`).
- Mock external calls at the boundary: `fetch` for the NHTSA VIN API and the client-side submit call, the `resend` module for the API route, `next/navigation` for server components.
- Form inputs must keep `<label htmlFor>`/`id` pairs (or wrap the input) so `getByLabelText` and screen readers both work — don't reintroduce unassociated labels.

## Workflow: TDD from now on

For all new features and bug fixes in this project, follow test-driven development:

1. Write a failing test that expresses the desired behavior first.
2. Run it and confirm it fails for the expected reason.
3. Write the minimum code to make it pass.
4. Refactor with the tests green.
5. Only then move to the next behavior.

Don't write implementation code ahead of its test. This applies even to small changes — a one-line fix still gets a test written first when practical (e.g. a bug fix should start with a test that reproduces the bug).

## Workflow: commit & push reminder

At the end of every finished task (tests green, change verified), remind the user to **commit and push**, and offer to do it. Don't commit or push without the user's go-ahead. If uncommitted work from earlier tasks is still piling up, say so.

**Pushing to `master` deploys to production.** Cloudflare Workers Builds is connected to the GitHub repo and auto-deploys `pointerinsuranceagents.com` on every push, so treat a push as a release: make sure the unit tests, the e2e suite and `npm run build:vinext` pass first.

Cloudflare installs with `npm clean-install` using **npm 10.9.2**, which is stricter than the local npm 11: it rejects peer-dependency conflicts, and it rejects a lockfile that's missing platform-specific optional packages (e.g. `@emnapi/*`), which npm 11 on Windows silently drops. So:
- After any dependency change, run `npm run check:lockfile` (an npm 10.9.2 `ci --dry-run`, ~5s, doesn't touch `node_modules`) before pushing. If it reports `Missing: ... from lock file`, repair with `npx -y npm@10.9.2 install --package-lock-only --ignore-scripts`.
- `react-server-dom-webpack` must stay on exactly the same version as `react`/`react-dom`; bump all three together.
