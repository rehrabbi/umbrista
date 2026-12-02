# Runbook: deploying Umbrista

The owner's steps to put Umbrista on Vercel with its database on Neon, check the first preview, and
put things right when a deploy goes wrong. Everything is on free plans: Neon's free plan on the
owner's personal account, and Vercel's Hobby plan.

The code side is done (Task 17's code parts): the functions load as native ES modules, `vercel.json`
sends the security headers, the Content Security Policy and the page rewrites, and CI checks all of
it. What is left needs the owner's accounts, and nobody else does it.

**Secrets never appear on screen, in a chat, in a commit or in a file in this repository.** Each one
goes from the command that makes it to the clipboard, and from the clipboard into the one field that
needs it. Angle brackets (`<like this>`) are placeholders, never values. If a secret is ever pasted
somewhere it should not be, make a new one and replace it everywhere.

## 0. Before you start

- Node 24 and the repository cloned, with `npm ci` done.
- PowerShell or Windows Terminal (not Git Bash) for the commands below. `npm run create-staff` asks
  for a password hidden, and Git Bash under mintty cannot (see `docs/PROJECT-STATE.md`, section 5).
- `develop` is green in CI, and the release to `main` is decided (section 6 of
  `docs/PROJECT-STATE.md`). Vercel builds previews from any branch; production is `main` only.

### Making a secret without printing it

This makes 32 random bytes as 64 hex characters and puts them on the clipboard. Nothing is shown.

```powershell
node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('hex'))" | Set-Clipboard
```

Paste it where it goes at once, then clear the clipboard:

```powershell
Set-Clipboard -Value ' '
```

## 1. The database (Neon)

1. Sign in to Neon with the owner's personal account and create a project on the free plan, in the
   region nearest the owner. Postgres 17, as in development and CI.
2. From the project's connection details, take two connection strings for the owner role Neon
   created (the database's owner):
   - the **direct** one (the host name without `-pooler`), for migrations and the scripts below.
     The migrations hold an advisory lock for the whole run, which needs one real session, so they
     must not go through the pooler;
   - you will need the **pooled** host name (with `-pooler`) later, for the functions.
3. Put the direct owner string in your local `.env` as `MIGRATE_DATABASE_URL` (copy
   `.env.example` to `.env` first if there is none). `.env` is git-ignored; check `git status` shows
   it nowhere.
4. Apply the schema, as the owner role:

   ```powershell
   npm run migrate
   ```

   This creates the tables, the `demo` schema and the two roles the functions use, `umbrista_app`
   and `umbrista_demo`, **without passwords**. Migrations are forward-only: never edit or delete one
   that has run here.
5. Give each role its own password, one at a time. For `umbrista_app`:

   ```powershell
   $password = node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('hex'))"
   "ALTER ROLE umbrista_app WITH PASSWORD '$password';" | Set-Clipboard
   ```

   Paste and run that statement as the owner role in Neon's SQL editor. If the editor keeps a
   history of queries, delete that entry. (With `psql` installed, `\password umbrista_app` while
   connected as the owner does the same and never shows the password.) Then build the role's pooled
   connection string from the pooled host and your database's name, still without printing it:

   ```powershell
   "postgresql://umbrista_app:$password@<pooled host>/<database>?sslmode=require" | Set-Clipboard
   ```

   That is `DATABASE_URL` (section 2). Paste it into Vercel straight away, then
   `Remove-Variable password` and clear the clipboard. Do the same for `umbrista_demo`, whose pooled
   string is `DEMO_DATABASE_URL`.

   The two roles must have different passwords. If a connection is refused, compare the string's
   other parameters with the one Neon shows for the owner role.

## 2. The project (Vercel)

1. Sign in to Vercel and add a new project from the GitHub repository `rehrabbi/umbrista` (Hobby
   plan). Name the project `umbrista`, so production is `https://umbrista.vercel.app`, or the
   closest free name Vercel offers.
2. Build settings: framework preset **Vite**, build command `npm run build`, output directory
   `dist`. The Node version comes from `package.json` (`engines`: 24).
3. Settings, Git: set the **production branch to `main`**. Every other branch and every pull request
   gets a preview deployment.
4. Settings, Environment Variables. Add each of these for **Production** and **Preview**, marked
   sensitive where Vercel offers it. Names only here; each value comes from the clipboard:

   | Name | Value |
   |---|---|
   | `DATABASE_URL` | `umbrista_app`'s pooled connection string (section 1, step 5) |
   | `DEMO_DATABASE_URL` | `umbrista_demo`'s pooled connection string |
   | `RATE_LIMIT_SECRET` | a new secret (32 characters or more; the one above makes 64) |
   | `CRON_SECRET` | another new secret (16 characters or more). Without it the nightly job refuses every run |

   Previews and production then share the one database, as the plan intends; the staff demo keeps
   reviewers on invented records. A Neon branch for previews is a later option, not a launch step.
5. `.vercelignore` keeps the tests beside the functions out of the deployment, and `vercel.json`
   carries the headers, the rewrites and the nightly cron (`/api/cron/nightly`, 04:30 UTC). Neither
   needs anything set in the dashboard.

## 3. Staff accounts and the demo

Both run from your machine against Neon, with `.env` from section 1.

1. Add the first staff account, as the owner role (from PowerShell or Windows Terminal; it asks for
   the password twice, hidden, at least 12 characters):

   ```powershell
   npm run create-staff -- --email <address> --name "<name>"
   ```

   There is no sign-up page; this is the only way in.
2. Seed the staff demo once. Put `umbrista_demo`'s pooled string in `.env` as `DEMO_DATABASE_URL`
   for this run, then:

   ```powershell
   npm run seed-demo
   ```

   It prints only how many records it wrote. (Starting the demo on the staff page also seeds it when
   it is not current, so this only saves the first visitor the wait.)
3. Remove the role strings from `.env` again if you do not need them locally. The owner string can
   stay for the next migration, or go too; it lives in Neon either way.

## 4. Checking a preview

Open a pull request (or push a branch) and wait for Vercel's preview link on the pull request.
Previews sit behind Vercel's own sign-in by default, so the browser checks work as they are; for
`curl`, use the production address once it exists (section 5), or check the same headers in the
browser's developer tools (Network, the page's own request, Response Headers). In PowerShell, type
`curl.exe`: plain `curl` there is a different command with other flags.

1. **Headers on every route.** `curl.exe -sI https://<site>/`, then `/menu`, `/staff` and
   `/api/staff/me`. Each answer carries:
   - `content-security-policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; worker-src 'self' blob:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'`
   - `strict-transport-security: max-age=63072000; includeSubDomains; preload`
   - `x-content-type-options: nosniff`, `referrer-policy: strict-origin-when-cross-origin`,
     `x-frame-options: DENY`, `cross-origin-opener-policy: same-origin`, and a
     `permissions-policy` that denies camera, microphone, geolocation, payment and usb;
   - on `/staff` and `/api/staff/me` also `x-robots-tag: noindex`; on `/api/staff/me`
     `cache-control: no-store` and status 401 (no session).
2. **Only the listed methods.** `curl.exe -s -o NUL -w "%{http_code}\n" -X PUT https://<site>/api/orders`
   answers `405` (and `curl.exe -s -D - -o NUL -X DELETE https://<site>/api/staff/me` shows `allow: GET`).
3. **No Content Security Policy errors.** Open `/`, `/menu`, `/brew`, `/visit`, `/reserve` and
   `/staff` with the browser's console open: nothing is refused.
4. **The forms, end to end.** Reserve a table, order ahead and join the list. Each ends on its
   confirmation, with the note that Umbrista is a design project.
5. **The staff demo.** On `/staff`, "Try the staff view": the invented records show, a demo
   reservation can be seated, and "Leave the demo" ends it.
6. **A real sign-in (gate (f)).** Sign in with the account from section 3, seat the reservation
   you made in step 4, and sign out. This proves the staff functions accept the preview's own
   origin.

## 5. Going live

1. **The privacy notice's lede (gate (c)).** Before the first production deploy, a small pull
   request changes the privacy notice's "Once the forms are live…" lede, and the sentence "once
   those features are live", to say the forms are live, with their test.
2. Release `develop` to `main` through a pull request (the owner's checkpoint). Vercel deploys
   `main` to production.
3. Repeat section 4's checks on the production address, with `curl` this time.
4. **The nightly job (gates (b) and (d)).** Crons run on production deployments only. In the
   project, Settings, Cron Jobs: `/api/cron/nightly` is listed, and after the first night its log
   shows a run answered `204`. A `401` means `CRON_SECRET` is missing or wrong; a `500` means one
   half failed, and the function's log says which, by kind only. Until one run is confirmed, the
   privacy notice's retention promises depend on it.

## 6. When a deploy goes wrong

- **Roll back the code**: in Vercel, Deployments, open the last good production deployment and use
  Instant Rollback (or promote it). The site is back in seconds; nothing is rebuilt.
- **The database does not roll back.** Migrations are forward-only. A rolled-back deployment runs
  against the newest schema, so every migration must keep the previous release working (add
  columns and tables; never drop or rename what the live code still uses). Mend a bad migration
  with a new one, never by editing or deleting the old.
- **A leaked secret**: make a new one, replace it in Vercel (and in Neon, for a role password:
  `ALTER ROLE ... PASSWORD`, as in section 1), and redeploy so the functions read it.
- **Functions failing**: the function logs in Vercel name the error's kind and code only, never the
  request. `ERR_MODULE_NOT_FOUND` there means a relative import lost its `.js` extension; CI's
  `npm run check:functions` should have caught it first.

## 7. Data requests

People ask to see or delete their data only through the repository's "Data request" issue
template, never by a published email address, and put no personal details in the issue (the
privacy notice and `SECURITY.md` say so). The owner then:

1. answers in the issue and arranges a private way to get in touch, as the template promises;
2. confirms there, another way, that the records are the person's own before anything is shown or
   deleted (the privacy notice promises this too);
3. finds the records and shows or deletes them as the owner role in Neon's SQL editor;
4. closes the issue saying it is done, without naming anyone or quoting any record.

Reservations and orders go 30 nights after their night anyway; sign-ups stay until someone asks.
