# wizardblades

Website for Wizard Blades Secret Society of Magickal Nerds.

## How it fits together

- **Static site on GitHub Pages**, served from `main`. A private staging copy runs on Cloudflare Pages from `staging` (see `docs/staging.md`). No build step: plain HTML, CSS and JavaScript modules.
  - `index.html` is the threshold (front page: card or Spell of Return). `card/` is the card gate. `play/` is the game. `js/art.js` draws everything on a canvas in code.
- **Supabase** holds the world. Tables live in a private `wb` schema; the browser can only call the `wb_*` functions in `supabase/migrations/`, and those check the player's Spell of Return.
  - Push to `staging` → the staging project gets the migrations. Merge to `main` → production gets them.
  - `docs/db/` is the database as it is now (every function, table and config value), written from the migrations by `npm run schema`. Read it there; change it with a new migration.
- **Connection details** are sealed with the card (`js/sealed.js`, made by `tools/seal.mjs`). Publishable keys only, never the secret key.

## Try it locally

```
python3 tools/serve.py 8000   # like http.server, but tells the browser not to cache
```

Then open http://localhost:8000/. On your own machine the site uses the staging database (`?db=prod` for prod). wizardblades.com always uses prod and the staging copy always uses staging.

## Tests

Every pull request runs the whole suite in GitHub Actions (`.github/workflows/tests.yml`),
and `main` only accepts merges when it passes. The files are dealt out over eight machines
(`tests/stack/shards.mjs`), and the last job, "Tests", passes only when all eight did. Files that already passed in the last
week, unchanged, are not tested again. "Run workflow" on the Actions page tests them anyway.

- `tests/api/`: every database function, called through the API like the site does
  (joining, plots, the Notice Board and word screen, email and lost spells, rate limits, security).
- `tests/e2e/`: Playwright in a real browser, on a desktop and a phone screen
  (threshold, card gate, wizard maker, placing a tower, the board, settings, email links, layout).
- `tests/stack/up.mjs` builds a fresh database from `supabase/migrations`, runs PostgREST
  (what Supabase uses) and serves the site, all on http://localhost:4173/?db=local.

Run them on a Mac:

```
brew install postgresql@16 && brew services start postgresql@16
npm install && npx playwright install chromium
TEST_DATABASE_URL=postgres://$USER@localhost:5432/postgres POSTGREST_BIN=$(brew --prefix)/bin/postgrest npm test
```

(`brew install postgrest` for the last line; on Linux the stack downloads PostgREST itself.)
`SHARD=3/8 npx playwright test` runs the third machine's share. After a full `npm test`,
`npm run timings` saves how long each file took, so CI's eight shares stay even.
`npm run stack` starts the same stack by hand, for poking at the game with a fresh database.

The tests use their own made-up card (`tests/stack/testcard.mjs`), never the real one.

## Handy SQL (Supabase SQL editor)

```sql
-- add a word to the filter
select wb.block_word('someword');
-- un-hide a flagged post
update wb.posts set hidden = false, flags = 0 where id = 123;
-- tune Tea: cups per worker and per floor, the mood edges, accidents, apprentices going off for tea
update wb.config set value = jsonb_set(value, '{teacups,chaos}', '8') where key = 'econ';
-- move the solstice door (no new wizards before it)
update wb.config set value = '"2026-12-21T20:50:00Z"' where key = 'doors_open_at';
```

## Email (crow post)

Game emails go into `wb.outbox`. The `send-mail` Edge Function (supabase/functions/send-mail)
takes up to 20 at a time and sends them through Resend, staying under the free 100/day cap.
`.github/workflows/crows.yml` calls it on both projects every 15 minutes, which also keeps the
free projects awake. Until `resend_api_key` is set in the project's Edge Function secrets, mail
just waits in the queue. Failed sends retry up to 5 times; see `select * from wb.outbox where sent_at is null`.

Automated mail (Big Bad alerts, paper dragon notes) waits in `wb.mailbag` instead. Each crow run calls
`wb.build_digests()` first, which gives each wizard at most one bundled `digest` email per Pacific day,
sent 7 AM to 10:59 PM unless it carries a one-hour Big Bad warning. Mail a wizard asks for (confirm, Spell of Return) skips the bag.
