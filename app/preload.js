'use strict';
const { contextBridge, ipcRenderer } = require('electron');
const call = function (ch) { return function () { return ipcRenderer.invoke.apply(ipcRenderer, [ch].concat([].slice.call(arguments))); }; };
contextBridge.exposeInMainWorld('api', {
  state: call('state'), firewallStatus: call('firewallStatus'), netPrivate: call('netPrivate'), openFirewall: call('openFirewall'),
  scanTv: call('scanTv'), checkTv: call('checkTv'), inspectTv: call('inspectTv'), installTv: call('installTv'), launchTv: call('launchTv'),
  setAutostart: call('setAutostart'), setKeepAwake: call('setKeepAwake'), setupDone: call('setupDone'), pairApprove: call('pairApprove'), pairDeny: call('pairDeny'), setMonitor: call('setMonitor'), setLang: call('setLang'),
  copy: call('copy'), hide: call('hide'),
  onState: function (cb) { ipcRenderer.on('state', function (e, s) { cb(s); }); },
  onInstall: function (cb) { ipcRenderer.on('install', function (e, p) { cb(p); }); }
});
