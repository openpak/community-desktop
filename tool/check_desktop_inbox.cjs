// Exercise the patched Fluxer renderer with a fake tray and no live account.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(process.argv[2], 'fluxer_app');
const ts = require(require.resolve('esbuild', {paths: [root]}));
function load(file, deps) {
  const src = fs.readFileSync(path.join(root, 'src/features', file), 'utf8');
  const {code} = ts.transformSync(src, {loader: 'tsx', format: 'cjs', target: 'es2022'});
  const module = {exports: {}};
  vm.runInNewContext(code, {
    module, crypto: require('node:crypto').webcrypto,
    React: {createElement: (_, props) => props},
    require: name => ({__esModule: true, ...deps[name.split('/').pop()]}),
  });
  return module.exports;
}
const auth = {isAuthenticated: false, currentUserId: null};
let scope, click, refresh, confirm, acknowledgements = [], skip = false;
const commands = load('inbox/commands/InboxCommands.tsx', {
  macro: {msg: value => value},
  UnreadChannelsContent: {getMarkableUnreadChannels: () => [{id: 'eligible'}]},
  Inbox: {default: {
    get skipMarkAllAsReadConfirmation() { return skip; },
    setSkipMarkAllAsReadConfirmation: value => {skip = value;},
  }},
  ReadStateCommands: {bulkAckChannels: () => assert.fail('tray bypassed selection')},
  ModalCommands: {modal: render => render(), push: props => {confirm = props.onPrimary;}},
});
const accounts = {isLoading: false, currentAccountKey: 'active'};
const connection = {isReady: true, isConnected: true, foregroundAccountKey: 'active'};
const statuses = [];
const bridge = load('platform/utils/DesktopTrayBridge.ts', {
  InboxCommands: commands,
  DesktopInboxBadge: {prepareDesktopRead: (ids, current) => async () => {
    if (current()) acknowledgements.push([...ids]);
  }},
  GatewaySessionPool: {default: {foregroundConnection: connection}},
  Accounts: {default: accounts},
  StatusExpiry: {default: {setActiveStatusExpiry: change => statuses.push(change.status)}},
  Authentication: {default: auth},
  NativeUtils: {isDesktop: () => true, getElectronAPI: () => ({
    onTrayAction: cb => {click = cb; return () => {};},
    setTrayRuntimeState: state => {if ('inboxScope' in state) scope = state.inboxScope;},
  })},
  core: {i18n: {_: value => value}},
  mobx: {reaction: (read, push) => {refresh = push; push(); return () => {};}},
  AppLogger: {Logger: class {}},
  ClientInfo: {getClientInfo: async () => ({}), formatClientBuildInfo: () => ''},
  VoiceRuntime: {default: {engine: null, connection: {connected: false, channelId: null}}},
  LocalVoiceState: {default: {getSelfMute: () => false, getSelfDeaf: () => false}},
  UserSettings: {default: {}}, Presence: {default: {getStatus: () => 'online'}},
  StatusConstants: {StatusTypes: {ONLINE: 'online'}},
  StreamerMode: {default: {}}, ThemeSettingsState: {default: {}},
});
const dispose = bridge.initializeDesktopTrayBridge();
const action = () => ({action: 'mark-inbox-read', scope});
assert.equal(scope, null);
click(action());
assert.equal(confirm, undefined);
auth.currentUserId = 'first-player';
auth.isAuthenticated = true;
refresh();
const status = () => ({action: 'set-status', status: 'dnd', scope});
for (const [key, unavailable] of [['isReady', false], ['isConnected', false], ['foregroundAccountKey', 'other']]) {
  const prior = connection[key];
  const stale = status();
  const read = action();
  click(read);
  assert.equal(typeof confirm, 'function');
  connection[key] = unavailable;
  click(stale);
  confirm(true);
  assert.equal(skip, false);
  assert.deepEqual(acknowledgements, []);
  refresh();
  assert.equal(scope, null);
  connection[key] = prior;
  refresh();
  assert.ok(scope && scope !== stale.scope);
  confirm = undefined;
  click(stale);
  click(read);
  assert.equal(confirm, undefined);
  assert.deepEqual(statuses, []);
}
console.log('PASS offline, unready and mismatched connections discard clicks and confirmations');
const firstStatus = status();
click(firstStatus);
assert.deepEqual(statuses, ['dnd']);
const first = action();
assert.ok(first.scope && !first.scope.includes(auth.currentUserId));
refresh();
assert.equal(scope, first.scope);
click(first);
assert.deepEqual(acknowledgements, []);
auth.currentUserId = 'second-player';
click(firstStatus);
confirm(true);
assert.equal(skip, false);
refresh();
assert.notEqual(scope, first.scope);
confirm = undefined;
click(first);
assert.equal(confirm, undefined);
click(action());
confirm(true);
assert.deepEqual(acknowledgements, [['eligible']]);
assert.equal(skip, true);
click(action());
assert.equal(acknowledgements.length, 2);
click(firstStatus);
click({...status(), scope: undefined});
const beforeSwitch = status();
accounts.isLoading = true;
click(beforeSwitch);
refresh();
assert.equal(scope, null);
accounts.isLoading = false;
refresh();
click(beforeSwitch);
assert.deepEqual(statuses, ['dnd']);
const second = action();
auth.isAuthenticated = false;
refresh();
assert.equal(scope, null);
click(second);
auth.isAuthenticated = true;
refresh();
click(second);
click({...status(), scope: second.scope});
const current = status();
click(current);
dispose();
click(current);
assert.deepEqual(statuses, ['dnd', 'dnd']);
assert.equal(scope, null);
assert.equal(acknowledgements.length, 2);
console.log('PASS tray inbox confirmation, preferences, account changes, logout and disposal');

// Exercise the actual menu callback, including Linux's deferred action.
const tray = fs.readFileSync(path.resolve(process.argv[2], 'fluxer_desktop/src/main/DesktopTray.ts'), 'utf8');
const item = tray.match(/\{\s*label: labels\.read,[\s\S]*?\n\t\t\},/);
assert.ok(item);
const trayState = {inboxScope: null};
let ready = false, delayed;
const order = [];
const menu = () => vm.runInNewContext('(' + item[0].slice(0, -1) + ')', {
  labels: {read: 'Marcar como leído'}, scope: trayState.inboxScope, trayState, runTrayMenuAction: fn => {delayed = fn;},
  getLiveMainWindow: () => ({}), canSendTrayAction: () => ready,
  ensureMainWindowVisible: () => order.push('restore'),
  sendTrayAction: (_, payload) => order.push([payload.action, payload.scope]),
});
assert.equal(menu().enabled, false);
trayState.inboxScope = 'one';
assert.equal(menu().enabled, true);
menu().click();
delayed();
ready = true;
assert.deepEqual(order, []);
menu().click();
trayState.inboxScope = 'two';
delayed();
assert.deepEqual(order, []);
menu().click();
delayed();
assert.deepEqual(order, ['restore', ['mark-inbox-read', 'two']]);
console.log('PASS tray restore, disabled state, discarded stale and offline clicks');

// Run the actual status menu callback, deferring execution until after the click.
const statusItem = tray.match(/const statusItem = [^\n]+ => \(([\s\S]*?)\n\t}\);/);
assert.ok(statusItem);
const changes = [];
const presence = () => vm.runInNewContext('(' + statusItem[1] + '})', {
  scope: trayState.inboxScope, trayState, status: 'dnd', label: 'Do not disturb',
  runTrayMenuAction: fn => {delayed = fn;},
  getLiveMainWindow: () => ({}), canSendTrayAction: () => ready,
  sendTrayAction: (_, payload) => changes.push([payload.action, payload.status, payload.scope]),
});
trayState.inboxScope = null;
trayState.presenceStatus = 'dnd';
assert.equal(presence().enabled, false);
assert.equal(presence().checked, false);
trayState.inboxScope = 'one';
assert.equal(presence().enabled, true);
presence().click();
trayState.inboxScope = 'two';
delayed();
ready = false;
presence().click();
delayed();
assert.deepEqual(changes, []);
ready = true;
presence().click();
delayed();
assert.deepEqual(changes, [['set-status', 'dnd', 'two']]);
console.log('PASS player-bound status, deferred selection, switching and reload');

// Real MobX reactions, no real player or server. The renderer must consume
// read-state changes even while its window is hidden and the list starts empty.
const mobx = require(require.resolve('mobx', {paths: [root]}));
const state = mobx.observable({
  version: 0, pending: false, loggedIn: true, connected: true, ready: true, switching: false,
  account: 'a', gateway: 'a', notifications: true, badges: true, presence: 'online',
  streamer: false, muted: false, blocked: false, visible: true, accessible: true,
  gate: false, dmsDisabled: false, threadMuted: false, member: true, inbox: true,
});
const unread = new Set();
const mentioned = new Set();
const channels = new Map();
const batches = [];
let afterBatch;
const {observeDesktopInbox, prepareDesktopRead} = load('openpak/DesktopInboxBadge.ts', {
  mobx,
  ReadStateCommands: {bulkAckEntries: async entries => {
    batches.push(Array.from(entries, e => [e.channelId, e.messageId]));
    await Promise.resolve();
    afterBatch?.();
  }},
  Accounts: {default: {get isLoading() {return state.switching;}, get currentAccountKey() {return state.account;}}},
  Authentication: {default: {get isAuthenticated() {return state.loggedIn;}, currentUserId: 'player'}},
  GatewaySessionPool: {default: {foregroundConnection: {
    get isReady() {return state.ready;}, get isConnected() {return state.connected;},
    get foregroundAccountKey() {return state.gateway;},
  }}},
  Notification: {default: {
    get browserNotificationsEnabled() {return state.notifications;},
    get unreadMessageBadgeEnabled() {return state.badges;},
  }},
  LocalPresence: {default: {getStatus: () => state.presence}},
  StreamerMode: {default: {get shouldDisableNotifications() {return state.streamer;}}},
  StatusConstants: {StatusTypes: {DND: 'dnd'}},
  RuntimeConfig: {default: {get directMessagesDisabled() {return state.dmsDisabled;}}},
  Relationships: {default: {
    getRelationships: () => state.pending ? [{type: 3}] : [], isBlocked: () => state.blocked,
  }},
  UserConstants: {RelationshipTypes: {INCOMING_REQUEST: 3}},
  ReadStates: {default: {
    get version() {return state.version;}, getChannelIds: () => [...channels.keys()], lastMessageId: id => channels.get(id)?.lastMessageId,
    hasUnread: id => unread.has(id), getMentionCount: id => mentioned.has(id) ? 7 : 0,
  }},
  Channels: {default: {getChannel: id => state.visible && channels.get(id)}},
  UserGuildSettings: {default: {
    isMutedAtAnyLevel: () => state.muted, shouldShowChannelInUnreadInbox: () => state.inbox,
  }},
  GuildMatureContentAgree: {default: {shouldShowGate: () => state.gate}},
  ChannelConstants: {Permissions: {VIEW_CHANNEL: 1n}},
  Permission: {default: {can: () => state.accessible}},
  ThreadMemberships: {default: {isMember: () => state.member}},
  ThreadNotificationUtils: {isThreadMuted: () => state.threadMuted},
});
const dots = [];
const stop = observeDesktopInbox(value => dots.push(value));
const expect = value => assert.equal(dots.at(-1), value);
function change(update) {mobx.runInAction(() => Object.assign(state, update));}
function publish() {change({version: state.version + 1});}
function suppress(key, value) {
  const prior = state[key];
  change({[key]: value});
  expect(0);
  change({[key]: prior});
  expect(-1);
}
expect(0);
channels.set('dm', {isPrivate: () => true, isDM: () => true, isPersonalNotes: () => false, getRecipientId: () => 'friend'});
unread.add('dm');
mentioned.add('dm');
publish();
expect(-1);
for (const key of ['connected', 'ready', 'loggedIn', 'notifications', 'badges', 'visible', 'inbox']) suppress(key, false);
for (const key of ['switching', 'streamer', 'dmsDisabled', 'blocked', 'muted', 'gate']) suppress(key, true);
suppress('presence', 'dnd');
suppress('gateway', 'another-account');
unread.clear();
mentioned.clear();
publish();
expect(0);
channels.set('thread', {guildId: 'community', isPrivate: () => false, isThread: () => true});
unread.add('thread');
publish();
expect(-1);
suppress('accessible', false);
suppress('member', false);
suppress('threadMuted', true);
unread.clear();
publish();
expect(0);
change({pending: true});
expect(-1);
stop();
expect(0);
const length = dots.length;
change({pending: false});
change({pending: true});
assert.equal(dots.length, length);
assert.ok(dots.every(value => value === 0 || value === -1));
console.log('PASS active account, first DM, remote read, mutes, permission loss, reconnect and disposal');

async function verifyReadSelection() {
  change({pending: false});
  const direct = channels.get('dm');
  const thread = channels.get('thread');
  direct.lastMessageId = 'before';
  thread.lastMessageId = 'topic';
  unread.add('dm');
  unread.add('thread');
  const select = () => prepareDesktopRead(['dm', 'thread'], () => true);
  const old = select();
  direct.lastMessageId = 'new';
  change({accessible: false});
  await old();
  assert.equal(batches.length, 0);
  change({blocked: true});
  assert.equal(select(), null);
  change({accessible: true, blocked: false});
  const active = select();
  unread.delete('thread');
  await active();
  assert.deepEqual(batches, [[['dm', 'new']]]);
  const muted = select();
  change({muted: true});
  await muted();
  assert.equal(batches.length, 1);
  change({muted: false});
  const ids = Array.from({length: 101}, (_, i) => String(i));
  for (const id of ids) {
    channels.set(id, {...direct});
    unread.add(id);
  }
  let samePlayer = true;
  afterBatch = () => {samePlayer = false;};
  await prepareDesktopRead(ids, () => samePlayer)();
  assert.equal(batches.length, 2);
  assert.equal(batches[1].length, 100);
  afterBatch = () => {channels.get('100').lastMessageId = 'arrived';};
  await prepareDesktopRead(ids, () => true)();
  assert.equal(batches.length, 3);
  assert.equal(batches[2].length, 100);
  console.log('PASS delayed confirmation, remote read, changed permissions, mute, new traffic and account switch between batches');
}
verifyReadSelection().catch(error => {console.error(error); process.exitCode = 1;});
