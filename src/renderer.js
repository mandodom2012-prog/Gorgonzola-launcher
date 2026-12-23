const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const pages=["home","mods","profiles","settings"];
function navigate(page){pages.forEach(p=>$("#page-"+p).classList.toggle("active",p===page));$$(".nav").forEach(b=>b.classList.toggle("active",b.dataset.page===page));$("#crumb").textContent=page.toUpperCase();}
$$(".nav").forEach(b=>b.addEventListener("click",()=>navigate(b.dataset.page)));
$$("[data-goto]").forEach(b=>b.addEventListener("click",()=>navigate(b.dataset.goto)));
$("#go-mods").addEventListener("click",()=>navigate("mods"));$("#go-settings").addEventListener("click",()=>navigate("settings"));
function escapeHtml(v){return String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
let profiles=JSON.parse(localStorage.getItem("gorgonzola-profiles")||'["Vanilla","Fabric - FPS"]');
let activeProfile=profiles[0]||"default";
function profileId(){return activeProfile;}
function renderProfiles(){
 $("#profile-list").innerHTML=profiles.map((name,i)=>'<div class="profile-item '+(name===activeProfile?'selected-profile':'')+'"><div><b>'+escapeHtml(name)+'</b><br><small>Profil lokalny · osobny katalog modów</small></div><div><button data-use="'+i+'">WYBIERZ</button> <button data-remove="'+i+'">USUŃ</button></div></div>').join("")||'<p class="empty">Nie masz jeszcze profili. Dodaj pierwszy powyżej.</p>';
 $$("[data-remove]").forEach(b=>b.addEventListener("click",()=>{const name=profiles.splice(Number(b.dataset.remove),1)[0];if(activeProfile===name)activeProfile=profiles[0]||"default";saveProfiles();refreshPacks();refreshInstalled();}));
 $$("[data-use]").forEach(b=>b.addEventListener("click",()=>{activeProfile=profiles[Number(b.dataset.use)];renderProfiles();refreshInstalled();refreshPacks();}));
}
function saveProfiles(){localStorage.setItem("gorgonzola-profiles",JSON.stringify(profiles));renderProfiles();}
$("#add-profile").addEventListener("click",()=>{const n=$("#profile-name").value.trim();if(!n)return;if(profiles.some(p=>p.toLowerCase()===n.toLowerCase())){alert("Taki profil już istnieje.");return;}profiles.push(n);activeProfile=n;$("#profile-name").value="";saveProfiles();refreshInstalled();});renderProfiles();

async function searchMods(query){
 const results=$("#mod-results");results.innerHTML='<p class="empty">Ładowanie katalogu Modrinth…</p>';$("#results-label").textContent="Wyniki wyszukiwania";
 try{
  const data=await window.gorgonzola.searchMods({query,loader:$("#loader").value,gameVersion:$("#mc-version").value});
  if(!data.length){results.innerHTML='<p class="empty">Nie znaleziono modów.</p>';return;}
  results.innerHTML=data.map(mod=>'<article class="mod-card">'+(mod.icon?'<img src="'+escapeHtml(mod.icon)+'" alt="">':'<div class="mod-placeholder">✦</div>')+'<div><h3>'+escapeHtml(mod.title)+'</h3><p>'+escapeHtml(mod.description||"Brak opisu")+' · '+Number(mod.downloads).toLocaleString("pl-PL")+' pobrań</p></div><button class="install-mod" data-project="'+escapeHtml(mod.id)+'">INSTALUJ</button><a href="https://modrinth.com/mod/'+encodeURIComponent(mod.slug)+'" target="_blank" rel="noreferrer">INFO ↗</a></article>').join("");
  $$(".install-mod").forEach(btn=>btn.addEventListener("click",async()=>{btn.disabled=true;btn.textContent="POBIERANIE…";try{const result=await window.gorgonzola.installMod({projectId:btn.dataset.project,profileId:profileId(),gameVersion:$("#mc-version").value,loader:$("#loader").value||"fabric"});btn.textContent="GOTOWE";$("#results-label").textContent="Pobrano: "+result.files.join(", ");refreshInstalled();}catch(e){btn.disabled=false;btn.textContent="PONÓW";alert("Nie udało się zainstalować moda: "+e.message);}}));
 }catch(e){results.innerHTML='<p class="empty">Nie udało się pobrać katalogu. '+escapeHtml(e.message)+'</p>';}
}
$("#search-btn").addEventListener("click",()=>{const q=$("#mod-search").value.trim();if(q)searchMods(q);});
$("#mod-search").addEventListener("keydown",e=>{if(e.key==="Enter")$("#search-btn").click();});
$$(".suggestion").forEach(b=>b.addEventListener("click",()=>{$("#mod-search").value=b.dataset.query;searchMods(b.dataset.query);}));
async function refreshInstalled(){
 try{const mods=await window.gorgonzola.listMods({profileId:profileId()});$("#installed-mods").innerHTML=mods.length?mods.map(m=>'<article class="mod-card"><div class="mod-placeholder">JAR</div><div><h3>'+escapeHtml(m.name)+'</h3><p>'+Math.round(m.size/1024)+' KB · profil '+escapeHtml(activeProfile)+'</p></div><button class="remove-mod" data-name="'+escapeHtml(m.name)+'">USUŃ</button></article>').join(""):'<p class="empty">Brak modów w tym profilu.</p>';
 $$(".remove-mod").forEach(b=>b.addEventListener("click",async()=>{await window.gorgonzola.removeMod({profileId:profileId(),name:b.dataset.name});refreshInstalled();}));
 }catch(e){$("#installed-mods").innerHTML='<p class="empty">'+escapeHtml(e.message)+'</p>';}
}
$("#refresh-installed").addEventListener("click",refreshInstalled);refreshInstalled();


$("#import-jar").addEventListener("click",async()=>{try{const x=await window.gorgonzola.importFiles({kind:"mod",profileId:profileId()});if(x.ok)refreshInstalled();}catch(e){alert(e.message);}});
async function refreshPacks(){
 const [rp,sh]=await Promise.all([window.gorgonzola.listPacks({kind:"resourcepack",profileId:profileId()}),window.gorgonzola.listPacks({kind:"shader",profileId:profileId()})]);
 $("#pack-list").innerHTML="<b>Paczki zasobów</b><br>"+(rp.map(escapeHtml).join(", ")||"brak")+"<br><b>Shadery</b><br>"+(sh.map(escapeHtml).join(", ")||"brak");
}
$("#import-resourcepack").addEventListener("click",async()=>{const x=await window.gorgonzola.importFiles({kind:"resourcepack",profileId:profileId()});if(x.ok)refreshPacks();});
$("#import-shader").addEventListener("click",async()=>{const x=await window.gorgonzola.importFiles({kind:"shader",profileId:profileId()});if(x.ok)refreshPacks();});

const colors={purple:"#a879ff",blue:"#72a8ff",green:"#65d6a5"};
$$(".swatch").forEach(b=>b.addEventListener("click",()=>{$$(".swatch").forEach(x=>x.classList.remove("selected"));b.classList.add("selected");document.documentElement.style.setProperty("--accent",colors[b.dataset.color]);localStorage.setItem("gorgonzola-color",b.dataset.color);}));
const savedColor=localStorage.getItem("gorgonzola-color")||"purple";const colorBtn=$('.swatch[data-color="'+savedColor+'"]');if(colorBtn)colorBtn.click();
$("#motion").value=localStorage.getItem("gorgonzola-motion")||"full";document.body.classList.add("motion-"+$("#motion").value);
$("#motion").addEventListener("change",()=>{document.body.classList.remove("motion-full","motion-reduced","motion-off");document.body.classList.add("motion-"+$("#motion").value);localStorage.setItem("gorgonzola-motion",$("#motion").value);});

let accounts=[],selectedAccountId=null;
function renderAccounts(){
 const list=$("#account-list");if(!list)return;
 list.innerHTML=accounts.map(a=>'<div class="account-row"><button class="account-select '+(a.id===selectedAccountId?'chosen':'')+'" data-account="'+escapeHtml(a.id)+'">'+escapeHtml(a.name)+(a.id===selectedAccountId?' · AKTYWNE':'')+'</button><button class="account-remove" data-remove-account="'+escapeHtml(a.id)+'">×</button></div>').join("")||'<small class="muted">Brak zapisanych kont.</small>';
 $$(".account-select").forEach(b=>b.addEventListener("click",async()=>{await window.gorgonzola.selectAccount(b.dataset.account);selectedAccountId=b.dataset.account;renderAccounts();updateAccountStatus();}));
 $$("[data-remove-account]").forEach(b=>b.addEventListener("click",async()=>{const r=await window.gorgonzola.removeAccount(b.dataset.removeAccount);accounts=r.accounts;selectedAccountId=r.selectedAccountId;renderAccounts();updateAccountStatus();}));
}
function updateAccountStatus(){const a=accounts.find(x=>x.id===selectedAccountId);$("#account-status").textContent=a?"Zalogowano: "+a.name:"Nie zalogowano.";$("#launch-mc").disabled=!a;}
async function loadAccounts(){const r=await window.gorgonzola.getAccounts();accounts=r.accounts;selectedAccountId=r.selectedAccountId;renderAccounts();updateAccountStatus();}
window.gorgonzola.onDeviceCode(({userCode,verificationUri})=>{$("#device-code").hidden=false;$("#device-code").innerHTML='Otwórz <a href="'+escapeHtml(verificationUri)+'" target="_blank" rel="noreferrer">stronę logowania Microsoft</a> i wpisz kod: <strong>'+escapeHtml(userCode)+'</strong>';});
async function login(){const b=$("#login-ms");b.disabled=true;$("#device-code").hidden=true;$("#account-status").textContent="Oczekiwanie na logowanie Microsoft…";try{const r=await window.gorgonzola.loginMicrosoft();if(!r.ok)throw new Error(r.error);accounts=r.accounts;selectedAccountId=r.account.id;renderAccounts();updateAccountStatus();}catch(e){$("#account-status").textContent="Błąd logowania: "+e.message;}finally{b.disabled=false;}}
$("#login-ms").addEventListener("click",login);$("#add-account").addEventListener("click",login);
window.gorgonzola.uploadSkin;
$("#upload-skin").addEventListener("click",async()=>{const b=$("#upload-skin");b.disabled=true;b.textContent="WYSYŁANIE…";try{const r=await window.gorgonzola.uploadSkin({accountId:selectedAccountId,variant:$("#skin-variant").value});if(r.ok)alert("Skórka została wysłana na konto Minecraft.");else if(!r.cancelled)alert(r.error);}catch(e){alert("Błąd wysyłania skórki: "+e.message);}finally{b.disabled=false;b.textContent="WYBIERZ PNG";}});
async function loadVersions(){try{const versions=await window.gorgonzola.getVersions();const select=$("#mc-version");const preferred=select.value;select.innerHTML=versions.map(v=>'<option value="'+escapeHtml(v.id)+'">'+escapeHtml(v.id)+'</option>').join("");if(versions.some(v=>v.id===preferred))select.value=preferred;}catch(e){$("#launch-status").textContent="Nie udało się pobrać listy wersji: "+e.message;}}
$("#launch-mc").addEventListener("click",async()=>{if(!selectedAccountId)return;const b=$("#launch-mc");b.disabled=true;launchStatus.textContent="Przygotowywanie Minecrafta…";$("#launch-progress-bar").style.width="0%";try{const r=await window.gorgonzola.launchMinecraft({version:$("#mc-version").value,accountId:selectedAccountId,profileId:profileId(),loader:$("#game-loader").value,minRam:"2G",maxRam:$("#ram-max").value});if(!r.ok)throw new Error(r.error);launchStatus.textContent="Proces uruchamiania został rozpoczęty.";}catch(e){launchStatus.textContent="Nie udało się uruchomić gry: "+e.message;b.disabled=false;}});
const launchStatus=$("#launch-status");
window.gorgonzola.onProgress(p=>{if(p&&typeof p.percent==="number")$("#launch-progress-bar").style.width=Math.max(0,Math.min(100,p.percent))+"%";if(p&&p.task)launchStatus.textContent=String(p.task);});
window.gorgonzola.onLog(line=>{if(/error|failed/i.test(line))launchStatus.textContent=String(line).slice(0,220);});
window.gorgonzola.onClosed(({code})=>{launchStatus.textContent="Minecraft został zamknięty (kod: "+code+").";$("#launch-mc").disabled=!selectedAccountId;});
loadAccounts();loadVersions();refreshPacks();
