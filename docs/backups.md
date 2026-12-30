# Backups and restoring

`.github/workflows/backup.yml` dumps the live database (schemas `wb` and `public`) once a day,
encrypts it with `BACKUP_PASSPHRASE` and keeps it for 30 days as an artifact of that run
(Actions → Database backup → a run → Artifacts). GitHub often starts it hours late.

## Restoring

Restore into an empty Supabase project, never over the live one. `NEW_DB_URL` is that project's
Session pooler address (Connect → Session pooler). Use `psql` 17 or newer.

1. Unzip the artifact, then open the backup:

   ```sh
   gpg -d wb-prod-<date>.sql.gz.gpg | gunzip > dump.sql
   ```

2. Load it, with `pgcrypto` in place first (two tables need it):

   ```sh
   psql "$NEW_DB_URL" -c 'create extension if not exists pgcrypto schema extensions'
   psql "$NEW_DB_URL" -f dump.sql
   ```

   `schema "public" already exists` is expected. Look into any other error.

3. **Put the locks back, whatever the backup's age:**

   ```sh
   psql "$NEW_DB_URL" -v ON_ERROR_STOP=1 -f tools/restore-locks.sql
   ```

4. Only then point the site at the new database.

## Why the locks need putting back

Six functions are for the server only. One, `wb_outbox_take`, hands out queued emails and their
addresses. Backups made before this note leave all permissions out, so a restore opens the six to
anyone. Newer backups carry the permissions, but a new Supabase project gives its public roles
access to every new function in `public`, and the backup doesn't take that away.

## Not in the backup

The scheduled jobs (search `supabase/migrations/` for `cron.schedule`), the Edge Functions in
`supabase/functions/`, and their secrets. Set those up again by hand.
