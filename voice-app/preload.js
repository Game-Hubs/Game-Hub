// Preload bridge: exposes a minimal, safe API to the renderer.
// Renderer has NO node access; everything goes through this surface.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('voiceApp', {
    askMicPermission: () => ipcRenderer.invoke('mic-permission'),
    openExternal: (url) => ipcRenderer.invoke('open-external', url),
    version: '0.1.0-beta',
    platform: process.platform
});
