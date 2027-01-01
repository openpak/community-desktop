#!/usr/bin/env bash
# SPDX-License-Identifier: AGPL-3.0-or-later
set -euo pipefail
scratch=$(mktemp -d "${TMPDIR:?}/linux-install.XXXXXXXX")
trap 'rm -rf -- "$scratch"' EXIT
export HOME="$scratch/player home"
export XDG_DATA_HOME="$HOME/data" XDG_CONFIG_HOME="$HOME/config"
export XDG_CACHE_HOME="$HOME/cache" XDG_STATE_HOME="$HOME/state"
unset DISPLAY WAYLAND_DISPLAY DBUS_SESSION_BUS_ADDRESS XDG_CURRENT_DESKTOP
mkdir -p "$XDG_CONFIG_HOME"
src="$scratch/package"
renderer="$src/resources/app.asar.unpacked/dist/renderer"
mkdir -p "$renderer" "$src/resources/icons"
cp tool/install-linux.sh "$src/"
cp assets/images/tray/stable/openpak-community.png "$src/resources/icons/512x512.png"
echo test > "$src/resources/app.asar"
echo test > "$renderer/index.html"
cp /usr/bin/true "$src/openpak-community"
cli="$HOME/.local/bin/openpak-community"
entry="$XDG_DATA_HOME/applications/org.openpak.community.desktop"
for version in 0.1.13 2027.1.3; do
  echo "{\"version\":\"$version\"}" > "$renderer/version.json"
  bash "$src/install-linux.sh"
  desktop-file-validate "$entry"
  test -x "$cli"
  grep -Fxq "Exec=\"$(readlink "$cli")\" %u" "$entry"
  handler=$(LC_ALL=C gio mime x-scheme-handler/org.openpak.community)
  [[ ${handler%%$'\n'*} == *": org.openpak.community.desktop" ]]
done
dest=$(dirname "$(readlink "$cli")")
test -x "$dest/previous-cli"
grep -Fq '0.1.13/openpak-community' "$dest/previous.desktop"
if bash "$src/install-linux.sh" 2>/dev/null; then exit 1; fi
echo '{"version":"../bad"}' > "$renderer/version.json"
if bash "$src/install-linux.sh" 2>/dev/null; then exit 1; fi
test "$(readlink "$cli")" = "$dest/openpak-community"
echo 'PASS install, browser callback, update, rollback files and invalid package refusal'
