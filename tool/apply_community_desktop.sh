#!/usr/bin/env bash
# Apply both layers to a clean disposable export of the pinned Fluxer source.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
target=${1:?Pass the Fluxer source directory}
bash "$here/fluxer-views/apply.sh" "$target"
cd "$target"
sed 's/^|/ /' "$here/desktop-inbox.patch" | git apply --whitespace=error -
cp "$here/DesktopInboxBadge.ts" fluxer_app/src/features/openpak/
sed 's/^|/ /' "$here/desktop-close.patch" | git apply --whitespace=error -
sed 's/^|/ /' "$here/desktop-resume.patch" | git apply --whitespace=error -
sed 's/^|/ /' "$here/desktop-presence.patch" | git apply --whitespace=error -
sed 's/^|/ /' "$here/desktop-connection.patch" | git apply --whitespace=error -
sed 's/^|/ /' "$here/desktop-read.patch" | git apply --whitespace=error -
sed 's/^|/ /' "$here/desktop-locale.patch" | git apply --whitespace=error -
cp "$here/OpenPakTrayStrings.ts" fluxer_desktop/src/main/
