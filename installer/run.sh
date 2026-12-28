#!/bin/bash
set -eu
cd "$(dirname "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
trap 'if [ "$?" != 0 ]; then echo "Setup stopped. Check your internet connection and free space, then reopen this launcher to retry."; if [ -t 0 ]; then read -rp "Press Return to close. " _; fi; fi' EXIT
os=$(uname -s)
cpu=$(uname -m)
echo "EWI Suite | $os · $cpu"
case "$cpu" in arm64) cpu=aarch64;; amd64) cpu=x86_64;; esac
case "$os" in
 Darwin) target=$cpu-apple-darwin;;
 Linux) libc=gnu; if ldd --version 2>&1 | grep -qi musl; then libc=musl; fi; target=$cpu-unknown-linux-$libc;;
 *) echo "Use the launcher for your computer."; exit 1;;
esac
home="${EWI_HOME:-$HOME/.ewi}"
base="$home/runtime-$target"
check() { "$1" -I -c 'import sys,ssl,venv,ensurepip,sqlite3;sys.exit(not (3,10)<=sys.version_info[:2]<=(3,13))' >/dev/null 2>&1; }
py="$base/python/bin/python3"
if [ "${EWI_PRIVATE_PYTHON:-0}" != 1 ] && ! check "$py"; then
  for name in python3.12 python3.13 python3.11 python3.10 python3; do
    candidate=$(command -v "$name" || :)
    [ -n "$candidate" ] || continue
    if [ "$os" = Darwin ] && [[ "$candidate" == /usr/bin/* ]] && ! xcode-select -p >/dev/null 2>&1; then continue; fi
    if check "$candidate"; then py="$candidate"; break; fi
  done
fi
if ! check "$py"; then
  case "$target" in
@HASHES@
    *) echo "Install Python 3.12 with venv from python.org or your distribution, then reopen."; exit 1;;
  esac
  echo "Getting private Python 3.12 for EWI (about 30 MB)…"
  mkdir -p "$home"
  tmp=$(mktemp -d "$home/python.XXXXXXXX")
  url="@PYURL@$target-install_only_stripped.tar.gz"
  if command -v curl >/dev/null; then curl -fL --retry 3 --connect-timeout 15 -o "$tmp/runtime.tgz" "$url"
  elif command -v wget >/dev/null; then wget -O "$tmp/runtime.tgz" "$url"
  else echo "Install curl or wget first."; exit 1; fi
  if command -v sha256sum >/dev/null; then got=$(sha256sum < "$tmp/runtime.tgz"); else got=$(shasum -a 256 < "$tmp/runtime.tgz"); fi
  [ "${got%% *}" = "$hash" ] || { echo "Python file verification failed."; exit 1; }
  tar -xzf "$tmp/runtime.tgz" -C "$tmp"
  rm "$tmp/runtime.tgz"
  check "$tmp/python/bin/python3"
  if [ -e "$base" ]; then mv "$base" "$tmp.previous"; fi
  mv "$tmp" "$base"
fi
"$py" -I setup.py
