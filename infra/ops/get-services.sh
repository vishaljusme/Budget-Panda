#!/usr/bin/env bash
# Inspect before running as the deployment user. No root access required.
set -euo pipefail
dest="${1:?destination required}"
test ! -e "$dest"
case "$(uname -m)" in
  x86_64) auth=amd64; rest=x86-64
   a=056ed85d91c2077746fbf639e19ffdd557460c561139dada217f9560606d6852
   r=b71a3d14938c9539d04080d14ecfb21bf2ee010feb8f20261abd38eabcaf2fac ;;
  aarch64|arm64) auth=arm64; rest=aarch64
   a=24fe720cc7eb22c37766fc77beb1b4b109a8270bd5ac831e6c57b01588530f68
   r=1503b44f19e306e1419360db2c3ad2cf114f4b5bab64b269b87ed1e9b7ee3d38 ;;
  *) exit 2 ;;
esac
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
getfile(){
 if [[ -n "${BP_OFFLINE_CACHE:-}" ]];then cp "$BP_OFFLINE_CACHE/$1.tar.xz" "$tmp/$1";else
 curl --proto '=https' --proto-redir '=https' -fsSL --retry 2 "$2" -o "$tmp/$1";fi
 echo "$3  $tmp/$1" | sha256sum -c -
}
getfile auth "https://github.com/supabase/auth/releases/download/v2.199.0/auth-v2.199.0-$auth.tar.xz" "$a"
getfile rest "https://github.com/PostgREST/postgrest/releases/download/v16.8/postgrest-v16.8-linux-static-$rest.tar.xz" "$r"
mkdir -p "$dest"
for f in auth rest; do tar -xJf "$tmp/$f" --no-same-owner -C "$dest"; done
test -x "$dest/auth" && test -d "$dest/migrations" && test -x "$dest/postgrest" || exit 1
