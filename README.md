# wizardblades

Website for Wizard Blades Secret Society of Magickal Nerds.

## How it fits together

- **Static site on GitHub Pages**, served from `main`. No build step: plain HTML, CSS and JavaScript modules.
  - `index.html` is the card gate. `play/` is the game. `js/art.js` draws everything on a canvas in code.
- **Supabase** holds the world. Tables live in a private `wb` schema; the browser can only call the `wb_*` functions in `supabase/migrations/`, and those check the player's Spell of Return.
  - Push to `staging` → the staging project gets the migrations. Merge to `main` → production gets them.
- **Connection details** are sealed with the card (`js/sealed.js`, made by `tools/seal.mjs`). Publishable keys only, never the secret key.

## Try it locally

```
python3 -m http.server 8000
```

Then open http://localhost:8000/?db=staging to use the staging database.

## Handy SQL (Supabase SQL editor)

```sql
-- add a word to the filter
select wb.block_word('someword');
-- un-hide a flagged post
update wb.posts set hidden = false, flags = 0 where id = 123;
-- change the launch time
update wb.config set value = '"2027-01-01T08:00:00Z"' where key = 'launch_at';
```

## Email (owl post)

Game emails go into `wb.outbox`. The `send-mail` Edge Function (supabase/functions/send-mail)
takes up to 20 at a time and sends them through Resend, staying under the free 100/day cap.
`.github/workflows/owls.yml` calls it on both projects every 15 minutes, which also keeps the
free projects awake. Until `RESEND_API_KEY` is set in the project's Edge Function secrets, mail
just waits in the queue. Failed sends retry up to 5 times; see `select * from wb.outbox where sent_at is null`.
