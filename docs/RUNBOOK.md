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
- `psql`, PostgreSQL's command-line client, to set the roles' passwords (section 1). On Windows the
  PostgreSQL installer can install the command-line tools alone; `psql --version` confirms it. The
  installer does not put it on `PATH`: if `psql` is not found, call it by its full path,
  `& 'C:\Program Files\PostgreSQL\17\bin\psql.exe'`, wherever the steps below say `psql`.

### The clipboard

Some secrets have to travel through the clipboard, into Vercel's fields. Windows 11 can keep every copied item in its clipboard history and sync it to other
devices, where clearing the current item does not reach. Before you start:

1. Settings, System, Clipboard: check that **"Share across your devices"** (cloud clipboard sync) is
   **off**. Turn **Clipboard history** off for this session too, if you can.
2. When you have finished each section that copied a secret, clear the current item, then the
   history: press **Win+V** and choose **Clear all**.

   ```powershell
   Set-Clipboard -Value ' '
   ```

### Making a secret without printing it

This makes 32 random bytes as 64 hex characters and puts them on the clipboard. Nothing is shown.

```powershell
node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('hex'))" | Set-Clipboard
```

Paste it where it goes at once, then clear the clipboard and its history as above.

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
5. Give each role its own password. **Neon accepts only a plain password**, which it hashes
   itself: `psql`'s `\password`, which sends a ready-made SCRAM hash, is refused with "Neon only
   supports being given plaintext passwords". So set it with `ALTER ROLE`, over the owner's
   TLS connection, from a variable: the password is never shown, and `psql -c` keeps no query
   history. Do one role at a time, all in one PowerShell window, from the repository's folder. Do
   section 2, steps 1 to 3, first, so the Vercel project exists and each connection string goes
   straight into its field (section 2, step 4). For `umbrista_app`:

   1. Make the password, and read the owner's direct string from `.env` (step 3), with nothing
      shown:

      ```powershell
      $password = node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('hex'))"
      $owner = (Select-String -Path .env -Pattern '^MIGRATE_DATABASE_URL=(.+)$').Matches[0].Groups[1].Value
      ```

   2. Set it. The password is hex, so it needs no escaping inside the quotes:

      ```powershell
      psql $owner -q -c "ALTER ROLE umbrista_app PASSWORD '$password'"
      ```

   3. Build the role's pooled connection string, still without printing it. The pooled host is the
      direct one with `-pooler` added to its first label (`ep-name-123.region.aws.neon.tech`
      becomes `ep-name-123-pooler.region.aws.neon.tech`); the database is the path of the owner's
      string (Neon's default is `neondb`). Then check that it signs in: this prints only the role's
      name.

      ```powershell
      $url = "postgresql://umbrista_app:$password@<pooled host>/<database>?sslmode=require"
      psql $url -tAc 'select current_user'
      ```

   4. Put it on the clipboard and paste it into Vercel as `DATABASE_URL` (section 2, step 4):

      ```powershell
      $url | Set-Clipboard
      ```

   5. `Remove-Variable password, owner, url`, then clear the clipboard and its history (section 0).

   Then the same for `umbrista_demo`, with one difference at step 4: its pooled string is
   `DEMO_DATABASE_URL`, and it goes **both** into Vercel **and** into your local `.env` (replace the
   existing `DEMO_DATABASE_URL=` line, which holds a localhost placeholder from `.env.example`, in
   an editor; do not add a second one), before step 5. Section 3 needs it there to seed the
   demo, and once the variable is removed the password cannot be read back from anywhere: Vercel's
   secret variables are write-only.

   The two roles must have different passwords. If a connection is refused, compare the string's
   other parameters with the one Neon shows for the owner role. A role password that is lost is not
   a problem: set a new one the same way, replace it in Vercel and redeploy (section 6).

## 2. The project (Vercel)

1. Sign in to Vercel and add a new project from the GitHub repository `rehrabbi/umbrista` (Hobby
   plan). Name the project `umbrista`, so production is `https://umbrista.vercel.app`, or the
   closest free name Vercel offers.
2. Build settings: framework preset **Vite** (the import may suggest "Other"; pick Vite), build
   command `npm run build`, output directory `dist`. Then Settings, Build and Deployment, Node.js
   Version: **24.x**. `package.json`'s `engines` (`24.x`) takes precedence anyway, but the setting
   should not disagree with it.
   Settings, Functions, Function Region: the one Vercel region nearest the Neon project, and only
   that one (Hobby allows one). Vercel's default is Washington, D.C. (`iad1`); for a Neon project in
   Singapore (`ap-southeast-1`) choose **Singapore (`sin1`)**, or every query crosses an ocean. A new
   deployment picks the change up.
3. Settings, Git: set the **production branch to `main`**. Every other branch and every pull request
   gets a preview deployment. On the same page, check that **Git Fork Protection** is on, and never
   authorise a deployment for a pull request from a fork: the repository is public, and a preview
   build runs its code with the database strings below, so a fork's code could read every
   reservation, order and sign-up.
4. Settings, Environment Variables. Add each of these as type **Secret** (Vercel's write-only
   kind, the form's default), for the environments in the last column (the form starts on
   Production alone; add Preview from its Environments list). Names only here; each value comes from the clipboard:

   | Name | Value | Environments |
   |---|---|---|
   | `DATABASE_URL` | `umbrista_app`'s pooled connection string (section 1, step 5) | Production and Preview |
   | `DEMO_DATABASE_URL` | `umbrista_demo`'s pooled connection string | Production and Preview |
   | `RATE_LIMIT_SECRET` | a new secret (32 characters or more; the one above makes 64) | Production and Preview |
   | `CRON_SECRET` | another new secret (16 characters or more). Without it the nightly job refuses every run | **Production only**: crons run only on production |

   Previews and production then share the one database, as the plan intends; the staff demo keeps
   reviewers on invented records. A Neon branch for previews is a later option, not a launch step.
   The functions refuse to serve if `DATABASE_URL` is not `umbrista_app`'s string or
   `DEMO_DATABASE_URL` not `umbrista_demo`'s (the owner's, say): every request that needs the
   database (with the demo string, every demo request) is then a generic 500, and the function log
   says `WrongDatabaseRole`. Paste the right string and redeploy.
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

   There is no sign-up page; this is the only way in. Make the password with a password manager's
   generator, never one you thought of: sign-in is rate-limited, but a guessable password still falls.
2. Seed the staff demo once. `.env` already holds `umbrista_demo`'s pooled string as
   `DEMO_DATABASE_URL` (section 1, step 5), so:

   ```powershell
   npm run seed-demo
   ```

   It prints only how many records it wrote. This step is optional: starting the demo on the
   staff page also seeds it when it is not current, so it only saves the first visitor the wait. If
   the string is not in `.env`, skip it rather than resetting the role's password.
3. Delete the `DEMO_DATABASE_URL` value from `.env` again; nothing local needs it. The owner string
   can stay for the next migration, or go too; it lives in Neon either way.

## 4. Checking a preview

Open a pull request (or push a branch) and wait for Vercel's preview link on the pull request.

**Previews sit behind Vercel's own sign-in** (Deployment Protection, on by default), so `curl` gets
Vercel's sign-in answer there, not the site's. The simplest correct way is the browser, signed in
to Vercel: on the preview, open the developer tools and read each answer's headers in Network (the
page's own request, Response Headers), and send the method checks from the Console as below. Run
the same checks with `curl` on the production address after the release (section 5), which is
public. (A protection-bypass secret for automation would also let `curl` through, but it is one
more secret to make and guard, for checks the browser already does.) In PowerShell, type
`curl.exe`: plain `curl` there is a different command with other flags.

1. **Headers on every route.** `/`, `/menu`, `/staff` and `/api/staff/me` (in Network on the
   preview; `curl.exe -sI https://<site>/` and so on on production). Each answer carries:
   - `content-security-policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; worker-src 'self' blob:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'`
   - `strict-transport-security: max-age=63072000; includeSubDomains; preload`
   - `x-content-type-options: nosniff`, `referrer-policy: strict-origin-when-cross-origin`,
     `x-frame-options: DENY`, `cross-origin-opener-policy: same-origin`, and a
     `permissions-policy` that denies camera, microphone, geolocation, payment and usb;
   - on `/staff` and `/api/staff/me` also `x-robots-tag: noindex`; on `/api/staff/me`
     `cache-control: no-store` and status 401 (no session).

   **`/api/staff/me` answering 401 (not 500) is the sign-off for gate (a)**: it is the first time
   a function runs on Vercel's own runtime and compiler, which CI's `npm run check:functions`
   only imitates. A 500 with `ERR_MODULE_NOT_FOUND` in the function's log means the ES module
   loading still fails there (section 6).
2. **Only the listed methods.** In the preview's Console (Chrome may first ask you to type
   `allow pasting`), paste this one line:

   ```js
   for (const [url, method] of [['/api/orders', 'PUT'], ['/api/staff/me', 'DELETE']]) { const r = await fetch(url, { method }); console.log(url, method, r.status, r.headers.get('allow')) }
   ```

   It prints `405 POST` for the orders line and `405 GET` for the staff line. On production:
   `curl.exe -s -o NUL -w "%{http_code}\n" -X PUT https://<site>/api/orders` prints `405`, and
   `curl.exe -s -D - -o NUL -X DELETE https://<site>/api/staff/me` shows `allow: GET`.
3. **A missing file is a 404.** `/assets/does-not-exist.js` (and `/media/does-not-exist.avif`)
   answer 404 with Vercel's own page, not the app's HTML. Vercel sends the header rules on a miss
   too (seen on the first preview), so the 404 carries `/assets/`'s
   `cache-control: public, max-age=86400, stale-while-revalidate=604800`. That day is why the rule
   is not a year: a browser keeps a missing chunk's 404 that long, and after an Instant Rollback
   the chunk exists again.
4. **No Content Security Policy errors.** Open `/`, `/menu`, `/brew`, `/visit`, `/reserve` and
   `/staff` with the browser's console open: nothing is refused.
5. **The forms, end to end.** Reserve a table, order ahead and join the list. Each ends on its
   confirmation, with the note that Umbrista is a design project.
6. **The staff demo.** On `/staff`, "Try the staff view": the invented records show, a demo
   reservation can be seated, and "Leave the demo" ends it. Signed out, `/staff` shows the sign-in
   form and no error box.
7. **A real sign-in (gate (f)).** Sign in with the account from section 3, seat the reservation
   you made in step 5, and sign out. This proves the staff functions accept the preview's own
   origin.
8. **Rate limits cannot be dodged.** Every limit keys on Vercel's `x-real-ip`, which Vercel's edge
   must replace whatever a visitor sends. On the preview, in the Console of a tab already signed in
   to Vercel (Chrome may first ask you to type `allow pasting`), paste this one line. It sends six reservations for tomorrow's night, each with a fresh
   `Idempotency-Key` and a different made-up `x-real-ip`, and prints each status:

   ```js
   for (let n = 1; n <= 6; n++) { const night = new Date(Date.now() + 864e5).toISOString().slice(0, 10); const r = await fetch('/api/reservations', { method: 'POST', headers: { 'content-type': 'application/json', 'idempotency-key': crypto.randomUUID(), 'x-real-ip': `203.0.113.${n}` }, body: JSON.stringify({ night, time: '22:00', party: 2, name: 'Limit Check', phone: '555-0199' }) }); console.log(n, r.status) }
   ```

   The check passes when at least one line prints `429` and every line after the first `429` also
   prints `429`, even though each line claims a different address. Reservations allow 5 an hour a
   visitor, and that count is shared with your real network: the reservation you made in step 5
   counts too, so you may see fewer than five `201`s before the first `429`. That is expected. Six
   `201`s mean the spoofed header got through and every limit can be dodged: that is a launch
   blocker, so stop and do not go live. These are real rows in the database, made with an invented
   name and a fake phone number in the 555-01xx range set aside for fiction, which the demo seed
   also uses. The nightly job deletes them 30 days after that night; or delete them sooner
   as the owner with SQL (`delete from public.reservations where name = 'Limit Check'`). Wait an
   hour before repeating the check, because the limit is already used up.

## 5. Going live

1. **The privacy notice (gate (c)): done.** The notice is in the present tense, because the
   preview already stores real submissions (Task 18's audit-fixes pull request).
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
- **A leaked or lost secret**: make a new one, replace it in Vercel (and in Neon, for a role
  password: `ALTER ROLE` in `psql`, as in section 1, step 5), and redeploy so the functions read it.
  A lost password needs no other repair; nothing else stores it.
- **A staff password or device is compromised.** Connect as the owner (the owner connection, as
  for migrations, section 1) and end that member's sessions at once, so a stolen cookie stops
  working:

  ```sql
  delete from public.sessions where staff_id = (select id from public.staff where lower(email) = lower('<address>'));
  ```

  Then set a new password by removing the account and running `npm run create-staff` again. Removing
  the account deletes its sessions too: `sessions.staff_id` is declared `on delete cascade` in
  `0001_init.sql`, so the delete above is only needed when you keep the account until the new one
  is made. There is no reset script.
- **A flood of requests** (bookings, sign-ins or demo starts from many addresses): turn on Vercel
  Firewall's **Attack Challenge Mode** (Firewall, in the project) until it passes. Visitors then get
  a browser challenge before reaching the site. Turn it off afterwards.
- **Staff get 429 at sign-in** ("Too many tries for now"). Each email address may be tried 20 times
  an hour, from anywhere, whether or not it is a staff member's, so anyone who knows an address can
  keep it locked out. The count resets an hour after the window's first try. Under a sustained
  attack, turn on Attack Challenge Mode (above). To let staff in at once, connect as the owner (as
  for migrations, section 1) and clear the per-account counts:

  ```sql
  delete from public.rate_limits where bucket = 'staff-login-account';
  ```

  This clears every address's count, which is harmless: the rows hold only keyed hashes, and one
  address's own row cannot be picked out without `RATE_LIMIT_SECRET`, which is never typed or
  printed here. The per-network limit (`staff-login`, 10 in 15 minutes) is left as it is.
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
