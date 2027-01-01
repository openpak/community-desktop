// SPDX-License-Identifier: AGPL-3.0-or-later
// Exercise the packaged Windows/macOS handler without posting to the OS.
const assert = require('node:assert/strict');

module.exports = async function checkNotifications(app, page, window, until) {
  const id = 'test-dm';
  const route = '/channels/@me/222';
  const account = 'test-player-b';
  await window.evaluate(w => w.hide());
  await until('hidden before notification', () => window.evaluate(w => !w.isVisible()), 10);
  await app.evaluate(({Notification}) => {
    const proto = Notification.prototype;
    const state = globalThis.notificationCheck = {
      shown: [], closed: [], show: proto.show, close: proto.close,
    };
    if (!Notification.isSupported()) throw Error('Electron notifications unavailable');
    proto.show = function () { state.shown.push(this); };
    proto.close = function () { state.closed.push(state.shown.indexOf(this)); };
  });
  try {
    await page.evaluate(() => {
      const events = window.notificationEvents = [];
      window.stopNotificationCheck = window.electron.onNotificationClick((...event) => events.push(event));
    });
    async function show(url, accountKey) {
      const result = await page.evaluate(options => window.electron.showNotification(options),
        {id, url, accountKey, title: 'Test player', body: 'Test DM'});
      assert.equal(result.id, id);
    }
    await show('/channels/@me/111', 'test-player-a');
    await page.evaluate(id => window.electron.closeNotification(id), id);
    await show('/channels/@me/111', 'test-player-a');
    await show(route, account);
    const captured = await app.evaluate(() => {
      const {shown, closed} = globalThis.notificationCheck;
      return {closed, alerts: shown.map(n => [n.title, n.body, n.silent])};
    });
    assert.deepEqual(captured, {closed: [0, 1], alerts: Array(3).fill(['Test player', 'Test DM', true])});
    // A late dismissal or click on either superseded object must leave the new target intact.
    await app.evaluate(() => {
      for (const old of globalThis.notificationCheck.shown.slice(0, 2)) {
        old.emit('close');
        old.emit('click');
      }
    });
    assert.equal(await window.evaluate(w => w.isVisible()), false);
    assert.deepEqual(await page.evaluate(() => window.notificationEvents), []);
    console.log('PASS dismissed and replaced alerts leave the app hidden');
    await app.evaluate(() => {
      const active = globalThis.notificationCheck.shown[2];
      active.emit('click');
      active.emit('click');
    });
    await until('notification restore', () => window.evaluate(w => w.isVisible()), 10);
    await until('notification account and DM', () => page.evaluate(() => window.notificationEvents.length), 10);
    assert.deepEqual(await page.evaluate(() => window.notificationEvents), [[id, route, account]]);
    console.log('PASS synthetic notification click restores the window and delivers one current account and DM route');
  } finally {
    await app.evaluate(({Notification}) => {
      const state = globalThis.notificationCheck;
      Notification.prototype.show = state.show;
      Notification.prototype.close = state.close;
      delete globalThis.notificationCheck;
    });
    await page.evaluate(() => {
      window.stopNotificationCheck?.();
      delete window.stopNotificationCheck;
      delete window.notificationEvents;
    });
  }
};
