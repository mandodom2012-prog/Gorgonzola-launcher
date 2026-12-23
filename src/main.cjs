const { app, BrowserWindow, shell, ipcMain, dialog, safeStorage } = require("electron");
const path = require("node:path");
const fs = require("node:fs/promises");
const crypto = require("node:crypto");
const { Authflow } = require("prismarine-auth");
const { Launcher } = require("minecraft-launcher-core");

let launcher, activeWindow;
const sessions = new Map();
let selectedAccountId = null;
const gameRoot = () => path.join(app.getPath("userData"), "minecraft");
const profilesRoot = () => path.join(app.getPath("userData"), "profiles");
function send(channel, payload) { if (activeWindow && !activeWindow.isDestroyed()) activeWindow.webContents.send(channel, payload); }
function safeId(value) { return String(value || "default").replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 48) || "default"; }
function profileRoot(id) { return path.join(profilesRoot(), safeId(id)); }
function accountFile() { return path.join(app.getPath("userData"), "accounts.enc"); }

async function saveAccounts() {
  if (!safeStorage.isEncryptionAvailable()) return;
  const rows = [...sessions.values()].map(s => ({ id:s.id, profile:s.profile, cacheId:s.cacheId, token:safeStorage.encryptString(s.token).toString("base64") }));
  await fs.writeFile(accountFile(), JSON.stringify({ selectedAccountId, rows }), { mode: 0o600 });
}
async function loadAccounts() {
  try {
    if (!safeStorage.isEncryptionAvailable()) return;
    const data = JSON.parse(await fs.readFile(accountFile(), "utf8"));
    for (const row of data.rows || []) sessions.set(row.id, { id:row.id, profile:row.profile, cacheId:row.cacheId, token:safeStorage.decryptString(Buffer.from(row.token,"base64")) });
    selectedAccountId = data.selectedAccountId && sessions.has(data.selectedAccountId) ? data.selectedAccountId : (sessions.keys().next().value || null);
  } catch {}
}
function publicAccounts() { return [...sessions.values()].map(s => ({ id:s.id, name:s.profile.name, uuid:s.profile.id })); }

ipcMain.handle("mc:login", async () => {
  try {
    const cacheId = crypto.randomUUID();
    const cache = path.join(app.getPath("userData"), "microsoft-auth", cacheId);
    const flow = new Authflow("gorgonzola-client", cache, { flow: "live" }, code => send("mc:device-code", { userCode:code.user_code, verificationUri:code.verification_uri }));
    const result = await flow.getMinecraftJavaToken({ fetchProfile:true });
    if (!result.profile || !result.token) throw new Error("To konto nie ma dostępu do Minecraft Java Edition.");
    const id = result.profile.id;
    sessions.set(id, { id, profile:{name:result.profile.name,id}, token:result.token, cacheId });
    selectedAccountId = id;
    await saveAccounts();
    return { ok:true, account:{id,name:result.profile.name,uuid:id}, accounts:publicAccounts() };
  } catch (e) { return { ok:false, error:e.message || "Logowanie Microsoft nie powiodło się." }; }
});
ipcMain.handle("mc:accounts", () => ({ accounts:publicAccounts(), selectedAccountId }));
ipcMain.handle("mc:select-account", async (_e,id) => {
  if (!sessions.has(id)) return {ok:false,error:"Nie znaleziono konta."};
  selectedAccountId=id; await saveAccounts(); return {ok:true};
});
ipcMain.handle("mc:remove-account", async (_e,id) => {
  sessions.delete(id); if(selectedAccountId===id) selectedAccountId=sessions.keys().next().value||null;
  await saveAccounts(); return {ok:true,accounts:publicAccounts(),selectedAccountId};
});

ipcMain.handle("mc:versions", async () => {
  const r=await fetch("https://piston-meta.mojang.com/mc/game/version_manifest_v2.json");
  if(!r.ok) throw new Error("Nie można pobrać listy wersji Minecrafta.");
  const data=await r.json(); return data.versions.filter(v=>v.type==="release").slice(0,80).map(v=>({id:v.id,type:v.type}));
});
ipcMain.handle("mc:launch", async (_e,input) => {
  const version=String(input?.version||"");
  if(!/^\d+\.\d+(\.\d+)?$/.test(version)) return {ok:false,error:"Wybierz poprawną wersję Minecraft Java."};
  const account=sessions.get(input?.accountId||selectedAccountId);
  if(!account) return {ok:false,error:"Najpierw zaloguj się na konto Microsoft posiadające Minecraft Java Edition."};
  try {
    if(account.cacheId) {
      const flow=new Authflow("gorgonzola-client",path.join(app.getPath("userData"),"microsoft-auth",account.cacheId),{flow:"live"});
      const refreshed=await flow.getMinecraftJavaToken({fetchProfile:true});
      if(refreshed?.token) { account.token=refreshed.token; await saveAccounts(); }
    }
    const loader=input.loader||"vanilla";
    if(!["vanilla","fabric"].includes(loader)) return {ok:false,error:"W tej wersji uruchamianie modów obsługuje Fabric. Forge i NeoForge nie są jeszcze podłączone do silnika."};
    const root=profileRoot(input.profileId||"default");
    let launchVersion={number:version,type:"release"};
    if(loader==="fabric") {
      const available=await fetch("https://meta.fabricmc.net/v2/versions/loader/"+encodeURIComponent(version));
      if(!available.ok) return {ok:false,error:"Nie udało się pobrać listy wersji Fabric."};
      const loaderRows=await available.json();
      const chosen=loaderRows.find(row=>row.loader?.stable)||loaderRows[0];
      if(!chosen?.loader?.version) return {ok:false,error:"Brak loadera Fabric dla tej wersji Minecrafta."};
      const meta=await fetch("https://meta.fabricmc.net/v2/versions/loader/"+encodeURIComponent(version)+"/"+encodeURIComponent(chosen.loader.version)+"/profile/json");
      if(!meta.ok) return {ok:false,error:"Nie udało się pobrać profilu Fabric dla tej wersji Minecrafta."};
      const profile=await meta.json();
      const versionId=profile.id;
      const versionsDir=path.join(root,"versions",versionId);
      await fs.mkdir(versionsDir,{recursive:true});
      await fs.writeFile(path.join(versionsDir,versionId+".json"),JSON.stringify(profile,null,2));
      launchVersion={number:versionId,type:"custom"};
    }
    launcher=new Launcher();
    launcher.on("debug",m=>send("mc:log",String(m))); launcher.on("data",m=>send("mc:log",String(m)));
    launcher.on("progress",p=>send("mc:progress",p)); launcher.on("close",code=>send("mc:closed",{code}));
    await launcher.launch({authorization:{access_token:account.token,client_token:"",uuid:account.profile.id,name:account.profile.name,user_properties:"{}",meta:{type:"msa",demo:false}},root,version:launchVersion,memory:{min:String(input.minRam||"2G"),max:String(input.maxRam||"4G")}});
    return {ok:true};
  } catch(e) { return {ok:false,error:e.message||"Nie udało się uruchomić Minecrafta."}; }
});

async function modrinth(url) {
  const r=await fetch(url, {headers:{"User-Agent":"GorgonzolaClient/0.3.0 (launcher)"}});
  if(!r.ok) throw new Error("Modrinth zwrócił błąd HTTP "+r.status);
  return r.json();
}
ipcMain.handle("mods:search", async (_e,{query="",loader="",gameVersion=""}={}) => {
  const facets=[["project_type:mod"]]; if(loader) facets.push(["categories:"+loader]); if(gameVersion) facets.push(["versions:"+gameVersion]);
  const u="https://api.modrinth.com/v2/search?"+new URLSearchParams({query,facets:JSON.stringify(facets),limit:"24",index:"relevance"});
  const data=await modrinth(u); return data.hits.map(m=>({id:m.project_id,slug:m.slug,title:m.title,description:m.description,downloads:m.downloads,icon:m.icon_url}));
});
ipcMain.handle("mods:list", async (_e,{profileId="default"}={}) => {
  const dir=path.join(profileRoot(profileId),"mods"); await fs.mkdir(dir,{recursive:true});
  const names=await fs.readdir(dir); const rows=[];
  for(const name of names) if(name.toLowerCase().endsWith(".jar")) { const st=await fs.stat(path.join(dir,name)); rows.push({name,size:st.size}); }
  return rows;
});
ipcMain.handle("mods:install", async (_e,{projectId,profileId="default",gameVersion,loader="fabric"}={}) => {
  if(!/^[\w-]+$/.test(String(projectId))) throw new Error("Nieprawidłowy identyfikator projektu.");
  if(!/^\d+\.\d+(\.\d+)?$/.test(String(gameVersion))) throw new Error("Wybierz wersję Minecrafta.");
  if(!["fabric","forge","neoforge","quilt"].includes(loader)) throw new Error("Wybierz loader modów.");
  const versions=await modrinth("https://api.modrinth.com/v2/project/"+encodeURIComponent(projectId)+"/version?"+new URLSearchParams({game_versions:JSON.stringify([gameVersion]),loaders:JSON.stringify([loader])}));
  const version=versions.find(v=>v.files?.some(f=>f.primary))||versions[0];
  if(!version) throw new Error("Brak wersji moda zgodnej z wybraną wersją gry i loaderem.");
  const dir=path.join(profileRoot(profileId),"mods"); await fs.mkdir(dir,{recursive:true});
  const installed=[];
  async function addVersion(v,depth=0) {
    if(depth>8) return;
    for(const dep of v.dependencies||[]) if(dep.dependency_type==="required" && dep.project_id) {
      const depVersions=await modrinth("https://api.modrinth.com/v2/project/"+encodeURIComponent(dep.project_id)+"/version?"+new URLSearchParams({game_versions:JSON.stringify([gameVersion]),loaders:JSON.stringify([loader])}));
      if(depVersions[0]) await addVersion(depVersions[0],depth+1);
    }
    const file=v.files?.find(f=>f.primary)||v.files?.[0]; if(!file) return;
    const filename=path.basename(file.filename).replace(/[^a-zA-Z0-9._-]/g,"_");
    const target=path.join(dir,filename);
    if(installed.includes(filename)) return;
    if(!(await fs.stat(target).catch(()=>null))) {
      const response=await fetch(file.url); if(!response.ok) throw new Error("Nie udało się pobrać "+filename);
      const bytes=Buffer.from(await response.arrayBuffer());
      if(file.hashes?.sha512 && crypto.createHash("sha512").update(bytes).digest("hex")!==file.hashes.sha512) throw new Error("Weryfikacja pliku nie powiodła się: "+filename);
      await fs.writeFile(target,bytes);
    }
    installed.push(filename);
  }
  await addVersion(version); return {ok:true,files:installed};
});
ipcMain.handle("mods:remove", async (_e,{profileId="default",name}={}) => {
  const safe=path.basename(String(name||"")); if(!safe.toLowerCase().endsWith(".jar")) throw new Error("Nieprawidłowy plik moda.");
  await fs.rm(path.join(profileRoot(profileId),"mods",safe),{force:true}); return {ok:true};
});
ipcMain.handle("files:import", async (_e,{kind="mod",profileId="default"}={}) => {
  const config={
    mod:{title:"Plik moda JAR",extensions:["jar"],folder:"mods"},
    resourcepack:{title:"Paczka zasobów ZIP",extensions:["zip"],folder:"resourcepacks"},
    shader:{title:"Shader ZIP",extensions:["zip"],folder:"shaderpacks"}
  }[kind];
  if(!config) return {ok:false,error:"Nieznany typ pliku."};
  const choice=await dialog.showOpenDialog({properties:["openFile","multiSelections"],filters:[{name:config.title,extensions:config.extensions}]});
  if(choice.canceled) return {ok:false,cancelled:true};
  const dir=path.join(profileRoot(profileId),config.folder); await fs.mkdir(dir,{recursive:true});
  const imported=[];
  for(const source of choice.filePaths) {
    const name=path.basename(source).replace(/[^a-zA-Z0-9._-]/g,"_");
    await fs.copyFile(source,path.join(dir,name)); imported.push(name);
  }
  return {ok:true,files:imported};
});
ipcMain.handle("files:list", async (_e,{kind="resourcepack",profileId="default"}={}) => {
  const folder={resourcepack:"resourcepacks",shader:"shaderpacks"}[kind];
  if(!folder) return [];
  const dir=path.join(profileRoot(profileId),folder); await fs.mkdir(dir,{recursive:true});
  return (await fs.readdir(dir)).filter(n=>n.toLowerCase().endsWith(".zip"));
});
ipcMain.handle("files:remove", async (_e,{kind="resourcepack",profileId="default",name}={}) => {
  const folder={resourcepack:"resourcepacks",shader:"shaderpacks"}[kind];
  const safe=path.basename(String(name||""));
  if(!folder||!safe.toLowerCase().endsWith(".zip")) return {ok:false,error:"Nieprawidłowy plik."};
  await fs.rm(path.join(profileRoot(profileId),folder,safe),{force:true}); return {ok:true};
});

ipcMain.handle("mc:upload-skin", async (_e,{accountId,variant}={}) => {
  const account=sessions.get(accountId||selectedAccountId); if(!account) return {ok:false,error:"Zaloguj się na konto Microsoft."};
  const choice=await dialog.showOpenDialog({properties:["openFile"],filters:[{name:"Skórka Minecraft (PNG)",extensions:["png"]}]});
  if(choice.canceled||!choice.filePaths[0]) return {ok:false,cancelled:true};
  const bytes=await fs.readFile(choice.filePaths[0]); if(bytes.length>1024*1024) return {ok:false,error:"Plik PNG jest zbyt duży (limit 1 MB)."};
  const form=new FormData(); form.append("variant",variant==="slim"?"slim":"classic"); form.append("file",new Blob([bytes],{type:"image/png"}),"skin.png");
  const response=await fetch("https://api.minecraftservices.com/minecraft/profile/skins",{method:"POST",headers:{Authorization:"Bearer "+account.token},body:form});
  if(!response.ok) return {ok:false,error:"Microsoft nie przyjął skórki (HTTP "+response.status+")."};
  return {ok:true};
});

function createWindow() {
 const win=new BrowserWindow({width:1240,height:800,minWidth:980,minHeight:650,backgroundColor:"#0b0912",title:"Gorgonzola Client",webPreferences:{preload:path.join(__dirname,"preload.cjs"),contextIsolation:true,nodeIntegration:false,sandbox:true}});
 activeWindow=win; win.loadFile(path.join(__dirname,"index.html"));
 win.webContents.setWindowOpenHandler(({url})=>{if(url.startsWith("https://"))shell.openExternal(url);return{action:"deny"};});
}
app.whenReady().then(async()=>{await loadAccounts();createWindow();app.on("activate",()=>{if(BrowserWindow.getAllWindows().length===0)createWindow();});});
app.on("window-all-closed",()=>{if(process.platform!=="darwin")app.quit();});
