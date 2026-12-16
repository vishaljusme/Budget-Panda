# Android launcher 3.2.0-rc2

This build upgrades the RC1 secure launcher from code 5 to code 6. The launcher follows the system light or dark setting at startup. Web settings use the selected workspace appearance. The address screen is protected from ordinary screen capture. The workspace hides when paused and asks for the configured device credential again after one minute away on a secured device. Test this on your target hardware.

Android 8 or newer, current System WebView, a trusted HTTPS root address and a screen lock are recommended. The app uses internet access. No infrastructure login or database credential is needed. Its package is app.budgetpanda.securelauncher, version code 6. The SHA-256 signing certificate is a883ddfb0ada9c0e6c1fd2bf1a5be134d298e1fae51ff792522a574c145b51f1.

## Install and connect

1. Verify the APK digest with the accompanying checksum file and confirm the signing fingerprint using Android build tools. Keep the old installation and export local data. Test on a separate device before broad distribution.
2. Install the APK. This is the update path for the 1.2.0 launcher with the same certificate and package. Mobile 3.1.0 is a separate app with a different identity. It can remain installed alongside the launcher. Do not uninstall either until you have verified your data.
3. Enter your exact HTTPS site address, optionally remember it and choose **Open workspace**. Use a verifiable certificate even on a local IP. Plain HTTP is restricted to the existing private-network group test mode. No account login is permitted on that route.
4. Unlock with the device credential where configured. A lock challenge also runs after at least 60 seconds in the background. The app checks the same-origin discovery document with no redirects before opening the site. Unknown versions or incompatible capabilities fail closed. A 404 or pre-version descriptor shows a compatibility warning. Confirm only an older site you control.
5. Sign in using your family or assigned guest identity. The launcher uses the site's API profile, including a same-origin standalone server. Use **Open sign-in link** for a PKCE link requested on the phone. Keep the verifier in the originating WebView. Use the in-site controls to sign out and revoke other devices. Change URL does not erase site data. Use one device profile per person.
6. For the separate 3.1.0 evaluation client, a pinned managed supabase.co build supplies the public discovery format and Settings → Connect Android QR. Check it on a test device before upgrading the site. The release does not replace that APK or carry its signing key.

## Verification and rollback

```sh
apksigner verify --verbose --print-certs Budget-Panda-Android-3.2.0-rc2.apk
adb install -r Budget-Panda-Android-3.2.0-rc2.apk
```

Never remove the old app to work around a signature mismatch. Android normally blocks downgrading version codes. To recover, switch the website to the previous compatible deployment. If a launcher rollback is necessary, rebuild the reviewed previous sources with a newer version code and the same original signing key. Use android/build.sh with SDK 35, Build Tools 35.0.0, JDK 21, zip and an external keystore. Android signing material is excluded from the ZIP. See [the original launcher instructions](../../android/README.md) for URL policy and build variables.

If discovery fails, inspect the HTTPS response for /budget-panda.json. Do not send an HTML fallback or redirect at this path. Verify the configured profile origin and deployment headers. Physical upgrade, WebView rendering, file handoff, authentication return, offline interruption, app switching, device-lock cancellation, QR and OEM-specific behavior need target-device tests. External OAuth navigation remains restricted in the launcher. The Android wrapper is independent of the hosting vendor. Operation still incurs the selected service and network costs.
