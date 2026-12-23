const { contextBridge } = require("electron");
contextBridge.exposeInMainWorld("gorgonzola", { platform: process.platform, version: "0.1.0" });