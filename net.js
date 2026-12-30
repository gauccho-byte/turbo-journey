// TerraTrail multiplayer client: lobby, prediction, reconciliation, interpolation, chat.
(()=>{
const el=(tag,props={},...kids)=>{const e=Object.assign(document.createElement(tag),props);e.append(...kids);return e};
document.head.append(el('style',{textContent:`#net{position:fixed;inset:0;z-index:7;overflow:auto;touch-action:pan-y;background:#14201af5;padding:12px max(24px,env(safe-area-inset-left,0px))}#net[hidden],#chat[hidden]{display:none}
input{font:inherit;background:#0e1612;color:var(--ink);border:1px solid #eef0e655;border-radius:6px;padding:8px;user-select:text;-webkit-user-select:text;max-width:100%}
.nrow{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0;align-items:center}#chat{position:fixed;left:8px;top:110px;width:min(260px,42vw);z-index:4;text-shadow:0 1px 3px #000;font-weight:400}
#log{max-height:96px;overflow:hidden;pointer-events:none}#chat input{width:100%;box-sizing:border-box;opacity:.85}body.menu #chat{display:none}`}));
const name=el('input',{placeholder:'Your name',maxLength:16}),room=el('input',{placeholder:'New room name',maxLength:24}),pass=el('input',{placeholder:'Password (optional)',maxLength:24,type:'password'}),
 max=el('input',{type:'number',min:2,max:16,value:8,style:'width:70px'}),rooms=el('div'),state=el('p',{role:'status'}),hostBox=el('div',{className:'nrow',hidden:true});
const btn=(t,f)=>el('button',{textContent:t,onclick:f});
const panel=el('div',{id:'net',hidden:true},el('h2',{textContent:'Multiplayer'}),state,el('div',{className:'nrow'},name),
 el('div',{className:'nrow'},room,pass,'Max players',max,btn('Create room',()=>enter({t:'create',room:room.value,max:max.value}))),el('h3',{textContent:'Open rooms'}),rooms,hostBox,
 el('div',{className:'nrow'},btn('Leave room',()=>quit()),btn('Back',()=>panel.hidden=true)));
const log=el('div',{id:'log'}),say_=el('input',{placeholder:'Chat, then Enter',maxLength:160}),chat=el('div',{id:'chat',hidden:true},log,say_);
document.body.append(panel,chat);
$('menu').firstElementChild.prepend(el('button',{textContent:'Multiplayer',style:'width:100%',onclick:()=>{panel.hidden=false;connect()}}));
try{name.value=localStorage.getItem('tt-name')||''}catch(e){}
addEventListener('keydown',e=>{if(e.target.tagName==='INPUT'){e.stopImmediatePropagation();if(e.target===say_&&e.key==='Enter'){send({t:'chat',text:say_.value});say_.value='';say_.blur()}}},true);
const note=(t,who)=>{log.append(el('div',{textContent:who?who+': '+t:t}));while(log.children.length>5)log.firstChild.remove()};

let ws,session=null,myId=0,retry=0,seq=0,sendT=0,history=new Map(),meta={players:[]},offline=null;
const others=new Map(),send=m=>{if(ws&&ws.readyState===1)ws.send(JSON.stringify(m))};
function connect(){if(ws&&ws.readyState<2)return;state.textContent=session?'Reconnecting…':'Connecting…';
 ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host);
 ws.onopen=()=>{retry=0;state.textContent='Connected';if(session)send({t:'join',...session});else send({t:'list'})};
 ws.onmessage=e=>on(JSON.parse(e.data));
 ws.onclose=()=>{state.textContent='Disconnected. Retrying…';if(session){note('Connection lost, reconnecting…')}if(session||!panel.hidden)setTimeout(connect,Math.min(8000,500*2**retry++))}}
setInterval(()=>{if(!panel.hidden&&!session)send({t:'list'})},3000);
function enter(m){if(session)return;try{localStorage.setItem('tt-name',name.value)}catch(e){}
 send({...m,name:name.value,pass:pass.value,v:SPECS.indexOf(car.s)})}

function label(text){const c=el('canvas',{width:256,height:48}),g=c.getContext('2d');g.fillStyle='#0009';g.fillRect(0,0,256,48);g.fillStyle='#fff';g.font='bold 28px sans-serif';g.textAlign='center';g.fillText(text,128,34);
 const s=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(c),depthWrite:false}));s.scale.set(3.2,.6,1);return s}
function addOther(info){const c=build(SPECS[info.v]);c.remote=true;c.buf=[];c.tag=label(info.name);S.add(c.tag);
 c.man=man.root.clone(true);S.add(c.man);c.man.visible=false;c.g.visible=c.blob.visible=false;others.set(info.id,c);cars.push(c)}
function dropOther(id){const c=others.get(id);if(!c)return;S.remove(c.g,c.blob,c.tag,c.man);cars.splice(cars.indexOf(c),1);others.delete(id)}
function goOnline(m){const v=SPECS.indexOf(car.s);
 if(!NET.on){offline={list:cars.slice(),car};offline.list.forEach(c=>{if(c!==car)c.g.visible=c.blob.visible=false});cars.length=0;cars.push(car)}
 NET.on=true;G.veg=1;walking=false;anim=null;history.clear();
 car.p.fromArray(m.state);car.q.fromArray(m.state,3);car.v.set(0,0,0);car.av.set(0,0,0);chat.hidden=false;panel.hidden=true;showMenu(false)}
function quit(){if(!NET.on)return;send({t:'leave'});session=null;[...others.keys()].forEach(dropOther);NET.on=false;chat.hidden=true;hostBox.hidden=true;walking=false;
 cars.length=0;cars.push(...offline.list);cars.forEach(c=>c.g.visible=c.blob.visible=true);applyGfx();state.textContent='Left the room';send({t:'list'})}

function on(m){
 if(m.t==='list'){rooms.replaceChildren(...(m.rooms.length?m.rooms.map(r=>el('div',{className:'nrow'},btn('Join',()=>enter({t:'join',room:r.id})),`${r.name}  ${r.n}/${r.max}${r.locked?' (password)':''}`)):[el('p',{textContent:'No rooms yet. Create one.'})]))}
 else if(m.t==='joined'){myId=m.id;session={room:m.room,token:m.token};goOnline(m)}
 else if(m.t==='error'){state.textContent=m.text;note(m.text);if(m.gone&&session){session=null;quit();panel.hidden=false}}
 else if(m.t==='note')note(m.text);
 else if(m.t==='chat')note(m.text,m.name);
 else if(m.t==='room'){meta=m;weather=m.weather;hour=m.hour;
  for(const p of m.players)if(p.id!==myId&&!others.has(p.id))addOther(p);
  for(const id of[...others.keys()])if(!m.players.some(p=>p.id===id))dropOther(id);
  hostBox.hidden=m.host!==myId;
  if(!hostBox.hidden){const lim=el('input',{type:'number',min:2,max:16,value:m.max,style:'width:70px'});
   hostBox.replaceChildren('You are host. Limit',lim,btn('Set',()=>send({t:'settings',max:lim.value})),btn('Weather',()=>send({t:'settings',weather:(weather+1)%3})),btn('Time +3h',()=>send({t:'settings',hour:hour+3})))}}
 else if(m.t==='s'&&NET.on){if(Math.abs(m.hour-hour)>.05)hour=m.hour;const now=performance.now();
  for(const a of m.ps){const[id,px,py,pz,qx,qy,qz,qw,vx,vy,vz,steer,dmg,fuel,gear,comps,brake,lights,foot,gone]=a;
   const s={t:now,p:V(px,py,pz),q:new T.Quaternion(qx,qy,qz,qw),v:V(vx,vy,vz),steer,dmg,fuel,gear,comps,brake,lights,foot,gone};
   if(id===myId)reconcile(s,m.ack,m.av);else{const c=others.get(id);if(c){c.buf.push(s);if(c.buf.length>30)c.buf.shift()}}}}}

// Compare the server's state with what we predicted when that input was sent, then blend out the difference.
function reconcile(s,ack,av){car.dmg=s.dmg;car.fuel=s.fuel;
 const h=history.get(ack);if(!h)return;for(const k of history.keys())if(k<=ack)history.delete(k);
 const e=s.p.clone().sub(h.p),d=e.length();
 if(d>6){car.p.copy(s.p);car.q.copy(s.q);car.v.copy(s.v);car.av.fromArray(av);history.clear();return}
 const k=d>.15?.12:.03;e.multiplyScalar(k);car.p.add(e);car.v.add(s.v.clone().sub(h.v).multiplyScalar(k));
 const dq=s.q.clone().multiply(h.q.clone().invert());car.q.premultiply(new T.Quaternion().slerp(dq,k)).normalize();
 for(const x of history.values())x.p.add(e)}

const oldUse=use;acts.KeyE=()=>{const was=walking,busy=anim;oldUse();if(NET.on&&!busy){if(!was&&walking)send({t:'exit'});else if(was&&anim)send({t:'enter'})}};
$('bUse').onclick=()=>acts.KeyE();
const oldRec=acts.KeyR;acts.KeyR=()=>{oldRec();if(NET.on){history.clear();send({t:'recover'})}};
for(const id of['bW','bT','mW','mT']){const f=$(id).onclick;$(id).onclick=()=>NET.on?say('The host sets weather and time'):f()}
[...$('trucks').children].forEach(b=>{const f=b.onclick;b.onclick=()=>NET.on?say('Leave the room to change vehicle'):f()});

NET.tick=dt=>{if(!NET.on)return;const now=performance.now();
 if(now-sendT>33){sendT=now;const k={},on=!menu&&!walking;if(on){for(const[a,b]of[['KeyW','ArrowUp'],['KeyS','ArrowDown'],['KeyA','ArrowLeft'],['KeyD','ArrowRight'],['KeyH','KeyH']])if(key[a]||key[b])k[a]=1}
  history.set(++seq,{p:car.p.clone(),q:car.q.clone(),v:car.v.clone()});if(history.size>90)history.delete(history.keys().next().value);
  send({t:'input',seq,k,j:on?joy.x:0,f:fwd4,l:lights,park:!on,foot:walking?[me.p.x,me.p.y,me.p.z,man.h]:null})}
 const at=now-120;                                   // render others slightly in the past
 for(const c of others.values()){const b=c.buf;if(!b.length)continue;
  while(b.length>2&&b[1].t<at)b.shift();
  const a=b[0],n=b[1]||a,f=clamp((at-a.t)/(n.t-a.t||1),0,1),late=clamp((at-n.t)/1000,0,.2); // short extrapolation if packets are late
  c.p.lerpVectors(a.p,n.p,f).addScaledVector(n.v,late);c.q.slerpQuaternions(a.q,n.q,f);c.v.copy(n.v);c.steer=a.steer+(n.steer-a.steer)*f;c.dmg=n.dmg;c.gear=n.gear;
  c.g.visible=c.blob.visible=true;const roll=c.v.dot(V(0,0,1).applyQuaternion(c.q))*dt/c.s.R;
  c.wheels.forEach((w,i)=>{const comp=n.comps[i]||0;w.hub.position.set(w.x,.15-(.5-comp),w.z);w.hub.rotation.y=w.front?c.steer:0;w.spin.rotation.x+=roll});
  c.tag.position.set(c.p.x,c.p.y+3.4,c.p.z);
  c.man.visible=!!n.foot;if(n.foot){const to=V(n.foot[0],n.foot[1],n.foot[2]),moved=c.man.position.distanceTo(to);if(moved>8)c.man.position.copy(to);else c.man.position.lerp(to,Math.min(1,dt*12));c.man.rotation.set(0,n.foot[3],0);
   c.man.children[0].children.filter(o=>o.isGroup).forEach((limb,i)=>limb.rotation.x=moved>.04?Math.sin(now/130+i*Math.PI)*.6:0)}}
 requestAnimationFrame(()=>{for(const c of others.values()){const b=c.buf[c.buf.length-1];if(b){c.tail.emissiveIntensity=b.brake?2.5:.1;c.head.emissiveIntensity=b.lights?2:0}}})};
})();
