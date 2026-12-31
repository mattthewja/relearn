// The only calls the page can make to the rest of the app.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('relearn', {
  loadTopics: () => ipcRenderer.invoke('topics:load'),
  saveTopics: (topics) => ipcRenderer.invoke('topics:save', topics),
  showDataFile: () => ipcRenderer.invoke('data:show'),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setOpenAtLogin: (enabled) => ipcRenderer.invoke('settings:set-open-at-login', enabled),
});
