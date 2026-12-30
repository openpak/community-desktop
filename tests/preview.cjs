// SPDX-License-Identifier: AGPL-3.0-or-later
const assert = require('node:assert/strict');

function preview(run, id) {
  assert.match(id, /^[1-9][0-9]*$/);
  assert.equal(String(run.id), id);
  assert.equal(run.path, '.github/workflows/native.yml');
  assert.equal(run.head_repository?.full_name, 'openpak/community-desktop');
  assert.equal(run.head_branch, 'main');
  assert.ok(['push', 'workflow_dispatch'].includes(run.event));
  assert.equal(run.conclusion, 'success');
  assert.ok(Number.isSafeInteger(run.run_number) && run.run_number > 0);
  return '0.1.' + run.run_number;
}

if (require.main === module) {
  const run = JSON.parse(require('node:fs').readFileSync(0, 'utf8'));
  console.log('version=' + preview(run, process.env.RUN_ID));
  console.log('id=' + run.id);
}

module.exports = preview;
