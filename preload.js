const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('ghost', {
  setOpacity: (val) => ipcRenderer.send('set-opacity', val),
  getOpacity: () => ipcRenderer.invoke('get-opacity'),
  close: () => ipcRenderer.send('close-app'),
  minimize: () => ipcRenderer.send('minimize-app'),
  onClickThroughChanged: (cb) => {
    ipcRenderer.on('click-through-changed', (_e, val) => cb(val));
  },
});
