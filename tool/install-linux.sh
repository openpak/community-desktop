#!/usr/bin/env bash
# SPDX-License-Identifier: AGPL-3.0-or-later
# Run from the extracted OpenPak-Community directory as your desktop user.
set -euo pipefail
umask 022
src=$(cd "$(dirname "$0")" && pwd -P)
[[ $EUID != 0 && $(uname -sm) == 'Linux x86_64' ]] || { echo 'Install as your Linux x64 desktop user.' >&2; exit 1; }
for cmd in python3 desktop-file-validate update-desktop-database gio; do
  command -v "$cmd" >/dev/null || { echo "Missing $cmd" >&2; exit 1; }
done
renderer="$src/resources/app.asar.unpacked/dist/renderer"
version=$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["version"])' "$renderer/version.json")
[[ $version =~ ^(0\.1\.[0-9]+|20[0-9]{2}\.([1-9]|1[0-2])\.[1-9][0-9]*)$ && -x "$src/openpak-community" && -s "$src/resources/app.asar" && -s "$renderer/index.html" ]]
id=org.openpak.community
base="$HOME/.local"
data=${XDG_DATA_HOME:-"$base/share"}
apps="$data/applications"
icons="$data/icons/hicolor/512x512/apps"
dest="$base/opt/OpenPak-Community-Fluxer-$version"
cli="$base/bin/openpak-community"
entry="$apps/$id.desktop"
if [[ -e "$cli" && ! -L "$cli" ]]; then
  echo "Refusing to overwrite an existing executable at $cli" >&2
  exit 1
fi
mkdir -p "$base/opt" "$base/bin" "$apps" "$icons"
stage=$(mktemp -d "$base/opt/.community.XXXXXXXX")
temp=$(mktemp -d "$apps/.community.XXXXXXXX")
link=$(mktemp -d "$base/bin/.community.XXXXXXXX")
trap 'rm -rf -- "$stage" "$temp" "$link"' EXIT
# Desktop files have separate string and Exec quoting rules.
python3 - "$dest/openpak-community" >"$temp/$id.desktop" <<'PY'
import sys
exe = sys.argv[1]
if any(ord(c) < 32 or c == '%' for c in exe):
    sys.exit('Unsupported character in install path')
exe = ''.join(('\\' if c in '\\`"$' else '') + c for c in exe).replace('\\', '\\\\')
print(f"""[Desktop Entry]
Type=Application
Name=OpenPak Community
GenericName=Chat
Comment=Chat with friends on OpenPak
Exec="{exe}" %u
Icon=org.openpak.community
Terminal=false
Categories=Network;InstantMessaging;Chat;
MimeType=x-scheme-handler/org.openpak.community;
StartupWMClass=org.openpak.community
StartupNotify=true""")
PY
desktop-file-validate "$temp/$id.desktop"
if [[ -e "$dest" || -L "$dest" ]]; then
  echo "Already installed at $dest. Quit and move that directory aside before reinstalling." >&2
  exit 1
fi
cp -a "$src/." "$stage/"
chmod -R go-w "$stage"
chmod 755 "$stage"
cmp "$src/resources/app.asar" "$stage/resources/app.asar"
if [[ -f "$entry" ]]; then cp "$entry" "$stage/previous.desktop"; fi
if [[ -L "$cli" ]]; then cp -P "$cli" "$stage/previous-cli"; fi
ln -s "$dest/openpak-community" "$link/openpak-community"
install -m 644 "$src/resources/icons/512x512.png" "$icons/$id.png"
mv -T "$stage" "$dest"
mv -Tf "$link/openpak-community" "$cli"
mv -Tf "$temp/$id.desktop" "$entry"
update-desktop-database "$apps"
mime="x-scheme-handler/$id"
LC_ALL=C gio mime "$mime" "$id.desktop"
handler=$(LC_ALL=C gio mime "$mime")
[[ ${handler%%$'\n'*} == *": $id.desktop" ]] || {
  echo "Could not verify the Community browser callback" >&2
  exit 1
}
echo "Installed OpenPak Community $version. Quit any running copy before launching from the app menu."
