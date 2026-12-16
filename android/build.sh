#!/usr/bin/env bash
# Requires Android SDK platform 35, build-tools 35.0.0, a JDK and zip/unzip.
set -euo pipefail
cd "$(dirname "$0")"
: "${ANDROID_HOME:?Set ANDROID_HOME to your Android SDK}"
: "${BP_KEYSTORE:?Set BP_KEYSTORE to the absolute path of your signing keystore}"
: "${BP_KEY_ALIAS:?Set BP_KEY_ALIAS to your signing key alias}"
sdk="$ANDROID_HOME/platforms/android-35/android.jar"
tools="$ANDROID_HOME/build-tools/${BP_BUILD_TOOLS:-35.0.0}"
out="${BP_OUTPUT:-$PWD/Budget-Panda-Android.apk}"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/classes" "$tmp/tests" "$tmp/dex"
compile() {
  if [[ -n "${ECJ_JAR:-}" ]]; then java -jar "$ECJ_JAR" -proc:none -nowarn -source 8 -target 8 "$@"
  else java -m jdk.compiler/com.sun.tools.javac.Main -source 8 -target 8 "$@"; fi
}
compile -d "$tmp/tests" src/app/budgetpanda/securelauncher/ServerAddress.java src/app/budgetpanda/securelauncher/EmailLink.java tests/*.java
java -cp "$tmp/tests" ServerAddressTest
java -cp "$tmp/tests" WorkspacePolicyTest
compile -classpath "$sdk" -d "$tmp/classes" src/app/budgetpanda/securelauncher/*.java
"$tools/aapt2" compile --dir res -o "$tmp/res.zip"
"$tools/aapt2" link -o "$tmp/resources.apk" -I "$sdk" --manifest AndroidManifest.xml "$tmp/res.zip"
(cd "$tmp/classes" && zip -q -r "$tmp/classes.jar" .)
java -cp "$tools/lib/d8.jar" com.android.tools.r8.D8 --release --min-api 26 --lib "$sdk" --output "$tmp/dex" "$tmp/classes.jar"
(cd "$tmp/dex" && zip -q -0 "$tmp/resources.apk" classes.dex)
"$tools/zipalign" -f 4 "$tmp/resources.apk" "$tmp/aligned.apk"
options=()
if [[ -n "${BP_KEY_PASS:-}" ]]; then options+=(--ks-pass env:BP_KEY_PASS); fi
java -jar "$tools/lib/apksigner.jar" sign --v4-signing-enabled false --ks "$BP_KEYSTORE" --ks-key-alias "$BP_KEY_ALIAS" "${options[@]}" --out "$out" "$tmp/aligned.apk"
java -jar "$tools/lib/apksigner.jar" verify --verbose --print-certs "$out"
