const { app, BrowserWindow, shell, ipcMain } = require("electron");
const path = require("node:path");
const { Authflow } = require("prismarine-auth");
const { Launcher } = require("minecraft-launcher-core");

let launcher;
let activeWindow;
function send(channel, payload) { if (activeWindow && !activeWindow.isDestroyed()) activeWindow.webContents.send(channel, payload); }

ipcMain.handle("mc:login", async () => {
  try {
    const cache = path.join(app.getPath("userData"), "microsoft-auth");
    const flow = new Authflow("gorgonzola-client", cache, { flow: "live" }, (code) => {
      send("mc:device-code", { userCode: code.user_code, verificationUri: code.verification_uri });
    });
    const result = await flow.getMinecraftJavaToken({ fetchProfile: true });
    if (!result.profile || !result.token) throw new Error("To konto nie ma dostępu do Minecraft Java Edition.");
    return { ok: true, profile: { name: result.profile.name, id: result.profile.id }, token: result.token };
  } catch (error) { return { ok: false, error: error.message || "Logowanie Microsoft nie powiodło się." }; }
});

ipcMain.handle("mc:launch", async (_event, input) => {
  if (!input || typeof input.version !== "string" || !/^\d+\.\d+(\.\d+)?$/.test(input.version)) return { ok: false, error: "Wybierz poprawną wersję Minecraft Java." };
  if (!input.token || typeof input.token !== "string" || !input.profile || !input.profile.id || !input.profile.name) return { ok: false, error: "Najpierw zaloguj się na konto Microsoft posiadające Minecraft Java Edition." };
  try {
    launcher = new Launcher();
    launcher.on("debug", (message) => send("mc:log", String(message)));
    launcher.on("data", (message) => send("mc:log", String(message)));
    launcher.on("progress", (progress) => send("mc:progress", progress));
    launcher.on("close", (code) => send("mc:closed", { code }));
    const root = path.join(app.getPath("userData"), "minecraft");
    const authorization = {
      access_token: input.token, client_token: "", uuid: input.profile.id,
      name: input.profile.name, user_properties: "{}", meta: { type: "msa", demo: false }
    };
    await launcher.launch({
      authorization, root, version: { number: input.version, type: "release" },
      memory: { min: "2G", max: "4G" }
    });
    return { ok: true };
  } catch (error) { return { ok: false, error: error.message || "Nie udało się uruchomić Minecrafta." }; }
});

function createWindow() {
  const win = new BrowserWindow({
    width: 1240, height: 800, minWidth: 980, minHeight: 650,
    backgroundColor: "#0b0912", title: "Gorgonzola Client",
    webPreferences: { preload: path.join(__dirname, "preload.cjs"), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  activeWindow = win;
  win.loadFile(path.join(__dirname, "index.html"));
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://")) shell.openExternal(url);
    return { action: "deny" };
  });
}
app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
