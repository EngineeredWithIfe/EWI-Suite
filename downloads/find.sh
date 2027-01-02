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
  [ "$(digest "$1/$launch")" = "$hash" ] && [ "$(digest "$1/setup.py")" = 'b963636ad2b9d4057a66a6d7afb32592e737f2bdccf7bbb8e58b70aa222abecb' ] || return 0
  echo "Opening $1"
  bash "$1/$launch"
  exit 0
}
echo 'Looking for EWI Suite…'
start "$base/releases/9493aaee3dcb/EWI-Suite"
roots=("$HOME/Downloads" "$HOME/Desktop" "$HOME/Documents")
if command -v xdg-user-dir >/dev/null; then roots+=("$(xdg-user-dir DOWNLOAD)"); fi
archive=''
for d in "${roots[@]}"; do
  [ -d "$d" ] && [ "$d" != "$HOME" ] || continue
  while IFS= read -r -u 3 -d '' item; do
    if [ "${item##*/}" = "$launch" ]; then start "$(dirname "$item")"
    elif [ -z "$archive" ] && [ "$(digest "$item")" = '9493aaee3dcbba02e385f906b040708d5dbae9929d8e724bf7e90640cdb5c9d5' ]; then archive=$item; fi
  done 3< <(find "$d" -maxdepth 4 -type f \( -name "$launch" -o -iname '*ewi*suite*.zip' \) -print0 2>/dev/null)
done
if [ -z "$archive" ]; then
  echo 'Downloading the current Suite…'
  archive="$tmp/suite.zip"
  curl -fL --retry 3 --connect-timeout 15 -o "$archive" 'https://engineeredwithife.github.io/EWI-Suite/downloads/ewi-suite.zip?v=9493aaee3dcb'
fi
cp "$archive" "$tmp/verified.zip"
[ "$(digest "$tmp/verified.zip")" = '9493aaee3dcbba02e385f906b040708d5dbae9929d8e724bf7e90640cdb5c9d5' ] || { echo 'Download changed. Refresh the Setup page and copy its new command.'; exit 1; }
echo 'Checking and extracting files…'
if command -v unzip >/dev/null; then unzip -qo "$tmp/verified.zip" -d "$tmp/new"
elif command -v bsdtar >/dev/null; then mkdir "$tmp/new"; bsdtar -xf "$tmp/verified.zip" -C "$tmp/new"
else echo 'Use Extract Here on the ZIP, then open the launcher inside.'; exit 1; fi
mkdir -p "$base/releases"
dest="$base/releases/9493aaee3dcb"
if [ -e "$dest" ]; then mv "$dest" "$dest.previous.$$.bak"; fi
mv "$tmp/new" "$dest"
start "$dest/EWI-Suite"
echo 'Setup files are incomplete. Download a fresh ZIP.'
exit 1
