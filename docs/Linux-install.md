> Historical reference. For 3.2.0-rc2 start with the [current release guide](platform/Release.md).

# Fresh installation on Linux
Serve the included web build on Debian 13 with Caddy. A browser budget works immediately. Supabase is optional. These instructions assume a public hostname such as budget.example.com, a systemd host and sudo access.

For an existing 2.0.2 or 2.1.0 site, follow [Upgrade](Upgrade.md). For a first visit after installation, choose **Start budgeting** for local storage. The landing page uses sample figures. The new browser budget opens empty.

## 1. Prepare the host
Point the hostname’s DNS A record at your server. Set an AAAA record only if that IPv6 address also reaches it. Allow incoming TCP ports 80 and 443. Caddy uses the hostname to obtain and renew an HTTPS certificate. If another service already owns these ports, integrate with your existing proxy before starting a second listener.
Place the release ZIP and the supplied Budget-Panda-3.0.0-SHA256SUMS.txt together. The checksum command checks whichever release downloads are present.
```sh
sudo apt update
sudo apt install caddy python3 unzip curl ca-certificates
sha256sum --ignore-missing -c Budget-Panda-3.0.0-SHA256SUMS.txt
unzip Budget-Panda-3.0.0.zip
cd Budget-Panda
```
## 2. Stage the web files
The distribution already contains a compiled site. Node.js is optional for this installation. The helper publishes files under /srv/budget-panda and switches the current symlink atomically. Run these commands from the extracted project directory.
```sh
sudo python3 deploy/linux/release.py stage bp300 ./dist
sudo python3 deploy/linux/release.py activate bp300
sudo install -m 0644 deploy/linux/Caddyfile /etc/caddy/budget-panda.caddy
sudoedit /etc/caddy/budget-panda.caddy
```
Replace budget.example.com on the site-address line with your real hostname, preserving the rest of that line. If you change the root directory, supply the same root to both the release helper and Caddy. Keep releases and shared assets on the same filesystem.
## 3. Enable the site
Open /etc/caddy/Caddyfile with sudoedit. Add the following import at the top level, outside other site blocks. Add it once. Preserve the rest of the Caddy configuration.
```caddy
import /etc/caddy/budget-panda.caddy
```
```sh
sudo caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
sudo systemctl enable --now caddy
sudo systemctl reload caddy
```
<!-- page -->
# Open and verify the Linux site
## 4. Confirm the public address
Replace the hostname below with the one you configured. A successful HTTPS request should return 200, Cache-Control: no-store and X-Frame-Options: DENY. Use a real asset URL from View Page Source to check for the immutable cache header. A request for /package.json should return 404.
```sh
SITE=https://budget.example.com
curl -sSI "$SITE/"
curl -sSI "$SITE/index.html"
curl -s -o /dev/null -w '%{http_code}\n' "$SITE/package.json"
```
Open the site in a normal browser profile. Select **Use this browser**, enter a small expense, and reload. Confirm the entry in **Tracker**. Keep using this exact HTTPS origin and browser profile. Clearing site data erases local records. Private browsing uses temporary storage. Each device has its own browser budget.
## 5. Optional family accounts and trip guests
Create a dedicated Supabase project and run public/setup.sql in its SQL Editor. Enable email sign-in. In Authentication → URL Configuration, set the Site URL to the final HTTPS origin and allow both the root callback and /?area=guest&workspace=cloud there. Configure an SMTP sender and test delivery to a staging family and assigned guest.
For a connection remembered only by one browser, use **Family sign-in → Connection settings → Verify and continue to sign in**. For the same project on all devices, rebuild the source using Node 24 and a project-local .env.local containing the two public values shown below. Use the project URL and a publishable key from Supabase. Keep secret and service-role keys out of the web build.
```dotenv
VITE_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_YOUR_PUBLIC_KEY
```
```sh
npm ci
npm run build
sudo python3 deploy/linux/release.py stage bp300-sync ./dist
sudo python3 deploy/linux/release.py activate bp300-sync
```
## If the page will not open
Check DNS, port reachability and certificate messages with sudo journalctl -u caddy -n 80. For a 403 or missing scripts, check the current symlink, file permissions and shared/assets. For the Android launcher, enter the same trusted HTTPS origin. Plain HTTP on a private LAN offers only the standalone test groups.
[Debian Caddy package](https://packages.debian.org/trixie/caddy) · [Caddy service](https://caddyserver.com/docs/running) · [Automatic HTTPS](https://caddyserver.com/docs/automatic-https) · [Supabase keys](https://supabase.com/docs/guides/getting-started/api-keys)


## Receipt reader check

Keep receipt-build.js and receipt-reader.js at the project root with vite.config.js. Use npm ci with development dependencies during the build. Include the full output assets directory. The scanner is an on-demand worker of about 7.9 MB before transfer compression. On staging, open **Add entry → Expense → Receipt** and use a synthetic English receipt. Verify a suggested amount and check that the worker response has its own restrictive policy permitting WebAssembly. Preserve the stricter script policy for the main site. Manual entry is available if the worker cannot run.
