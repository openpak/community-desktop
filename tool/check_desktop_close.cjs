// Exercise the packaged source's Linux panel decisions without a user's session bus.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(process.argv[2], 'fluxer_desktop');
const ts = require(require.resolve('esbuild', {paths: [root]}));
let locale = 'en-US';
const labels = {exports: {}};
const native = fs.readFileSync(path.join(root, 'src/main/OpenPakTrayStrings.ts'), 'utf8');
vm.runInNewContext(ts.transformSync(native, {loader: 'ts', format: 'cjs'}).code, {
  module: labels, require: name => {
    assert.equal(name, '@electron/main/MainI18n');
    return {getNativeLocale: () => locale};
  },
});
const {openPakTrayStrings} = labels.exports;
const source = fs.readFileSync(path.join(root, 'src/main/Window.ts'), 'utf8');
const start = source.indexOf('function hasVisibleTrayHost()');
const end = source.indexOf('function shouldKeepMainWindowInTrayOnClose()', start);
assert.ok(start > 0 && end > start);
const {code} = ts.transformSync(source.slice(start, end), {loader: 'ts', target: 'es2022'});
let prompt;
let host = true, saved = false, prompts = 0, calls = 0, choice = 0;
const context = vm.createContext({
  openPakTrayStrings, process: {platform: 'linux'}, path, isQuitting: false, closingMainWindowForUpdate: false,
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
  dialog: {showMessageBoxSync: (_, options) => {prompt = options; prompts++; return choice;}},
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

// Use the actual menu builder. No Electron process or desktop profile is required.
const tray = fs.readFileSync(path.join(root, 'src/main/DesktopTray.ts'), 'utf8');
const menu = tray.slice(tray.indexOf('function buildTrayMenu()'), tray.indexOf('function createTray()'));
const build = vm.runInNewContext(ts.transformSync(menu, {loader: 'ts'}).code + '\nbuildTrayMenu', {
  openPakTrayStrings, trayState: {customCssOff: null}, controller: null,
  t: key => key, APP_NAME: 'OpenPak', buildAccountSwitchMenuItems: () => [],
  getDesktopUpdateState: () => ({}), canCheckForUpdatesFromShell: () => false,
  Menu: {buildFromTemplate: items => items},
});
const english = openPakTrayStrings();
saved = false;
choice = 2;
vm.runInContext('trayChoiceRemembered = false', context);
for (locale of ['en-US', 'de-DE', 'es-MX', 'fr-FR', 'it-IT', 'ja-JP', 'ko-KR', 'nl-NL', 'pl-PL', 'pt-PT', 'ru-RU']) {
  const text = openPakTrayStrings();
  for (const key of Object.keys(english)) {
    assert.ok(text[key]?.trim(), locale + ' ' + key);
    if (locale !== 'en-US') assert.notEqual(text[key], english[key], locale + ' ' + key);
  }
  assert.deepEqual(Array.from(build().slice(1, 4), item => item.label), [text.updates, text.dms, text.read]);
  assert.equal(context.confirmTrayClose(window), false);
  assert.equal(prompt.message, text.question);
  assert.equal(prompt.detail, text.detail);
  assert.deepEqual(Array.from(prompt.buttons), [text.keep, text.quit, text.cancel]);
  assert.equal(prompt.cancelId, 2);
  assert.equal(prompt.defaultId, 0);
  assert.equal(saved, false);
}
locale = 'ES-419';
assert.equal(build()[2].label, 'Mensajes directos');
locale = 'sv-SE';
assert.equal(openPakTrayStrings(), english);
console.log('PASS tray menu and first-close dialog in 11 languages, live changes and fallback');
