> Historical reference. For 3.2.0-rc2 start with the [current release guide](platform/Release.md).

# Fresh installation on Vercel
Deploy the web project in the production ZIP. You can track budgets, income, expenses and local group splits with no database or environment variables. Add Supabase when you want shared family accounts, cross-device sync or remote trip guests.

For an existing 2.0.2 or 2.1.0 site, follow [Upgrade](Upgrade.md). For a first visit after installation, choose **Start budgeting** for local storage. The landing page uses sample figures. The new browser budget opens empty.

## 1. Import the project
Use this procedure for a new site. For existing sites see [Upgrade](Upgrade.md). Download the ZIP and checksum file together. Verify the package, extract it, and put the contents of Budget-Panda into a Git repository you control. Include the source, package-lock.json, vercel.json and public/. The APK is installed separately on Android.
```sh
sha256sum --ignore-missing -c Budget-Panda-3.0.0-SHA256SUMS.txt
unzip Budget-Panda-3.0.0.zip
cd Budget-Panda
```
In Vercel, choose **Add New → Project**, select the Git repository and review these settings. If the repo root contains a Budget-Panda subdirectory, select that subdirectory as the Root Directory.
| Setting | Value |
| --- | --- |
| Root Directory | The directory containing package.json and vercel.json |
| Framework Preset | Vite |
| Node.js | 24.x |
| Install Command | npm ci |
| Build Command | npm run build |
| Output Directory | dist |
## 2. Choose storage and deploy
For a **browser budget**, leave the Supabase variables unset and select **Deploy**. Open the stable production URL, choose **Use this browser**, add an expense and reload **Tracker**. Returning to the same origin and profile reopens that budget.
For a **shared family**, configure the project on the next page. You can still choose **Use this browser** on a deployment connected to Supabase. The two workspaces keep separate records.
## 3. Verify the deployment
Open the production domain in a fresh browser profile. Verify the workspace chooser and check that /?workspace=device goes directly to the browser budget. A new profile starts empty. Under the production URL, / and /index.html should send Cache-Control: no-store. The hashed script in the HTML should send Cache-Control: public, max-age=31536000, immutable.
<!-- page -->
# Enable shared accounts on Vercel
## 4. Prepare an optional Supabase backend
Create a dedicated project. Run the complete public/setup.sql from this release in the SQL Editor. In Authentication, enable email/password sign-in and email confirmation. Configure an SMTP sender for invitation, sign-in and recovery emails. Set the production Site URL to your app’s HTTPS origin and allow these callback URLs, using your own domain.
```text
https://budget.example.com/
https://budget.example.com/?area=guest&workspace=cloud
```
## 5. Configure the production build
In Vercel **Project → Settings → Environment Variables**, add each name and value in separate fields. Choose **Production**. These values are public client configuration. Enter the names exactly as shown, with no trailing equals sign in the name field.
| Name | Value |
| --- | --- |
| VITE_SUPABASE_URL | Your HTTPS Supabase project origin |
| VITE_SUPABASE_PUBLISHABLE_KEY | The project’s publishable key, starting sb_publishable_ |
Use the same Supabase project when upgrading an existing family. For a staging or preview environment, set separate values pointing to a dedicated staging project and allow its exact callback URLs. Keep service-role keys, secret keys, database passwords and signing keys out of the Vercel frontend.
Deploy again after changing build variables. Open **Family sign-in** from a new profile and sign in or create a family. Assign a guest email inside **Groups → Manage guest access** and open the sign-in email in the same browser that requested it. Confirm that only its assigned trip opens.
## If family sign-in asks for a connection
Check both variable names, their Production scope, the latest deployment and the domain you opened. Variables take effect on a new build. An unpinned browser can instead use **Connection settings → Verify and continue to sign in**. That choice is saved in that browser. A new profile or private window needs its own connection or a deployment with the public variables configured.
For browser-only use, open /?workspace=device or use /?workspace=choose to select a workspace. Existing local data belongs to the original domain, including protocol and port.
[Vercel Vite](https://vercel.com/docs/frameworks/frontend/vite) · [Build environments](https://vercel.com/docs/deployments/environments) · [Supabase redirects](https://supabase.com/docs/guides/auth/redirect-urls) · [SMTP](https://supabase.com/docs/guides/auth/auth-smtp)


## Receipt reader check

Keep receipt-build.js and receipt-reader.js at the project root with vite.config.js. Use npm ci with development dependencies during the build. Include the full output assets directory. The scanner is an on-demand worker of about 7.9 MB before transfer compression. On staging, open **Add entry → Expense → Receipt** and use a synthetic English receipt. Verify a suggested amount and check that the worker response has its own restrictive policy permitting WebAssembly. Preserve the stricter script policy for the main site. Manual entry is available if the worker cannot run.
