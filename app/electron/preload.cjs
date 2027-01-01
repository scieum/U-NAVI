const { contextBridge, ipcRenderer } = require('electron');

if (process.isMainFrame && location.protocol === 'app:' && location.host === 'unavi') {
  contextBridge.exposeInMainWorld('unaviUpdates', {
    subscribe(listener) {
      let active = true;
      const handle = (_event, state) => listener(state);
      ipcRenderer.on('updates:state', handle);
      // The check may have completed before React mounted.
      ipcRenderer.invoke('updates:action', 'snapshot').then(state => {
        if (active && state) listener(state);
      }).catch(() => {});
      return () => { active = false; ipcRenderer.removeListener('updates:state', handle); };
    },
    check: () => ipcRenderer.invoke('updates:action', 'check'),
    download: version => ipcRenderer.invoke('updates:action', 'download', version),
    install: version => ipcRenderer.invoke('updates:action', 'install', version),
  });
}
