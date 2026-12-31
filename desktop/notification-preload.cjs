const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('voskToast', {
  onPayload: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const handler = (_event, payload) => callback(payload);
    ipcRenderer.on('vosk:toast-payload', handler);
    return () => ipcRenderer.removeListener('vosk:toast-payload', handler);
  },
  onHide: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const handler = () => callback();
    ipcRenderer.on('vosk:toast-hide', handler);
    return () => ipcRenderer.removeListener('vosk:toast-hide', handler);
  },
  click: (id) => ipcRenderer.send('vosk:toast-click', id),
  dismiss: (id) => ipcRenderer.send('vosk:toast-dismiss', id),
  setHover: (hovered) => ipcRenderer.send('vosk:toast-hover', Boolean(hovered)),
});
