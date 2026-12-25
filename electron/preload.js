const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("desktop", {
  alert: (message) => { ipcRenderer.sendSync("dialog", "alert", message); },
  confirm: (message) => ipcRenderer.sendSync("dialog", "confirm", message),
});
