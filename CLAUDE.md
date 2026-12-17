# Working on wizardblades.com

1. Branch from `main` and open a pull request into `main`. Staging is not used until the game has real players.
2. Every feature ships with tests that check that feature. API and database behaviour goes in `tests/api`, and what a player sees goes in `tests/e2e`, which runs on desktop and on a Pixel 7.
3. Set each pull request to auto-merge (squash). It merges once the required "Tests" check passes.
4. The "Tests" check includes a coverage gate, `tests/coverage/check.mjs`. It fails when JavaScript or SQL coverage drops 5 or more points below `tests/coverage/baseline.json`. When coverage goes up, raise the baseline with `npm run coverage -- --update` after a full `npm test`.
5. Run everything locally with `npm test`. Postgres must be running, and `TEST_DATABASE_URL` must point at it.
6. Never commit the real card string, a `secret` key or a `service_role` key.
