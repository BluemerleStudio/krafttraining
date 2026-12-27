/* Private, opt-in Supabase sync; no remote requests until a user connects. */
(function(){
'use strict';
// Public browser key only; private access is enforced by Supabase RLS and user login.
const DEFAULT_CONFIG={"url":"https://hxtofbwyrklcbthxpydz.supabase.co","key":"sb_publishable_Xmqi8su8qET5Ty6iUHRUjA_w45_zAa2"};
const CONFIG='kraft-cloud-config-v1', SESSION='kraft-cloud-session-v1', META='kraft-cloud-meta-v1';
const read=(key)=>{try{return JSON.parse(localStorage.getItem(key)||'null')}catch{return null}};
const write=(key,val)=>{if(val===null)localStorage.removeItem(key);else localStorage.setItem(key,JSON.stringify(val))};
const stable=v=>v===null||typeof v!=='object'?JSON.stringify(v):Array.isArray(v)?'['+v.map(stable).join(',')+']':'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+stable(v[k])).join(',')+'}';
const mergeHistory=(local,remote,choose)=>{const out=structuredClone(choose==='remote'?remote:local);for(const k of ['history','mobHistory','bikeHistory']){const seen=new Set();out[k]=[...(remote[k]||[]),...(local[k]||[])].filter(item=>{const key=stable(item);if(seen.has(key))return false;seen.add(key);return true}).sort((a,b)=>new Date(a.date)-new Date(b.date))}return out};
const validProject=(url,key)=>{try{const u=new URL(url.trim());if(u.protocol!=='https:'||!/^([a-z0-9]+)\.supabase\.co$/.test(u.hostname)||u.port||u.username||u.password||u.pathname!=='/'||u.search||u.hash)return null;key=key.trim();if(!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)){const parts=key.split('.');if(parts.length!==3||JSON.parse(atob(parts[1].replace(/-/g,'+').replace(/_/g,'/'))).role!=='anon')return null}return {url:u.origin,key}}catch{return null}};
window.createCloudSync=function({getData,applyData,validate,hasMeaningfulData}) {
 const $=id=>document.getElementById(id);
 let config=read(CONFIG)||DEFAULT_CONFIG,session=read(SESSION),meta=read(META),busy=false,conflict=false,timer=null,queued=false;
 if(config&&!validProject(config.url,config.key))config=null;
 if(!config||!session?.access_token||!session?.refresh_token||!session?.user?.id||session.project!==config.url)session=null;
 const status=(message,kind='')=>{$('cloudStatus').textContent=message;$('cloudStatus').dataset.kind=kind;$('cloudBadge').textContent=kind==='ok'?'Cloud aktuell':kind==='error'?'Lokal gespeichert':kind==='pending'?'Synchronisiere…':session?'Cloud verbunden':'Nur lokal'};
 function ui(){
  $('cloudSetup').hidden=!!config;$('cloudLogin').hidden=!config||!!session;$('cloudConnected').hidden=!session;
  $('cloudConflict').hidden=!conflict;$('cloudChange').hidden=!config||!!session||!!meta?.userId||config.url===DEFAULT_CONFIG.url;
  $('cloudEmailDisplay').textContent=session?.user?.email||'Verbunden';
 }
 function cfgHeaders(auth){return {'apikey':config.key,'Content-Type':'application/json',...(auth?{Authorization:'Bearer '+auth}:{})}}
 async function request(path,{method='GET',body,token,headers={}}={}){
  const res=await fetch(config.url+path,{method,headers:{...cfgHeaders(token),...headers},body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)});
  let payload=null;try{payload=await res.json()}catch{}
  if(!res.ok){const e=new Error('HTTP '+res.status);e.status=res.status;throw e}return payload;
 }
 async function ensureSession(){
  if(!session)throw Error('Nicht angemeldet');
  if(Number(session.expires_at)>Math.floor(Date.now()/1000)+90)return session;
  const prev=session;
  const refreshed=await request('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:prev.refresh_token}});
  if(session!==prev)throw Error('Anmeldung geändert');
  session={...refreshed,user:refreshed.user||prev.user,expires_at:refreshed.expires_at||Math.floor(Date.now()/1000)+refreshed.expires_in,project:config.url};write(SESSION,session);return session;
 }
 function matches(s){return session&&session.user.id===s.user.id&&session.project===s.project}
 async function remoteState(s){
  const result=await request('/rest/v1/training_state?select=revision,payload&user_id=eq.'+encodeURIComponent(s.user.id),{token:s.access_token});
  if(!Array.isArray(result)||result.length>1)throw Error('Unerwartete Antwort');
  if(result.length&&(!Number.isSafeInteger(result[0].revision)||!validate(result[0].payload)))throw Error('Ungültige Cloud-Daten');
  return result[0]||null;
 }
 function remember(s,rev,snapshot){
  meta={project:config.url,userId:s.user.id,revision:rev,last:stable(snapshot)};write(META,meta);
 }
 async function upload(s,remote,snapshot){
  const id=encodeURIComponent(s.user.id),path='/rest/v1/training_state';
  let result;
  try{
   result=remote?await request(path+'?user_id=eq.'+id+'&revision=eq.'+remote.revision,{method:'PATCH',token:s.access_token,body:{revision:remote.revision+1,payload:snapshot},headers:{Prefer:'return=representation'}}):await request(path,{method:'POST',token:s.access_token,body:{user_id:s.user.id,revision:1,payload:snapshot},headers:{Prefer:'return=representation'}});
  }catch(e){if(e.status===409){queued=true;return false}throw e}
  if(!Array.isArray(result)||result.length!==1){queued=true;return false}
  if(!matches(s))return false;
  remember(s,result[0].revision,snapshot);return true;
 }
 function schedule(delay=700){if(!session||conflict)return;clearTimeout(timer);timer=setTimeout(()=>sync(),delay)}
 async function sync(choice){
  if(!session||!config)return;
  if(busy){queued=true;return}
  if(conflict&&!choice)return;
  busy=true;queued=false;ui();status('Synchronisiere …','pending');
  try {
   const s=await ensureSession();if(!matches(s))return;
   if(meta?.userId&&(meta.userId!==s.user.id||meta.project!==config.url))throw Error('Anderes Konto');
   const remote=await remoteState(s);if(!matches(s))return;
   const local=structuredClone(getData());if(!validate(local))throw Error('Lokale Daten sind ungültig');
   const localText=stable(local), remoteText=remote?stable(remote.payload):null;
   const base=meta?.userId===s.user.id&&meta.project===config.url?meta:null;
   const dirty=!base||localText!==base.last;
   const changed=!!remote&&(!base||remote.revision!==base.revision);
   if(!remote){
    if(base){status('Cloud-Datensatz fehlt. Lokale Daten sind weiterhin vorhanden. Bitte Verbindung prüfen.','error');return}
    if(await upload(s,null,local))status('Synchronisiert um '+new Date().toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'}),'ok');
   }else if(remoteText===localText){
    remember(s,remote.revision,local);conflict=false;status('Cloud und Gerät sind aktuell.','ok');
   }else if(!choice&&((!base&&hasMeaningfulData(local))||(base&&dirty&&changed))){
    conflict=true;$('cloudDetails').open=true;status('Zwei unterschiedliche Datenstände. Wähle, welche laufende Planung übernommen werden soll. Beide Historien bleiben erhalten.','error');ui();return;
   }else if(choice){
    const combined=mergeHistory(local,remote.payload,choice);
    if(!applyData(combined))throw Error('Lokale Speicherung fehlgeschlagen');
    conflict=false;
    if(await upload(s,remote,combined))status('Datenstände zusammengeführt und gespeichert.','ok');
   }else if(!base||!dirty){
    if(!applyData(remote.payload))throw Error('Lokale Speicherung fehlgeschlagen');
    remember(s,remote.revision,remote.payload);status('Aktueller Cloud-Stand geladen.','ok');
   }else{
    if(await upload(s,remote,local))status('Synchronisiert um '+new Date().toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'}),'ok');
   }
  }catch(e){
   if(e.status===401||e.status===403)status('Anmeldung oder Zugriffsrechte prüfen. Deine Daten bleiben lokal.','error');
   else status('Cloud derzeit nicht erreichbar oder nicht eingerichtet. Deine Daten bleiben lokal gespeichert.','error');
  }finally{busy=false;ui();if(queued&&!conflict)schedule(900)}
 }
 $('cloudConfigForm').onsubmit=e=>{e.preventDefault();const c=validProject($('cloudUrl').value,$('cloudKey').value);if(!c){status('Bitte Supabase-Projekt-URL und Publishable- oder anon-Key verwenden. Keine geheimen Schlüssel.','error');return}if(meta?.project&&meta.project!==c.url){status('Dieses Gerät ist bereits mit einem anderen Projekt verbunden.','error');return}try{write(CONFIG,c);config=c;status('Projekt eingerichtet. Melde dich mit deinem privaten Trainingskonto an.');ui()}catch{status('Browser-Speicher nicht verfügbar.','error')}};
 $('cloudLoginForm').onsubmit=async e=>{e.preventDefault();if(busy||!config)return;busy=true;const button=$('cloudLoginButton');button.disabled=true;status('Anmelden …','pending');try{
   const logged=await request('/auth/v1/token?grant_type=password',{method:'POST',body:{email:$('cloudEmail').value.trim(),password:$('cloudPassword').value}});if(!logged?.user?.id||!logged.access_token||!logged.refresh_token)throw Error('Anmeldung fehlgeschlagen');
   if(meta?.userId&&(meta.userId!==logged.user.id||meta.project!==config.url)){status('Dieses Gerät ist mit einem anderen Trainingskonto verbunden. Kein Upload erfolgt.','error');return}
   session={...logged,expires_at:logged.expires_at||Math.floor(Date.now()/1000)+logged.expires_in,project:config.url};write(SESSION,session);$('cloudPassword').value='';status('Angemeldet. Daten werden abgeglichen.');ui();
  }catch{status('Anmeldung nicht möglich. Prüfe E-Mail, Passwort und Projekt.','error')}finally{busy=false;button.disabled=false;$('cloudPassword').value='';if(session)schedule(0)}};
 $('cloudChange').onclick=()=>{if(session||meta?.userId)return;config=null;write(CONFIG,null);ui();status('Cloud-Projekt noch nicht eingerichtet.')};
 $('cloudLogout').onclick=async()=>{if(busy)return;if(!confirm('Abmelden? Deine lokal gespeicherten Trainingsdaten bleiben auf diesem Gerät.'))return;clearTimeout(timer);const old=session;session=null;conflict=false;write(SESSION,null);ui();status('Abgemeldet. Training wird lokal gespeichert.');try{if(old)await request('/auth/v1/logout?scope=local',{method:'POST',token:old.access_token})}catch{}};
 $('cloudRetry').onclick=()=>{if(conflict&&!session)return;if(conflict){conflict=false;ui()}sync()};
 $('cloudLocal').onclick=()=>{if(confirm('Lokale Planung übernehmen und beide Trainingshistorien zusammenführen?'))sync('local')};
 $('cloudRemote').onclick=()=>{if(confirm('Cloud-Planung übernehmen und beide Trainingshistorien zusammenführen?'))sync('remote')};
 window.addEventListener('storage',e=>{if(e.key===META){meta=read(META);if(session)schedule(0)}if(e.key===SESSION){const next=read(SESSION);if(!next){session=null;conflict=false;clearTimeout(timer);ui();status('Abgemeldet. Training wird lokal gespeichert.')}else if(config&&next.project===config.url&&(!meta?.userId||meta.userId===next.user?.id)){session=next;ui();schedule(0)}}});
 window.addEventListener('online',()=>schedule(0));window.addEventListener('focus',()=>schedule(0));
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule(0)});
 setInterval(()=>{if(!document.hidden)schedule(0)},30000);
 ui();if(session){status('Cloud-Verbindung wird geprüft …','pending');schedule(0)}else status(config?'Melde dich an, um automatisch zu synchronisieren.':'Cloud noch nicht eingerichtet. Bis dahin wird lokal gespeichert.');
 return {onSave:()=>{if(session){if(busy)queued=true;else schedule()}}};
};
})();
