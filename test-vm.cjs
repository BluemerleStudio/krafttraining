const vm=require('vm'),fs=require('fs'),assert=require('assert/strict');
const html=fs.readFileSync('index.html','utf8'),code=html.match(/<script>\n([\s\S]*?)<\/script>/)[1],cloud=fs.readFileSync('cloud.js','utf8');
let remote=null,requests=0;
function setup(initial={}){
 const store=new Map(Object.entries(initial)),els=new Map(),events={},fakeStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
 function element(id){if(!els.has(id)){const classes=new Set(id==='statsArea'||id==='mobilityArea'||id==='bikeArea'?['hidden']:[]);els.set(id,{id,value:id==='historyFilter'?'all':id==='bikeMinutes'?'10':id==='bikeProgram'?'Manuell':'',innerHTML:'',textContent:'',hidden:false,open:false,dataset:{},style:{},classList:{add:x=>classes.add(x),remove:x=>classes.delete(x),contains:x=>classes.has(x),toggle:(x,on)=>on?classes.add(x):classes.delete(x)},setAttribute(){}})}return els.get(id)}
 const callbacks=[],doc={getElementById:element,querySelectorAll:()=>[],addEventListener:(k,fn)=>events['doc'+k]=fn,hidden:false};
 const win={addEventListener:(k,fn)=>events[k]=fn,exerciseDemos:{html:id=>id?'<demo></demo>':'',options:()=>'',mount(){},has:()=>true}};
 const user={id:'11111111-1111-4111-8111-111111111111',email:'test@example.invalid'};
 const fakeFetch=async(url,args)=>{requests++;const u=new URL(url),method=args.method,reply=(payload,status=200)=>({ok:status<300,status,json:async()=>structuredClone(payload)});if(u.pathname==='/auth/v1/token')return reply({user,access_token:'access',refresh_token:'refresh',expires_at:Math.floor(Date.now()/1000)+3600});if(u.pathname==='/rest/v1/training_state'){if(method==='GET')return reply(remote?[remote]:[]);if(method==='POST'){if(remote)return reply({},409);remote=JSON.parse(args.body);return reply([remote])}if(method==='PATCH'){if(u.searchParams.get('revision')!=='eq.'+remote.revision)return reply([]);Object.assign(remote,JSON.parse(args.body));return reply([remote])}}return reply({})};
 const ctx={window:win,document:doc,localStorage:fakeStorage,sessionStorage:fakeStorage,structuredClone,Date,JSON,Number,Array,String,Object,Set,Map,Math,URL,AbortSignal,navigator:{},location:{reload(){}},confirm:()=>true,atob,fetch:fakeFetch,console,setTimeout:(fn,delay)=>{const entry={fn,delay,run:true};callbacks.push(entry);return entry},clearTimeout:e=>{if(e)e.run=false},setInterval:()=>1,clearInterval:()=>{}};
 vm.createContext(ctx);vm.runInContext(cloud,ctx);vm.runInContext(code,ctx);
 const el=element,flush=async()=>{for(const t of callbacks.splice(0))if(t.run&&t.delay<1000)t.fn();for(let i=0;i<30;i++)await Promise.resolve()};
 async function login(){el('cloudUrl').value='https://testproject.supabase.co';el('cloudKey').value='sb_publishable_test';el('cloudConfigForm').onsubmit({preventDefault(){}});el('cloudEmail').value=user.email;el('cloudPassword').value='test';await el('cloudLoginForm').onsubmit({preventDefault(){}});await flush()}
 const saveBike=minutes=>{el('bikeMinutes').value=String(minutes);el('bikeSave').onclick()};
 function exerciseAction(id,action,attrs={}){const card={dataset:{id}};const btn={dataset:{action,...attrs},closest:()=>card};el('exercises').onclick({target:{closest:()=>btn}})}
 function actual(id,index,value){const input={dataset:{action:'actual',index:String(index)},value:String(value),closest:()=>({dataset:{id}})};el('exercises').onchange({target:input})}
 return {store,el,flush,login,saveBike,events,exerciseAction,actual};
}
(async()=>{
 const a=setup();assert.match(a.el('exercises').innerHTML,/Romanian Deadlift/);assert.equal(requests,0);
 a.saveBike(10);assert.equal(JSON.parse(a.store.get('kraft-autopilot-v2')).bikeHistory.length,1);assert.match(a.el('history').innerHTML,/10 Min/);assert.deepEqual(a.el('cloudBadge').textContent,'Nur lokal');
 const restored=setup(Object.fromEntries(a.store));assert.match(restored.el('history').innerHTML,/10 Min/);
 await a.login();assert.equal(a.el('cloudStatus').dataset.kind,'ok');assert.equal(remote.payload.bikeHistory.length,1);
 const b=setup();await b.login();assert.equal(b.el('cloudStatus').dataset.kind,'ok');assert.equal(JSON.parse(b.store.get('kraft-autopilot-v2')).bikeHistory.length,1);
 a.saveBike(11);await a.flush();assert.equal(remote.payload.bikeHistory.length,2);
 b.saveBike(12);await b.flush();assert.equal(b.el('cloudConflict').hidden,false);b.el('cloudLocal').onclick();await b.flush();assert.equal(remote.payload.bikeHistory.length,3);assert.equal(b.el('cloudStatus').dataset.kind,'ok');
 // Legacy save with no feedback fields; configured weight steps are optional.
 const key='kraft-autopilot-v2',legacy=JSON.parse(a.store.get(key));
 const oldHistory={date:'2025-01-01T10:00:00.000Z',startedAt:legacy.startedAt,completed:2,total:2,exercises:[{...legacy.exercises[0],completed:2}]};
 legacy.history=[oldHistory];
 legacy.exercises.find(e=>e.id==='rdl').weight='10 kg je Hantel';
 legacy.exercises.find(e=>e.id==='rdl').weightSteps='10 kg je Hantel; 11 kg je Hantel; 20 kg je Hantel';
 const c=setup({[key]:JSON.stringify(legacy)});
 const mark=(app,id,sets=2)=>{for(let i=0;i<sets;i++)app.exerciseAction(id,'check',{index:String(i)})};
 const feedback=(app,id,rir,technique)=>{app.exerciseAction(id,'feedback',{kind:'rir',value:rir});app.exerciseAction(id,'feedback',{kind:'technique',value:technique})};
 const current=app=>JSON.parse(app.store.get(key)),ex=(app,id)=>current(app).exercises.find(e=>e.id===id);
 mark(c,'rdl');feedback(c,'rdl','4-5','safe');assert.match(c.el('exercises').innerHTML,/Trainingscheck/);
 const restoredCheck=setup({[key]:c.store.get(key)});assert.equal(ex(restoredCheck,'rdl').feedback.rir,'4-5');
 mark(c,'squat');feedback(c,'squat','6+','unsure');
 mark(c,'row');feedback(c,'row','6+','safe');c.actual('row',1,8);
 mark(c,'press'); // missing RIR and technique
 c.el('finish').onclick();
 let d=current(c);assert.deepEqual(d.history[0],oldHistory);assert.equal(d.history[1].exercises.find(e=>e.id==='rdl').reps,10);
 assert.deepEqual(d.history[1].exercises.find(e=>e.id==='rdl').feedback,{rir:'4-5',technique:'safe'});
 assert.deepEqual(d.history[1].exercises.find(e=>e.id==='row').actualReps,[10,8]);
 assert.equal(ex(c,'rdl').reps,12);assert.equal(ex(c,'squat').reps,10);assert.equal(ex(c,'row').reps,10);assert.equal(ex(c,'press').reps,10);
 assert.equal(ex(c,'rdl').feedback,undefined);assert.deepEqual(d.checked,{});
 // At 15 reps only an explicitly configured small, matching weight step can be used.
 d.exercises.find(e=>e.id==='rdl').reps=15;
 d.exercises.find(e=>e.id==='floor').reps=15;d.exercises.find(e=>e.id==='floor').weight='5 kg';
 const next=setup({[key]:JSON.stringify(d)});
 mark(next,'rdl');feedback(next,'rdl','2-3','safe');mark(next,'floor');feedback(next,'floor','6+','safe');
 next.el('finish').onclick();assert.equal(ex(next,'rdl').weight,'11 kg je Hantel');assert.equal(ex(next,'rdl').reps,10);assert.equal(ex(next,'floor').weight,'5 kg');assert.equal(ex(next,'floor').reps,15);
 // Unchecking clears stale RIR; reset clears feedback without touching history.
 mark(next,'rdl');feedback(next,'rdl','6+','safe');next.exerciseAction('rdl','check',{index:'1'});assert.equal(ex(next,'rdl').feedback,undefined);
 next.el('clear').onclick();assert.equal(ex(next,'rdl').setReps,undefined);
 // Real state shape sent through the existing Supabase mock and reloaded on another device.
 remote=null;await next.login();assert.equal(remote.payload.history[1].exercises.find(e=>e.id==='rdl').feedback.rir,'4-5');
 const other=setup();await other.login();assert.equal(ex(other,'rdl').weight,'11 kg je Hantel');assert.equal(current(other).history[1].exercises.find(e=>e.id==='row').actualReps[1],8);
 console.log('PASS: RIR, movement confidence, actual reps, conservative progression, legacy history, and cloud roundtrip.');
 console.log('PASS: app initializes, local saves/reloads, no pre-login network, cloud upload/download, concurrent change conflict and merged history (mock API).')
})().catch(e=>{console.error(e);process.exit(1)});
