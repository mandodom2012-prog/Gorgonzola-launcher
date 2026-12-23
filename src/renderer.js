const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const pages=["home","mods","profiles","settings"];
function navigate(page){pages.forEach(p=>$("#page-"+p).classList.toggle("active",p===page));$$(".nav").forEach(b=>b.classList.toggle("active",b.dataset.page===page));$("#crumb").textContent=page.toUpperCase();}
$$(".nav").forEach(b=>b.addEventListener("click",()=>navigate(b.dataset.page)));
$$("[data-goto]").forEach(b=>b.addEventListener("click",()=>navigate(b.dataset.goto)));
$("#go-mods").addEventListener("click",()=>navigate("mods"));$("#go-settings").addEventListener("click",()=>navigate("settings"));
function escapeHtml(v){return String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
async function searchMods(query){
 const loader=$("#loader").value, results=$("#mod-results");results.innerHTML='<p class="empty">Ładowanie katalogu Modrinth…</p>';$("#results-label").textContent="Wyniki wyszukiwania";
 try{
  const facets=loader?JSON.stringify([["categories:"+loader]]):"[]";
  const url="https://api.modrinth.com/v2/search?"+new URLSearchParams({query,facets,limit:"12",index:"relevance"});
  const response=await fetch(url);if(!response.ok)throw new Error("HTTP "+response.status);const data=await response.json();
  if(!data.hits.length){results.innerHTML='<p class="empty">Nie znaleziono modów.</p>';return;}
  results.innerHTML=data.hits.map(mod=>{
   const icon=mod.icon_url?'<img src="'+escapeHtml(mod.icon_url)+'" alt="">':'<div class="mod-placeholder">✦</div>';
   return '<article class="mod-card">'+icon+'<div><h3>'+escapeHtml(mod.title)+'</h3><p>'+escapeHtml(mod.description||"Brak opisu")+' · '+Number(mod.downloads).toLocaleString("pl-PL")+' pobrań</p></div><a href="https://modrinth.com/mod/'+encodeURIComponent(mod.slug)+'" target="_blank" rel="noreferrer">ZOBACZ ↗</a></article>';
  }).join("");
 }catch(e){results.innerHTML='<p class="empty">Nie udało się pobrać katalogu. Sprawdź internet i spróbuj ponownie.</p>';console.error(e);}
}
$("#search-btn").addEventListener("click",()=>{const q=$("#mod-search").value.trim();if(q)searchMods(q);});
$("#mod-search").addEventListener("keydown",e=>{if(e.key==="Enter")$("#search-btn").click();});
$$(".suggestion").forEach(b=>b.addEventListener("click",()=>{$("#mod-search").value=b.dataset.query;searchMods(b.dataset.query);}));
let profiles=JSON.parse(localStorage.getItem("gorgonzola-profiles")||'["Vanilla","Fabric - FPS"]');
function renderProfiles(){
 $("#profile-list").innerHTML=profiles.map((name,i)=>'<div class="profile-item"><div><b>'+escapeHtml(name)+'</b><br><small>Profil lokalny · konfiguracja podstawowa</small></div><button data-remove="'+i+'">USUŃ</button></div>').join("")||'<p class="empty">Nie masz jeszcze profili. Dodaj pierwszy powyżej.</p>';
 $$("[data-remove]").forEach(b=>b.addEventListener("click",()=>{profiles.splice(Number(b.dataset.remove),1);saveProfiles();}));
}
function saveProfiles(){localStorage.setItem("gorgonzola-profiles",JSON.stringify(profiles));renderProfiles();}
$("#add-profile").addEventListener("click",()=>{const n=$("#profile-name").value.trim();if(!n)return;if(profiles.some(p=>p.toLowerCase()===n.toLowerCase())){alert("Taki profil już istnieje.");return;}profiles.push(n);$("#profile-name").value="";saveProfiles();});renderProfiles();
const colors={purple:"#a879ff",blue:"#72a8ff",green:"#65d6a5"};
$$(".swatch").forEach(b=>b.addEventListener("click",()=>{$$(".swatch").forEach(x=>x.classList.remove("selected"));b.classList.add("selected");document.documentElement.style.setProperty("--accent",colors[b.dataset.color]);localStorage.setItem("gorgonzola-color",b.dataset.color);}));
const savedColor=localStorage.getItem("gorgonzola-color")||"purple";const colorBtn=$('.swatch[data-color="'+savedColor+'"]');if(colorBtn)colorBtn.click();
$("#motion").value=localStorage.getItem("gorgonzola-motion")||"full";document.body.classList.add("motion-"+$("#motion").value);
$("#motion").addEventListener("change",()=>{document.body.classList.remove("motion-full","motion-reduced","motion-off");document.body.classList.add("motion-"+$("#motion").value);localStorage.setItem("gorgonzola-motion",$("#motion").value);});
let mcSession = null;
const accountStatus = $("#account-status");
const launchStatus = $("#launch-status");
const launchButton = $("#launch-mc");
window.gorgonzola.onDeviceCode(({userCode,verificationUri}) => {
 const panel=$("#device-code");
 panel.hidden=false;
 panel.innerHTML='Otwórz <a href="'+escapeHtml(verificationUri)+'" target="_blank" rel="noreferrer">stronę logowania Microsoft</a> i wpisz kod: <strong>'+escapeHtml(userCode)+'</strong>';
});
$("#login-ms").addEventListener("click", async () => {
 accountStatus.textContent="Oczekiwanie na logowanie Microsoft…";
 $("#device-code").hidden=true;
 $("#login-ms").disabled=true;
 try {
  const result=await window.gorgonzola.loginMicrosoft();
  if(!result.ok) throw new Error(result.error);
  mcSession=result;
  accountStatus.textContent="Zalogowano: "+result.profile.name;
  launchButton.disabled=false;
 } catch(error) {
  accountStatus.textContent="Błąd logowania: "+error.message;
 } finally { $("#login-ms").disabled=false; }
});
$("#launch-mc").addEventListener("click", async () => {
 if(!mcSession)return;
 launchButton.disabled=true;
 launchStatus.textContent="Przygotowywanie Minecrafta…";
 $("#launch-progress-bar").style.width="0%";
 try {
  const result=await window.gorgonzola.launchMinecraft({version:$("#mc-version").value,token:mcSession.token,profile:mcSession.profile});
  if(!result.ok) throw new Error(result.error);
  launchStatus.textContent="Proces uruchamiania został rozpoczęty.";
 } catch(error) {
  launchStatus.textContent="Nie udało się uruchomić gry: "+error.message;
  launchButton.disabled=false;
 }
});
window.gorgonzola.onProgress((p) => {
 if(p && typeof p.percent==="number") $("#launch-progress-bar").style.width=Math.max(0,Math.min(100,p.percent))+"%";
 if(p && p.task) launchStatus.textContent=String(p.task);
});
window.gorgonzola.onLog((line) => { if(/error|failed/i.test(line)) launchStatus.textContent=String(line).slice(0,220); });
window.gorgonzola.onClosed(({code}) => {
 launchStatus.textContent="Minecraft został zamknięty (kod: "+code+").";
 launchButton.disabled=false;
});
