> Historical reference. For 3.2.0-rc2 start with the [current release guide](../docs/platform/Android.md).

# Android release checks

**Budget-Panda 1.2.0 (4)  ·  13 December 2026**  
Target Android 8 and later with Android System WebView. Tested against the unchanged Budget-Panda web release 2.0.2. This package adds a native URL form and in-app viewer. No web deployment, database migration or third-party sign-in is required by the launcher.

## Change and release evidence

- Version 1.1.1 preselected a deployment and opened a browser. The update asks for an address, starts the selected workspace in an app screen, and keeps Change URL available. Saving a default address requires an explicit selection.
- Package identity `app.budgetpanda.securelauncher`. Android API 26 minimum, 35 target. The signing certificate matches release 1.1.1. Both Android v2 and v3 signature verification passed. ZIP alignment passed.
- Certificate SHA-256 `a883ddfb0ada9c0e6c1fd2bf1a5be134d298e1fae51ff792522a574c145b51f1`.
- APK SHA-256 `879253ccc9f261540c2469c74edbe9b4a9860d5ad7c1a7352dcc87195cbfe327`.
- Android policy tests passed all 40 address cases and 44 workspace, request and callback checks. The same 84 cases also passed after compiling to DEX and running in the Android 14 emulator runtime. Screen observations follow.
- The manifest declares only the Internet permission. The launcher ignores incoming URL intents and the viewer is private. Same-origin top-level navigation, certificate rejection, denied WebView permissions and file access restrictions were reviewed in source. No native JavaScript bridge is registered. The HTTPS workspace can fetch HTTPS resources, including a configured backend.
- HTTP is enabled in the manifest so private test sites can be entered at runtime. The launcher limits unencrypted entry to private IPv4 or loopback with a warning and routes it to test groups. Avoid sensitive data on this path. The app trusts the web content on the selected deployment. It cannot certify the operator of an arbitrary site.

## Android exercise

The final APK was installed on an Android 9 virtual phone as an update over the supplied 1.1.1 package. Android confirmed the change from code 3 to code 4 with the same package name and signer. The address field was empty after upgrade. Selecting Remember this address preserved an editable address after closing and reopening. Change URL returned to the form. Forget saved address removed the shortcut across a restart. Leaving the checkbox clear did not save the next address.

I used a private IP with a port, confirmed the HTTP warning and tested both the keyboard Go action and the Open workspace button. A local interactive test page loaded in the app, reported DOM storage enabled and responded to a tap. The server received the expected groups route. No external browser was launched.

On the emulator's original WebView 66, the Budget-Panda web bundle downloaded but its application area stayed blank. I added a check for an empty Budget-Panda page on an incompatible engine. Retesting the final package showed a clear instruction to update the WebView, with Try again, Edit address and Open in browser as options. A separate Android 14 virtual device passed the Java policy tests. System service restarts on that device prevented a stable UI run, so its UI is not counted as passed.

A separate compatibility experiment used a newer Android 14 image's WebView 113 on the Android 9 test image. The Android 9 operating system stopped that mismatched renderer. The app stayed open and displayed recovery controls. This does not establish compatibility with that combination. Use the WebView update intended for your own device.

On a fresh Android 12 emulator with its built-in WebView 91, the APK opened the form and accepted an edited address. The local web server returned HTTP 200 on the Android loopback connection. The system renderer then timed out or stopped before rendering the complete app. The APK showed its recovery screen. As a control, I opened the same address in the emulator's built-in WebView Browser Tester. Its renderer stopped as well. This leaves the full in-app dashboard and sign-in unverified. The test ran on an isolated software emulator. No physical phone was connected.

I separately loaded the exact web distribution in a 360-pixel mobile Chromium context with locally served test origins. The HTTPS workspace choice opened the household dashboard. The HTTP groups route created a three-person dinner group for ₹1,080 and retained it on reload. Both runs completed without page errors or horizontal page overflow. This checks the mobile web interface independently from the Android renderer.

**Before a wider rollout**, verify the following on your target phone with an up-to-date WebView and a trusted HTTPS deployment.

1. Enter the deployment URL and open the workspace. Confirm the host in the top bar and the visible dashboard or account screen.
2. Use a test account or a device-only example. Save an entry, reopen it, then check sign-out for a synced account.
3. Use Change URL and return to the original address. Check the selected storage mode and account before comparing records.
4. Exercise a CSV import and export, PDF output and a real sign-in link where applicable. If the viewer fails, use the recovery options. Do not clear app data without backing up local entries.

## Web regression

Applied the project's High-Spec and OWASP checks using synthetic records, a disposable PostgreSQL fixture and a local browser. No live accounts or deployed data were accessed.

- `npm run test:security` passed 76 tests with zero failures or skips, followed by the database integration checks and query plan.
- `npm run test:security:browser` passed. The clean production build matched the 2.0.2 distribution byte for byte. The test exercised device persistence and deletion, scoped family access, invitations, guest revocation, recovery, sign-out, mobile layout, imports, PDF download, isolation and retry. The browser fixture simulated authentication and mail delivery.
- A separate Caddy exercise verified the web upgrade from 2.0.1 to 2.0.2, rollback and reactivation on one origin. One saved expense survived all three stages. Incomplete releases were rejected.

## Nine deployment checks

| Area | Verified evidence | Remaining deployment checks |
| --- | --- | --- |
| Access | Database roles, private and shared records, guest assignment and removal tested with separate identities. The Android viewer is private. | Confirm matching policies on the target backend if using cloud sync. |
| Password recovery | Browser recovery and a fresh login passed in the fixture. Android tested callback origin, route, parameters and rejection cases. | Validate a real email, first use, expiry within 30 minutes and rejection after successful use. |
| Input | Launcher URL and callback tests passed. The database fixture checked role and record validation. Browser tests covered CSV rendering, duplicate import and rollback. | Verify the actual deployment address and TLS chain. Avoid redirect aliases. |
| CORS | The viewer limits navigation. API permissions were checked independently in PostgreSQL. | Verify allowed API origins on the chosen deployment. Android navigation checks cannot enforce server CORS. |
| Rate limits | The local integration suite exercised guest-write and account-removal limits. | Verify provider sign-in and recovery quotas and any gateway limits. |
| Errors | Reviewed connection, certificate, HTTP and renderer error paths. Browser tests covered login errors, outages and retries. | Test server outage and recovery on the intended handset and network. |
| Indexes | The monthly query used hearth_month_records on 11,680 rows across 32 households. No schema changes in this package. | Compare production schema and query plans if the database differs. |
| Logs and alerts | WebView debug access is disabled. The client consumes console messages and does not forward typed addresses or credentials to a logging service. | Verify hosted log redaction and critical alert delivery. |
| Rollback | The web distribution is unchanged. Android versions 1.1.1 and 1.2.0 use the same package and signing certificate. | For installed clients, ship a tested recovery build with a higher version code and the same signer. Back up local entries before any uninstall. A mobile rollback was not executed. |

## Scope

This is a local build and regression record. Physical handset behavior, live HTTPS account sign-in, real email links, Android document provider interaction, print service behavior, hosted security settings and production alert delivery still depend on the target environment. Existing browser records stay in the original browser profile. The app has separate WebView storage.
