'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('audioApi', { send: function (buf) { ipcRenderer.send('pcm', buf); } });
