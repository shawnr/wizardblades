# The database as it is now

Written by `tools/schema.mjs` (`npm run schema`) from a fresh database built out of
`supabase/migrations/`. Do not edit these files by hand.

- `functions/<schema>.<name>.sql`: the live definition of every function, with who may call it.
  The browser can call only the `public.wb_*` functions; everything in `wb` is private.
- `tables.sql`: every table with its columns, keys, indexes and triggers.
- `config.json`: `wb.config` as the migrations leave it, including the `econ` numbers that tune
  the game (the card and founder's key hashes are left out).

The migrations are the history and these files are the present. To change the game, add a new
migration (copy the function from here, not from an old migration), then run `npm run schema`
and commit what changed. `tests/api/schema.spec.js` fails when these files are out of date.
