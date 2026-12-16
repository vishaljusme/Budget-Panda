> Historical reference. For 3.2.0-rc2 start with the [current release guide](../docs/platform/Android.md).

# Budget-Panda for Android 1.2.0

Open the Budget-Panda deployment you choose inside an Android app. This release asks for your address on its first screen, including after upgrading from 1.1.1. It has no default site, embedded account or bundled server. The web deployment and database need no changes for this update.

## Connect

1. Install Budget-Panda-Android-1.2.0.apk on Android 8.0 or later. If 1.1.1 is already installed with the same signature, keep it installed and choose **Update**.
2. Open Budget-Panda. In **Workspace URL**, type or paste the address of your deployed site. Use the same address you would type in a browser.
3. Optionally select **Remember this address**. Tap **Open workspace**. The page loads inside the app. Use the site's device mode or sign in with your own account.
4. Tap **Change URL** in the top bar to return to the form. You can edit the URL, open a different deployment or choose **Forget saved address**. Tap the host name to see the full saved or current address.

| Deployment | Example to replace with your address |
| --- | --- |
| Vercel | `https://your-site.vercel.app` |
| Custom domain | `budget.example.org` |
| HTTPS server on another port | `https://budget.example.org:8443/` |
| HTTPS public IP with a valid certificate for the IP | `https://203.0.113.20:8443/` |
| Private LAN test server, on the same network | `http://192.168.1.20:5173` |

Omitting the scheme selects HTTPS. A private HTTP address opens the local test groups page after a warning. Use sample data there. Use HTTPS with a certificate trusted by Android for full access, including household and guest accounts. An IP address must match its certificate. Use your computer's LAN address to reach a server on that computer. On a phone, localhost points to the phone itself.

Only enter a site you trust. Use the final address after any domain redirects. Enter the web app address, never a Supabase endpoint, private key, password or email verification URL. Paths and common Budget-Panda workspace selectors are supported. Avoid tracking links.

## Data and accounts

- The app asks for an address each time it starts fresh. Remembering it fills the field for next time. Resuming an already open app can return to the current page.
- The app keeps its own site data on this device. Entries made in a browser stay in that browser. To see them, use **⋮ → Open in browser** and select the original browser and profile. For synced data, sign in with the same account. Back up records before changing device or uninstalling.
- Forgetting the address removes the shortcut only. Sign out on the site's own menu before changing sites or sharing your phone. Clearing the Android app's storage erases device-only data in the app.
- If your site sends a sign-in or recovery email, request it from inside the app. Copy the original link before opening it and use **⋮ → Open sign-in link**. The handler accepts supported hosted Supabase verification links and same-site authorization codes. Custom email tracking links and third-party identity provider redirects are outside this flow.
- The Android document picker supports CSV selection and saving supported CSV or PDF exports of up to 16 MiB. **⋮ → Print / Save PDF** uses Android's print service for the visible page. Keep exports private.

## Troubleshooting

If a site will not load, check the scheme, address and port on the phone. On older phones, install the supported WebView or Chrome update for that phone and return to the app. If the handset cannot run a recent WebView, open the site with a compatible browser. Check connectivity to the server and keep Android System WebView updated. Use **Try again** or **Edit address**. If the server redirects between domains, enter its final HTTPS address. Connection checks in the APK don't replace the web app's own login and server settings.

## Build from this folder

Use a JDK with Java 8 source compatibility, Android SDK platform 35, build tools 35.0.0, Bash, zip and unzip. Set ANDROID_HOME, BP_KEYSTORE (absolute path) and BP_KEY_ALIAS in your local build environment. Keep signing material outside this folder. Use the secure signing prompt or a protected build environment variable BP_KEY_PASS. Optional overrides are BP_BUILD_TOOLS, BP_OUTPUT and ECJ_JAR.

```sh
bash build.sh
```

The build runs the Java policy tests, compiles the activities and resources, creates DEX, aligns the APK, signs it and verifies the result. A different signing key produces an incompatible update. Preserve signing continuity for existing installations. For future releases, increase the Android version code. The signing key is excluded from this source package.

See [RELEASE-CHECKS.md](RELEASE-CHECKS.md) for evidence and remaining device and server checks.
