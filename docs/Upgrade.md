> Historical reference. For 3.2.0-rc2 start with the [current release guide](platform/Release.md).

# Upgrade to Budget-Panda 3.0.0

Use this guide for portable 2.0.1, 2.0.2 and 2.1.0 installations. The Android 1.2.0 URL launcher loads the updated web UI from your site. The private Worker service follows a separate release process.

## 1. Preserve the existing deployment

Record the current production URL, Vercel deployment ID or Linux release label, project reference and environment settings. Retain the last working build and a restorable project backup. Work in a new extraction directory.

```sh
sha256sum --ignore-missing -c Budget-Panda-3.0.0-SHA256SUMS.txt
unzip Budget-Panda-3.0.0.zip
cd Budget-Panda
```

Browser records belong to one site origin and browser profile. Keep the protocol, hostname, port and profile unchanged. Leave site data intact. Monthly CSV exports omit schedules, account settings and some group details. Preserve the original browser profile as well.

## 2. Choose the database step

**Browser only** requires no database step. The IndexedDB version and store names are unchanged.

**Synced 2.0.2 or 2.1.0** can keep its working database. The setup and migration SQL are unchanged in this web release. Retain the existing public Supabase project settings when rebuilding.

**Synced 2.0.1** requires the update before publishing the frontend. On a staging copy, run the full contents of deploy/upgrade-2.0.2.sql in the dedicated Supabase project SQL Editor. The transaction adds the edit routine, updates guest participant handling and adds a read-only schema check. Confirm readiness with this read-only query. Expect 7.

```sql
select public.hearth_client_status();
```

Once staging tests pass, apply the same script to the backed-up production project and confirm the same result before switching builds. The script can be repeated. If setup fails, keep serving the previous build and check the project and error with your database administrator.

**Older, customized or unknown installations** need a comparison against public/setup.sql on a copy first. The targeted update assumes the 2.0.1 schema. A fresh database uses the full public/setup.sql instead.

<!-- page -->

# Publish and verify the upgrade

## 3. Vercel

Update the source in a preview branch. Keep the full project, including receipt-build.js, receipt-reader.js, vite.config.js, package-lock.json, vercel.json, public/ and src/. Install development dependencies at build time for the local reader. Select Vite, Node 24.x, npm ci, npm run build and output dist. Point previews at staging. Keep the production project URL and publishable key for production builds. Promote through the existing project and domain. Confirm the previous deployment is still eligible for rollback before you switch.

## 4. Linux and Caddy

Use the existing /srv/budget-panda layout. For a synced site, rebuild first using the same two public variables as the existing site. For an unpinned site use the supplied dist/. Record the exact previous label before activation. If the existing site has a different layout, keep the old site available and follow the fresh Linux guide to stage the new one separately.

```sh
previous=$(basename "$(readlink -f /srv/budget-panda/current)")
printf 'Previous release %s\n' "$previous"
sudo python3 deploy/linux/release.py stage bp300 ./dist
sudo python3 deploy/linux/release.py activate bp300
```

Use a new unused label for any rebuilt distribution. Avoid overwriting old assets. For a different root, pass --root with the actual path before each subcommand.

## 5. Acceptance and rollback

For Linux, update the Caddy configuration from this release and validate it before reloading Caddy. The new policy on the hashed scanner worker allows local WebAssembly, while the page keeps its normal script restrictions. Keep the same root and public origin. Confirm that a synthetic receipt displays a proposed total. On Vercel verify the worker response in staging.

Try a test account, a goal and a schedule. Confirm that marking the same installment paid creates just one expense. A previous frontend cannot display new organizer types and may drop a receipt if it edits that entry. During rollback, pause edits to those records and keep their originals. The release drill used an existing ordinary expense. It did not verify downgrading every 3.0-only feature.

Open `?workspace=choose` on staging and try the interactive preview. Check the remembered workspace at the bare site address. On the original domain, compare an existing month, a recurring plan and a group balance. With disposable accounts, sign in and out, edit one test expense, check a member view, download a report and open an assigned guest trip. Validate the nine checks in RELEASE-CHECKS.txt.

For a failed web rollout, restore the prior Vercel deployment with the existing domain, or activate the saved Linux label. Check the previous name in the same shell before running this command.

```sh
sudo python3 deploy/linux/release.py activate "$previous"
```

The previous client keeps its original status probes. Keep the compatible SQL update installed during web rollback. Check the ledger after rollback and reconcile the source branch. Database restoration is a separate recovery decision because a snapshot may omit newer entries. Never clear site data as part of rollback.
