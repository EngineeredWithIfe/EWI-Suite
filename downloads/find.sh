#!/bin/bash
set -eu
umask 077
base="$HOME/.ewi"
mkdir -p "$base"
tmp=$(mktemp -d "$base/fetch.XXXXXXXX")
trap 'rm -rf "$tmp"' EXIT
if [ "$(uname -s)" = Darwin ]; then launch='Start EWI Suite (Mac).command'; hash='94101edc7de5e7b6f36df85ad1d8648d058909a5ea69d489cdb1e938a06b5918'; else launch='Start EWI Suite (Linux).sh'; hash='94101edc7de5e7b6f36df85ad1d8648d058909a5ea69d489cdb1e938a06b5918'; fi
digest(){
  if command -v sha256sum >/dev/null; then sha256sum < "$1" | cut -d' ' -f1
  else shasum -a 256 < "$1" | cut -d' ' -f1; fi
}
start(){
  [ -f "$1/$launch" ] && [ -f "$1/setup.py" ] || return 0
  [ "$(digest "$1/$launch")" = "$hash" ] && [ "$(digest "$1/setup.py")" = 'c85ff08563765bb4b3f01bb90a8e8060b3ea8deb65966127d495f56040058cdc' ] || return 0
  echo "Opening $1"
  bash "$1/$launch"
  exit 0
}
echo 'Looking for EWI Suite…'
start "$base/releases/8be528dfd02f/EWI-Suite"
roots=("$HOME/Downloads" "$HOME/Desktop" "$HOME/Documents")
if command -v xdg-user-dir >/dev/null; then roots+=("$(xdg-user-dir DOWNLOAD)"); fi
archive=''
for d in "${roots[@]}"; do
  [ -d "$d" ] && [ "$d" != "$HOME" ] || continue
  while IFS= read -r -u 3 -d '' item; do
    if [ "${item##*/}" = "$launch" ]; then start "$(dirname "$item")"
    elif [ -z "$archive" ] && [ "$(digest "$item")" = '8be528dfd02fa6c3408b10d759cbdbf9d5fa8a925209ed1e9975fb736e8d51cc' ]; then archive=$item; fi
  done 3< <(find "$d" -maxdepth 4 -type f \( -name "$launch" -o -iname '*ewi*suite*.zip' \) -print0 2>/dev/null)
done
if [ -z "$archive" ]; then
  echo 'Downloading the current Suite…'
  archive="$tmp/suite.zip"
  curl -fL --retry 3 --connect-timeout 15 -o "$archive" 'https://engineeredwithife.github.io/EWI-Suite/downloads/ewi-suite.zip?v=8be528dfd02f'
fi
cp "$archive" "$tmp/verified.zip"
[ "$(digest "$tmp/verified.zip")" = '8be528dfd02fa6c3408b10d759cbdbf9d5fa8a925209ed1e9975fb736e8d51cc' ] || { echo 'Download changed. Refresh the Setup page and copy its new command.'; exit 1; }
echo 'Checking and extracting files…'
if command -v unzip >/dev/null; then unzip -qo "$tmp/verified.zip" -d "$tmp/new"
elif command -v bsdtar >/dev/null; then mkdir "$tmp/new"; bsdtar -xf "$tmp/verified.zip" -C "$tmp/new"
else echo 'Use Extract Here on the ZIP, then open the launcher inside.'; exit 1; fi
mkdir -p "$base/releases"
dest="$base/releases/8be528dfd02f"
if [ -e "$dest" ]; then mv "$dest" "$dest.previous.$$.bak"; fi
mv "$tmp/new" "$dest"
start "$dest/EWI-Suite"
echo 'Setup files are incomplete. Download a fresh ZIP.'
exit 1
