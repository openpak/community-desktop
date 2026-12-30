// SPDX-License-Identifier: AGPL-3.0-or-later
// Observe calls to Electron's real platform tray on a clean, signed-out runner.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

async function observe(app) {
  const names = process.platform === 'darwin'
    ? [['FluxerTrayTemplate.png', 'CommunityTrayTemplate.png'], ['FluxerTrayTemplate@2x.png', 'CommunityTrayTemplate@2x.png']]
    : [['16x16.png', 'openpak-community.png']];
  const resources = await app.evaluate(() => process.resourcesPath);
  for (const [file, source] of names) {
    const actual = fs.readFileSync(path.join(resources, 'icons', file));
    const expected = fs.readFileSync(path.join(__dirname, '../assets/images/tray/stable', source));
    assert.ok(actual.equals(expected), 'Unexpected tray asset ' + file);
  }
  console.log('PASS packaged OpenPak tray artwork');
  await app.evaluate(({Tray, dialog}) => {
    const state = globalThis.trayCheck = {prompts: [], images: [], tips: []};
    // Supply the choice without asking a runner to interact with an OS dialog.
    const original = dialog.showMessageBoxSync;
    dialog.showMessageBoxSync = function (window, options) {
      if (options?.message !== 'Keep OpenPak Community running?') return original.apply(this, arguments);
      state.prompts.push(options.buttons);
      return state.prompts.length === 1 ? options.cancelId : options.buttons.indexOf('Keep running');
    };
    for (const name of ['setContextMenu', 'setImage', 'setToolTip']) {
      const method = Tray.prototype[name];
      Tray.prototype[name] = function (value) {
        const result = method.apply(this, arguments);
        if (name === 'setContextMenu') state.menu = value;
        if (name === 'setToolTip') state.tips.push(value);
        if (name === 'setImage') state.images.push({
          size: value.getSize(), pixels: value.toBitmap().toString('base64'),
        });
        return result;
      };
    }
  });
}

async function hidden(app, page, window, until) {
  const initial = await app.evaluate(() => {
    const {prompts, menu} = globalThis.trayCheck;
    const items = menu?.items ?? [];
    const item = name => items.find(entry => entry.label === name);
    return {
      prompts, updates: !!item('Updates'), dms: !!item('Direct Messages'),
      read: item('Mark All Inbox Read')?.enabled,
      statuses: item('Status')?.submenu?.items.map(entry => entry.enabled),
    };
  });
  assert.deepEqual(initial, {
    prompts: Array(2).fill(['Keep running', 'Quit now', 'Cancel']), updates: true, dms: true,
    read: false, statuses: [false, false, false, false],
  });
  console.log('PASS first-close choice and signed-out menu controls');
  // Exercise renderer IPC with a synthetic count. No user or message is involved.
  async function badge(value) {
    await app.evaluate(() => {
      globalThis.trayCheck.images.length = globalThis.trayCheck.tips.length = 0;
    });
    await page.evaluate(value => window.electron.setUnreadBadge(value), value);
    return until('native image and tooltip for badge ' + value, () => app.evaluate(() => {
      const {images, tips} = globalThis.trayCheck;
      return images.length && tips.length ? {image: images.at(-1), tip: tips.at(-1)} : null;
    }), 10);
  }
  const unread = await badge(743);
  const clear = await badge(0);
  const dot = await badge(-1);
  assert.match(unread.tip, /unread/i);
  assert.doesNotMatch(unread.tip, /743/);
  assert.match(clear.tip, /OpenPak/);
  assert.doesNotMatch(clear.tip, /unread/i);
  assert.ok(clear.image.pixels && unread.image.pixels && clear.image.pixels !== unread.image.pixels);
  assert.deepEqual(dot, unread);
  assert.ok((await badge(0)).image.pixels === clear.image.pixels);
  assert.equal(await window.evaluate(w => w.isVisible()), false);
  console.log('PASS hidden tray dot, count privacy and reset');
  await app.evaluate(() => {
    const show = globalThis.trayCheck.menu.items.find(item => /^Show .*OpenPak/i.test(item.label));
    if (!show) throw Error('Missing Show OpenPak menu item');
    show.click();
  });
  await until('tray restore', () => window.evaluate(w => w.isVisible()), 15);
  console.log('PASS Show OpenPak restored the existing window');
}
module.exports = {observe, hidden};
