// SPDX-License-Identifier: AGPL-3.0-or-later
const assert = require('node:assert/strict');
const preview = require('./preview.cjs');
const run = {
  id: 123, run_number: 6, path: '.github/workflows/native.yml', event: 'push',
  head_repository: {full_name: 'openpak/community-desktop'}, head_branch: 'main', conclusion: 'success',
};
assert.equal(preview(run, '123'), '0.1.6');
assert.equal(preview({...run, event: 'workflow_dispatch', run_number: 12}, '123'), '0.1.12');
const current = {...run, run_number: 14, head_sha: 'a'.repeat(40)};
assert.equal(preview(current, '123', sha => {
  assert.equal(sha, current.head_sha);
  return '2027.1.3';
}), '2027.1.3');
for (const version of ['0.1.14', '2027.13.1', '2027.1.3\nid=123', '../invalid']) {
  assert.throws(() => preview(current, '123', () => version));
}
for (const change of [
  {id: 456}, {run_number: 0}, {run_number: '6'}, {event: 'pull_request'},
  {head_repository: null}, {head_repository: {full_name: 'other/community-desktop'}},
  {head_branch: 'other'}, {path: '.github/workflows/other.yml'}, {conclusion: 'failure'},
  {conclusion: null}, {conclusion: 'cancelled'},
]) assert.throws(() => preview({...run, ...change}, '123'));
console.log('PASS preview identity, source repository, workflow, branch, version and result');
