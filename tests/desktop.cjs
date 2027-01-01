// SPDX-License-Identifier: AGPL-3.0-or-later
// Run only on a fresh desktop runner without a saved Community account.
const assert = require('node:assert/strict');
const {spawn} = require('node:child_process');
const {setTimeout: delay} = require('node:timers/promises');
const {_electron} = require('playwright-core');
const executablePath = process.argv[2];
const args = ['--lang=en-US', '--disable-gpu'];

async function until(description, probe, attempts = 60) {
  for (let i = 0; i < attempts; i++) {
    const value = await probe();
    if (value) return value;
    await delay(1000);
  }
  throw Error('Timed out waiting for ' + description);
}

async function test() {
  assert.equal(process.env.RUNNER_ENVIRONMENT, 'github-hosted');
  const app = await _electron.launch({executablePath, args, timeout: 60000});
  const child = app.process();
  try {
    const packaged = await app.evaluate(({app}) => ({packaged: app.isPackaged, version: app.getVersion()}));
    assert.deepEqual(packaged, {packaged: true, version: process.env.EXPECTED_VERSION});
    console.log('PASS packaged application boot');
    const page = await until('sign-in controls', async () => {
      for (const window of app.windows()) {
        const ready = await window.evaluate(() => {
          const text = document.body?.innerText || '';
          return /single sign-on provider|continue with openpak|sign in with your browser/i.test(text)
            && !/handoff initiation failed|HTTP 400|community unavailable/i.test(text);
        }).catch(() => false);
        if (ready) return window;
      }
    });
    const window = await app.browserWindow(page);
    const id = await window.evaluate(w => w.id);
    await until('visible sign-in window', () => window.evaluate(w => w.isVisible()));
    console.log('PASS sign-in screen');
    // Older downloadable previews predate the OpenPak Help menu.
    if (!/^0\.1\.[0-8]$/.test(packaged.version)) {
      const links = await app.evaluate(async ({Menu, shell}) => {
        const help = Menu.getApplicationMenu()?.items.find(item =>
          item.label.replace(/[&\u200c]/g, '') === 'Help');
        const destinations = [];
        const open = shell.openExternal;
        try {
          shell.openExternal = async url => { destinations.push(url); };
          for (const label of ['Website', 'GitHub', 'Report issue']) {
            const action = help?.submenu.items.find(item => item.label.replaceAll('&', '').toLowerCase() === label.toLowerCase());
            if (!action?.enabled || !action.visible) throw Error('Missing Help action ' + label);
            await action.click();
          }
        } finally {
          shell.openExternal = open;
        }
        return destinations;
      });
      assert.deepEqual(links, ['https://openpak.org/', 'https://github.com/openpak/community-desktop',
        'https://openpak.org/help']);
      console.log('PASS packaged Help menu routes to OpenPak');
    }
    await require('./tray.cjs').observe(app);
    async function requestClose() {
      if (process.platform === 'win32') {
        // A programmatic close is an external shutdown request on Windows.
        // A transitioning login panel can also render titlebar controls.
        const close = page.locator('button[data-window-control="close"]');
        const target = await until('unobstructed titlebar button', async () => {
          for (const button of await close.all()) {
            if (await button.evaluate(el => {
              const rect = el.getBoundingClientRect();
              const x = rect.left + rect.width / 2;
              const y = rect.top + rect.height / 2;
              return y < 60 && x > innerWidth - 100 && el.contains(document.elementFromPoint(x, y));
            })) return button;
          }
        }, 15);
        await target.click({timeout: 10000});
      } else {
        await window.evaluate(w => w.close());
      }
    }
    await requestClose();
    if (process.platform === 'linux') {
      // The isolated X server has no StatusNotifier host to restore a hidden app.
      await until('quit without a tray host', () => child.exitCode !== null || child.signalCode !== null, 15);
      assert.equal(child.exitCode, 0);
      console.log('PASS clean quit without a Linux tray host');
      return;
    }
    await until('cancelled first close', () => app.evaluate(() => globalThis.trayCheck.prompts.length === 1), 15);
    assert.ok(await window.evaluate((w, id) => !w.isDestroyed() && w.isVisible() && w.id === id, id));
    console.log('PASS Cancel preserved the original window');
    async function hide() {
      await requestClose();
      await until('close to background', () => window.evaluate(w => !w.isDestroyed() && !w.isVisible()), 15);
      console.log('PASS window hidden and process still running');
    }
    await hide();
    await require('./tray.cjs').hidden(app, page, window, until);
    await hide();
    assert.equal(await app.evaluate(() => globalThis.trayCheck.prompts.length), 2);
    const second = spawn(executablePath, args, {stdio: 'ignore'});
    try {
      await until('second launch to restore the original window', () => window.evaluate((w, id) =>
        !w.isDestroyed() && w.isVisible() && w.id === id, id), 30);
      await until('second process exit', () => second.exitCode !== null, 10);
      console.log('PASS second launch restored the same window');
    } finally {
      if (second.exitCode === null) second.kill();
    }
    if (process.platform !== 'linux') await require('./notifications.cjs')(app, page, window, until);
    await app.evaluate(() => {
      const quit = globalThis.trayCheck.menu.items.find(item => /^Quit\b/i.test(item.label));
      if (!quit) throw Error('Missing Quit menu item');
      setTimeout(() => quit.click(), 100);
    });
    await until('tray Quit', () => child.exitCode !== null || child.signalCode !== null, 15);
  } finally {
    if (child.exitCode === null && child.signalCode === null) await app.close();
  }
  assert.equal(child.exitCode, 0);
  console.log('PASS clean quit');
}
test().catch(error => {
  console.error(error.message.slice(0, 250));
  process.exitCode = 1;
});
