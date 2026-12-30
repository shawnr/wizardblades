# Working on wizardblades.com

1. Branch from `staging` and open a pull request into `staging`. Going live is a separate pull request from `staging` into `main`, opened only when Shawn asks. Urgent live fixes go into `main`, then `main` is merged back into `staging`. See `docs/staging.md`.
2. Every feature ships with tests that check that feature. API and database behaviour goes in `tests/api`, and what a player sees goes in `tests/e2e`, which runs on desktop and on a Pixel 7.
3. Set each pull request to auto-merge (squash). It merges once the required "Tests" check passes. Promotions from `staging` into `main` use a merge commit, not squash, so the two branches keep one history.
4. The "Tests" check includes a coverage gate, `tests/coverage/check.mjs`. It fails when JavaScript or SQL coverage drops 5 or more points below `tests/coverage/baseline.json`. When coverage goes up, raise the baseline with `npm run coverage -- --update` after a full `npm test`. CI splits the files over eight machines (`tests/stack/shards.mjs`), so a test file must never depend on another one having run first.
5. Run everything locally with `npm test`. Postgres must be running, and `TEST_DATABASE_URL` must point at it.
6. Never commit the real card string, a `secret` key or a `service_role` key.
7. `docs/db/` is the database as it is now: every function's live definition, every table, and `wb.config` (the `econ` numbers). Read it instead of hunting through old migrations. A change is a new migration (copy the function from `docs/db/functions/`), then `npm run schema` and commit both. `tests/api/schema.spec.js` fails when `docs/db/` is stale.
8. Migration numbers are never reused, and a migration must not carry the test-only `SET wb.coverage` line (it breaks the prod deploy).
9. Play-screen code shares mutable state through `S` in `js/play/state.js`. Never read another play module's `let` at the top level of a module (the imports are circular).
10. The service worker's offline list (`SHELL` in `sw.js`) must name every module, stylesheet and art sheet the pages load; bump `CACHE` when it changes. `tests/api/shell.spec.js` checks the list.
11. Game numbers live in one place: `wb.config` `econ`. When the screen prints a number (a cost, a threshold, a bonus), send it from the server (`wb.rules()` in every tower answer is the place for rules) and read it in the client. Never type the same number into `js/`.
