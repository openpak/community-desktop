#!/usr/bin/env bash
set -euo pipefail
version=$(cat version.txt)
[[ $version =~ ^20[0-9]{2}\.([1-9]|1[0-2])\.[1-9][0-9]*$ ]]
[[ ${GITHUB_REF:-} == "refs/tags/v$version" ]]
printf '%s\n' "$version"
