// SPDX-License-Identifier: AGPL-3.0-or-later
const assert = require('node:assert/strict');

function readVersion(sha) {
  assert.match(sha, /^[a-f0-9]{40}$/);
  return require('node:child_process').execFileSync('gh', [
    'api', 'repos/openpak/community-desktop/contents/version.txt?ref=' + sha,
    '-H', 'Accept: application/vnd.github.raw+json',
  ], {encoding: 'utf8'}).trim();
}

function preview(run, id, read = readVersion) {
  assert.match(id, /^[1-9][0-9]*$/);
  assert.equal(String(run.id), id);
  assert.equal(run.path, '.github/workflows/native.yml');
  assert.equal(run.head_repository?.full_name, 'openpak/community-desktop');
  assert.equal(run.head_branch, 'main');
  assert.ok(['push', 'workflow_dispatch'].includes(run.event));
  assert.equal(run.conclusion, 'success');
  assert.ok(Number.isSafeInteger(run.run_number) && run.run_number > 0);
  // The first thirteen builds predate version.txt.
  if (run.run_number <= 13) return '0.1.' + run.run_number;
  const version = read(run.head_sha);
  assert.match(version, /^20[0-9]{2}\.([1-9]|1[0-2])\.[1-9][0-9]*$/);
  return version;
}

if (require.main === module) {
  const run = JSON.parse(require('node:fs').readFileSync(0, 'utf8'));
  console.log('version=' + preview(run, process.env.RUN_ID));
  console.log('id=' + run.id);
}

module.exports = preview;
