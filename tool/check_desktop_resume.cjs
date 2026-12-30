// Run the patched main, preload and gateway handlers without sleeping the host.
const assert = require('node:assert/strict');
const {EventEmitter} = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(process.argv[2]);
const ts = require(require.resolve('esbuild', {paths: [path.join(root, 'fluxer_app')]}));
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const main = read('fluxer_desktop/src/main/IpcHandlers.ts');
const preload = read('fluxer_desktop/src/preload/index.ts');
const dir = 'fluxer_app/src/features/gateway/transport/';
const socket = read(dir + 'GatewaySocket.ts');
const section = (src, start, end) => {
  const a = src.indexOf(start), b = src.indexOf(end, a + 1);
  assert(a >= 0 && b > a, start);
  return src.slice(a, b);
};
const powerMonitor = new EventEmitter(), ipcRenderer = new EventEmitter();
const window = new EventTarget(), document = new EventTarget();
document.visibilityState = 'hidden';
const navigator = {onLine: true};
let destroyed = false;
const win = {isDestroyed: () => destroyed, webContents: {
  isDestroyed: () => destroyed, send: name => ipcRenderer.emit(name, {}),
}};
const source = [
  section(main, 'function notifyGatewayResume', 'export function registerIpcHandlers'),
  section(main, "powerMonitor.on('resume'", ';') + ';',
  section(preload, "ipcRenderer.on('openpak:system-resume'", '\n});') + '\n});',
  read(dir + 'GatewayResumeListenerOwner.ts'),
  section(socket, 'export const GatewayState =', 'export type GatewayState'),
  'export class Probe {',
  section(socket, 'handleNetworkStatusChange(online:', 'private kickHeartbeat()'),
  '}',
].join('\n');
const moduleUnderTest = {exports: {}};
const ctx = vm.createContext({window, document, navigator, Event, powerMonitor, ipcRenderer,
  getMainWindow: () => win, module: moduleUnderTest, GatewayWireReadyState: {OPEN: 1}});
vm.runInContext(ts.transformSync(source, {loader:'ts', format:'cjs'}).code, ctx);
const {GatewayResumeListenerOwner, Probe, GatewayState} = moduleUnderTest.exports;
const owner = new GatewayResumeListenerOwner();
let current = true, age = 120000;
const events = [];
const probe = Object.assign(new Probe(), {
  log: {debug(){}, warn(){}, info(){}}, heartbeatIntervalMs: 30000,
  connectionState: GatewayState.Connected, socket: {readyState: 1},
  lastGatewayActivityAt: () => Date.now() - age,
  forceReconnect: () => events.push('reconnect'), kickHeartbeat: () => events.push('heartbeat'),
  emitDeferred(){}, resetBackoffInternal(){}, connect: () => events.push('connect'),
});
const install = () => owner.install({socket: probe, isCurrent: () => current});
const wake = (...expected) => {
  powerMonitor.emit('resume');
  assert.deepEqual(events.splice(0), expected);
};
install();
install();
wake('reconnect');
age = 10;
wake('heartbeat');
current = false;
wake();
current = true;
destroyed = true;
wake();
destroyed = false;
navigator.onLine = false;
probe.connectionState = GatewayState.Disconnected;
wake();
navigator.onLine = true;
window.dispatchEvent(new Event('online'));
assert.deepEqual(events.splice(0), ['connect']);
probe.isUserInitiatedDisconnect = true;
wake();
probe.connectionState = GatewayState.Connected;
owner.dispose();
wake();
vm.runInContext(section(main, "powerMonitor.off('resume'", ';'), ctx);
assert.equal(powerMonitor.listenerCount('resume'), 0);
console.log('PASS hidden wake, stale and fresh sockets, offline recovery, account retirement and cleanup');
