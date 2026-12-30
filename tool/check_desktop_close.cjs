// Exercise the packaged source's Linux panel decisions without a user's session bus.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(process.argv[2], 'fluxer_desktop');
const ts = require(require.resolve('esbuild', {paths: [root]}));
const source = fs.readFileSync(path.join(root, 'src/main/Window.ts'), 'utf8');
const start = source.indexOf('function hasVisibleTrayHost()');
const end = source.indexOf('function shouldKeepMainWindowInTrayOnClose()', start);
assert.ok(start > 0 && end > start);
const {code} = ts.transformSync(source.slice(start, end), {loader: 'ts', target: 'es2022'});
let host = true, saved = false, prompts = 0, calls = 0, choice = 0;
const context = vm.createContext({
  process: {platform: 'linux'}, path, isQuitting: false, closingMainWindowForUpdate: false,
  app: {getPath: () => 'test'},
  fs: {existsSync: () => saved, writeFileSync: () => {saved = true;}},
  execFileSync: (program, args, options) => {
    calls++;
    assert.equal(program, 'gdbus');
    assert.equal(args.at(-1), 'IsStatusNotifierHostRegistered');
    assert.ok(options.timeout > 0 && options.timeout <= 500);
    if (host === null) throw Error('unavailable');
    return '(<'+host+'>,)\n';
  },
  shouldKeepMainWindowInTrayOnClose: () => true,
  dialog: {showMessageBoxSync: () => {prompts++; return choice;}},
});
vm.runInContext(code, context);
const window = {isDestroyed: () => false};
for (const state of [false, null, 'malformed', true]) {
  host = state;
  assert.equal(context.hasVisibleTrayHost(), state === true);
}
assert.equal(calls, 4);
// An unavailable panel during the first-close question must not persist a choice.
host = false;
assert.equal(context.confirmTrayClose(window), false);
assert.equal(saved, false);
host = true;
assert.equal(context.confirmTrayClose(window), true);
assert.equal(saved, true);
assert.equal(context.confirmTrayClose(window), true);
assert.equal(prompts, 2);
context.process.platform = 'darwin';
host = false;
assert.equal(context.hasVisibleTrayHost(), true);
assert.equal(calls, 6);
console.log('PASS tray host availability, panel loss during confirmation and remembered choice');
