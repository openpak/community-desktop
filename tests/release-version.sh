#!/usr/bin/env bash
set -euo pipefail
version=$(cat version.txt)
test "$(GITHUB_REF="refs/tags/v$version" bash tool/release-version.sh)" = "$version"
for ref in refs/heads/main "refs/heads/v$version" "refs/tags/v$version-rc" "refs/tags/v${version}0"; do
  if GITHUB_REF="$ref" bash tool/release-version.sh; then exit 1; fi
done
