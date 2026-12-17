// The only things the window can do outside itself. main.js checks every one of them.
const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('sip', {
  do: (name, ...input) => ipcRenderer.invoke('do', name, input),
  on: run => { const hear = (_, event) => run(event); ipcRenderer.on('event', hear); return () => ipcRenderer.off('event', hear) },
})
