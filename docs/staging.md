# Staging and going live

There are two copies of the site, each tied to its own database:

| Copy | Address | Served from | Database |
| --- | --- | --- | --- |
| Live | https://wizardblades.com | GitHub Pages, branch `main` | Supabase prod (`tudldkwrrhnklzqufbwk`) |
| Staging | https://wizardblades-staging.pages.dev | Cloudflare Pages, branch `staging` | Supabase staging (`lqfvgakbditnnemczdnn`) |

Each address always uses its own database (`hostEnv` in `js/api.js`); `?db=` only works on
your own machine. The staging copy shows an amber STAGING tab at the top that opens the same
page on the live site, its home-screen app is called "WB Staging" with an amber icon
(`_redirects`, `manifest-staging.webmanifest`, `tools/art/staging_icons.py`), and the founder's
bench has a link to hop between the two.

Staging sits behind a Cloudflare Access sign-in, so only the founder can open it. The staging
database's address is in this public repo, so its own lock is the solstice gate: it stays shut
(`doors_open_at` far in the future), and only the founder's key can make wizards there.

## How a change ships

1. Branch from `staging`, open a pull request into `staging`, and set it to auto-merge. It
   merges when "Tests" passes. Cloudflare redeploys the staging copy in about a minute, and the
   Supabase integration applies new migrations to the staging database.
2. Play it on the staging copy.
3. To go live, open one pull request from `staging` into `main` and merge it (Shawn's call).
   GitHub Pages and the prod database update together. Check the "Supabase Preview" check on
   the new `main` commit.
4. An urgent live fix can go straight into `main`; then open a pull request from `main` into
   `staging` so staging doesn't fall behind.

Tabs left open move on by themselves: `js/play/awake.js` looks at the stamp GitHub Pages puts on
`js/play.js` every ten minutes, and about twenty minutes after a go-live a tab nobody is touching
reloads (never mid-battle or with a half-written notice). Cloudflare stamps files by their contents,
so staging tabs only notice when `js/play.js` itself changed.

## One-time setup (Shawn)

1. **Cloudflare Pages.** Workers & Pages → Create → Pages → Connect to Git → `shawnr/wizardblades`.
   Project name `wizardblades-staging`. Production branch `staging`. Framework preset None, build
   command empty, build output directory `/`. Under the project's Settings → Builds, set preview
   branch deployments to None, so only `staging` is ever published.
2. **Cloudflare Access.** In the Pages project: Settings → General → Access policy → Enable. That
   protects preview addresses. Then Zero Trust → Access → Applications → the one it made → edit
   its domain from `*.wizardblades-staging.pages.dev` to `wizardblades-staging.pages.dev` (also
   keep the `*.` one), with one policy: Allow, Emails, your address. Set the session duration to
   1 month. Zero Trust's free plan covers up to 50 people.
3. **GitHub.** Settings → Branches → Add rule for `staging`: require status check "Tests"
   (same as `main`), so pull requests into it can auto-merge. A protected branch is also never
   deleted after a merge (this repo deletes merged branches), which matters when `staging` is
   the source of a go-live pull request.
4. **Staging database.** After the first deploy of `staging` lands its migrations, run this in the
   staging project's SQL editor, with your founder phrase:

   ```sql
   insert into wb.config (key, value) values ('doors_open_at', '"2999-01-01T00:00:00Z"')
     on conflict (key) do update set value = excluded.value;
   insert into wb.config (key, value) values ('early_hash', to_jsonb(wb.sha('early:' || 'your phrase here')))
     on conflict (key) do update set value = excluded.value;
   ```

   Then open https://wizardblades-staging.pages.dev/?key=your-phrase once on each device.

Mail sent by the staging database links to wizardblades.com, so ignore crows from staging.
