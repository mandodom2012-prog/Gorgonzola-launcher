const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("gorgonzola", {
  platform: process.platform, version: "0.2.0",
  loginMicrosoft: () => ipcRenderer.invoke("mc:login"),
  launchMinecraft: (options) => ipcRenderer.invoke("mc:launch", options),
  onDeviceCode: (callback) => ipcRenderer.on("mc:device-code", (_event, data) => callback(data)),
  onProgress: (callback) => ipcRenderer.on("mc:progress", (_event, data) => callback(data)),
  onLog: (callback) => ipcRenderer.on("mc:log", (_event, data) => callback(data)),
  onClosed: (callback) => ipcRenderer.on("mc:closed", (_event, data) => callback(data))
});
