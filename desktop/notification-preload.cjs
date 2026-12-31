const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('voskToast', {
  onAdd: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const handler = (_event, payload) => callback(payload);
    ipcRenderer.on('vosk:toast-add', handler);
    return () => ipcRenderer.removeListener('vosk:toast-add', handler);
  },
  onRemove: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const handler = (_event, id) => callback(id);
    ipcRenderer.on('vosk:toast-remove', handler);
    return () => ipcRenderer.removeListener('vosk:toast-remove', handler);
  },
  onHideAll: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const handler = () => callback();
    ipcRenderer.on('vosk:toast-hide-all', handler);
    return () => ipcRenderer.removeListener('vosk:toast-hide-all', handler);
  },
  click: (id) => ipcRenderer.send('vosk:toast-click', id),
  dismiss: (id) => ipcRenderer.send('vosk:toast-dismiss', id),
  setHover: (id, hovered) => ipcRenderer.send('vosk:toast-hover', id, Boolean(hovered)),
  setFocusable: (id, active) => ipcRenderer.send('vosk:toast-focus', id, Boolean(active)),
  reply: (payload) => ipcRenderer.send('vosk:toast-reply', payload),
  mute: (payload) => ipcRenderer.send('vosk:toast-mute', payload),
  notifyCount: (count) => ipcRenderer.send('vosk:toast-count', Number(count) || 0),
  reportHeight: (height) => ipcRenderer.send('vosk:toast-resize', Number(height) || 0),
});
