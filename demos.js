(function(){
'use strict';
const base='https://cdn.jsdelivr.net/gh/namnq/workout-free-videos@v2.2.0/media/video/';
const source='https://github.com/namnq/workout-free-videos';
const clip=(slug,label)=>({kind:'video',src:base+slug+'.mp4',label,source,credit:'Workout Free Videos · CC0 · KI-Demonstration',license:'https://creativecommons.org/publicdomain/zero/1.0/'});
const demos={
 squat:{kind:'image',src:'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/df/Bodyweight_Squats.gif/250px-Bodyweight_Squats.gif',source:'https://commons.wikimedia.org/wiki/File:Bodyweight_Squats.gif',label:'Kniebeuge ohne Gewicht',credit:'Danielflefil · CC BY-SA 4.0 · verkleinerte Vorschau',license:'https://creativecommons.org/licenses/by-sa/4.0/'},
 rdl:clip('dumbbell-romanian-deadlift','Romanian Deadlift mit Kurzhanteln'),
 row:clip('tripod-dumbbell-row','Einarmiges Rudern mit Abstützen'),
 floor:{kind:'frames',src:'https://upload.wikimedia.org/wikipedia/commons/b/bf/One-arm-floor-press-1.png',second:'https://upload.wikimedia.org/wikipedia/commons/7/7e/One-arm-floor-press-2.png',source:'https://commons.wikimedia.org/wiki/File:One-arm-floor-press-1.png',source2:'https://commons.wikimedia.org/wiki/File:One-arm-floor-press-2.png',label:'Floor Press – einarmige Variante, zwei Positionen',credit:'Everkinetic · CC BY-SA 3.0 · animierte Bildfolge',license:'https://creativecommons.org/licenses/by-sa/3.0/'},
 press:clip('seated-dumbbell-press','Schulterdrücken im Sitzen'),
 calfpump:clip('bodyweight-standing-calf-raise','Fersenheben im Stand'),
 curl:clip('alternating-standing-dumbbell-curl','Abwechselnde Bizepscurls'),
 lateral:clip('dumbbell-lateral-raise','Seitheben mit Kurzhanteln'),
 goblet:clip('dumbbell-goblet-squat','Goblet Squat mit Kurzhantel')
};
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function html(id){return Object.hasOwn(demos,id)?'<div class="demo" data-demo="'+esc(id)+'"><button type="button" class="demo-open" aria-label="Demonstration vergrößern"><span class="demo-preview"><span class="demo-placeholder">▶</span></span><span class="demo-label">Ausführung <span aria-hidden="true">↗</span></span></button><span class="demo-failure hidden">Nicht verfügbar</span></div>':''}
function media(d,large=false){let el;
 if(d.kind==='video'){el=document.createElement('video');el.src=d.src;el.muted=true;el.defaultMuted=true;el.loop=true;el.playsInline=true;el.preload='metadata';el.controls=large;el.setAttribute('aria-label',d.label);if(!large)el.setAttribute('aria-hidden','true')}
 else if(d.kind==='frames'){el=document.createElement('div');el.className='demo-frames';for(const src of [d.src,d.second]){const img=document.createElement('img');img.src=src;img.alt=d.label;el.append(img)}}
 else {el=document.createElement('img');el.src=d.src;el.alt=d.label}
 return el;
}
let io;const observed=new Set();
function mount(){
 if(!io)io=new IntersectionObserver(entries=>{for(const entry of entries){const box=entry.target;if(!box.isConnected){io.unobserve(box);observed.delete(box);continue}if(box.dataset.failed)return
  const d=demos[box.dataset.demo],preview=box.querySelector('.demo-preview');if(entry.isIntersecting&&!reduced()){if(!preview.querySelector('video,img,.demo-frames')){const el=media(d);const fail=()=>{box.dataset.failed='1';preview.innerHTML='<span class="demo-placeholder">↗</span>';box.querySelector('.demo-failure').classList.remove('hidden')};el.addEventListener('error',fail,{once:true});el.querySelectorAll('img').forEach(x=>x.addEventListener('error',fail,{once:true}));preview.replaceChildren(el)}preview.querySelector('video')?.play().catch(()=>{});preview.classList.remove('paused')}
  else{preview.querySelector('video')?.pause();preview.classList.add('paused')}
 }},{threshold:0.25});
 for(const box of observed)if(!box.isConnected){io.unobserve(box);observed.delete(box)}
 document.querySelectorAll('.demo').forEach(box=>{if(box.dataset.mounted)return;box.dataset.mounted='1';io.observe(box);observed.add(box);box.querySelector('button').onclick=()=>open(box.dataset.demo)});
}
function open(id){const d=demos[id],dialog=document.getElementById('demoDialog');if(!d||!dialog)return;
 document.getElementById('demoTitle').textContent=d.label;const target=document.getElementById('demoLarge'),el=media(d,true);target.replaceChildren(el);const source=document.getElementById('demoSource');source.href=d.source;source.textContent=d.credit;const second=document.getElementById('demoSource2');second.hidden=!d.source2;if(d.source2)second.href=d.source2;document.getElementById('demoLicense').href=d.license;dialog.showModal();if(!reduced())el.play?.().catch(()=>{});el.addEventListener('error',()=>{target.textContent='Die Vorschau konnte nicht geladen werden. Öffne die Quelle unten.'});
}
document.addEventListener('DOMContentLoaded',()=>{const dialog=document.getElementById('demoDialog');dialog?.addEventListener('close',()=>document.getElementById('demoLarge').replaceChildren());document.getElementById('demoClose')?.addEventListener('click',()=>dialog.close())});
window.exerciseDemos={html,mount,options:selected=>'<option value="">Automatisch</option><option value="none" '+(selected==='none'?'selected':'')+'>Keine Demo</option>'+Object.entries(demos).map(([id,d])=>'<option value="'+id+'" '+(selected===id?'selected':'')+'>'+esc(d.label)+'</option>').join(''),has:id=>Object.hasOwn(demos,id)};
})();
