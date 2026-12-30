// TerraTrail multiplayer server: authoritative physics, rooms, chat.
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto'),THREE=require('three'),{WebSocketServer}=require('ws');
const PUB=fs.existsSync(path.join(__dirname,'public'))?path.join(__dirname,'public'):__dirname,src=fs.readFileSync(path.join(PUB,'index.html'),'utf8');
const between=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i+a.length);if(i<0||j<0)throw Error('index.html is missing '+a);return src.slice(i,j)};
// The physics and terrain are cut straight out of the client, so both sides always match.
const code=[between('const T=THREE','// ---------- scene'),between('const solids=new Map()','const mat='),between('const SPECS=[','const shade='),between('function sim(','function dial('),`
var key={},joy={x:0},fwd4=true,weather=0,cars=[];const G={veg:1},spray=()=>{},track=()=>{},thud=()=>{};
for(const[n,ok,seed,rad,type]of[[9000,OKT,7919,.45,'tree'],[1800,OKR,15838,.9,'rock'],[260,OKD,23757,2.8,'rock']])place(n,ok,seed).forEach(p=>addSolid(p[0],p[1],rad*p[2],0));
for(const[tx,tz]of towns){for(let i=0;i<5;i++){const a=i*1.256+.4,x=tx+Math.cos(a)*18,z=tz+Math.sin(a)*18;if(roadDist(x,z)>=7)addSolid(x,z,3.4)}addSolid(tx+8,tz+8,.7)}
for(let z=292;z<=368;z+=2)if(z%8===4)for(const x of[-4.4,4.4])addSolid(x,z,.25);
return{SPECS,H,step(c,i,dt,w){key=i.k;joy={x:i.j};fwd4=i.f;weather=w;sim(c,dt,!i.park)},collide(c,all){cars=all;collide(c)}};`].join('\n');
const api=new Function('THREE',code)(THREE),V=THREE.Vector3;

const rooms=new Map(),DT=1/180,GRACE=30000;
const clean=(t,n,d)=>String(t??'').replace(/[\u0000-\u001f<>]/g,'').trim().slice(0,n)||d;
const int=(v,a,b,d)=>Number.isFinite(+v)?Math.min(b,Math.max(a,Math.round(+v))):d;
const idle=()=>({k:{},j:0,f:true,park:true,seq:0});
const send=(p,m)=>{if(p.ws&&p.ws.readyState===1&&p.ws.bufferedAmount<200000)p.ws.send(JSON.stringify(m))};
const all=(r,m)=>r.players.forEach(p=>send(p,m));
const info=r=>({t:'room',name:r.name,max:r.max,weather:r.weather,hour:r.hour,host:r.host,players:[...r.players.values()].map(p=>({id:p.id,name:p.name,v:p.v}))});
const list=()=>[...rooms].map(([id,r])=>({id,name:r.name,n:r.players.size,max:r.max,locked:!!r.pass}));
function newCar(v,slot){const s=api.SPECS[v],x=-28+(slot%8)*9,z=16+Math.floor(slot/8)*11;
 return{s,p:new V(x,api.H(x,z)+1.6,z),v:new V(),q:new THREE.Quaternion(),av:new V(),steer:0,fuel:100,dmg:0,gear:1,
 wheels:s.ax.flatMap((wz,i)=>[-1,1].map(k=>({x:k*(s.w/2+.04),z:wz,hub:new THREE.Group(),spin:new THREE.Group(),front:i===0,comp:0})))}}
function leave(r,p){r.players.delete(p.id);all(r,{t:'note',text:p.name+' left'});
 if(!r.players.size){for(const[id,x]of rooms)if(x===r)rooms.delete(id);return}
 if(r.host===p.id){r.host=r.players.keys().next().value;all(r,{t:'note',text:r.players.get(r.host).name+' is now host'})}all(r,info(r))}
function join(ws,r,id,m){
 let p=[...r.players.values()].find(x=>x.token===m.token);
 if(p){if(p.ws)p.ws.close();p.ws=ws;p.gone=0;p.input=idle()}
 else{if(r.pass&&m.pass!==r.pass)return ws.send(JSON.stringify({t:'error',text:'Wrong password'}));
  if(r.players.size>=r.max)return ws.send(JSON.stringify({t:'error',text:'Room is full'}));
  const used=new Set([...r.players.values()].map(x=>x.slot));let slot=0;while(used.has(slot))slot++;
  const v=int(m.v,0,api.SPECS.length-1,0);
  p={id:r.next++,slot,token:crypto.randomUUID(),name:clean(m.name,16,'Driver'),v,car:newCar(v,slot),input:idle(),foot:null,ws,gone:0,chat:0};
  r.players.set(p.id,p);if(!r.players.has(r.host))r.host=p.id;all(r,{t:'note',text:p.name+' joined'})}
 ws.room=r;ws.p=p;const c=p.car;
 send(p,{t:'joined',room:id,id:p.id,token:p.token,state:[...c.p.toArray(),...c.q.toArray()]});all(r,info(r))}
function handle(ws,m){const r=ws.room,p=ws.p;
 if(m.t==='list')return ws.send(JSON.stringify({t:'list',rooms:list()}));
 if(m.t==='create'&&!r){if(rooms.size>=20)return ws.send(JSON.stringify({t:'error',text:'Server has too many rooms'}));
  const id=crypto.randomBytes(3).toString('hex'),room={name:clean(m.room,24,'Trail run'),max:int(m.max,2,16,8),pass:clean(m.pass,24,''),weather:0,hour:17.3,players:new Map(),next:1,host:0,tick:0};
  rooms.set(id,room);return join(ws,room,id,m)}
 if(m.t==='join'&&!r){const room=rooms.get(m.room);return room?join(ws,room,m.room,m):ws.send(JSON.stringify({t:'error',text:'That room has closed',gone:true}))}
 if(!r)return;
 if(m.t==='input'){const k={};for(const n of['KeyW','KeyS','KeyA','KeyD','KeyH'])if(m.k&&m.k[n])k[n]=1;
  p.input={k,j:Math.max(-1,Math.min(1,+m.j||0)),f:!!m.f,park:!!m.park||!!p.foot,seq:int(m.seq,0,1e9,0)};p.lights=!!m.l;
  if(p.foot&&Array.isArray(m.foot)&&m.foot.every(Number.isFinite)){const[x,y,z,h]=m.foot,d=Math.hypot(x-p.foot[0],z-p.foot[2]);if(d<6)p.foot=[x,y,z,h]}}
 else if(m.t==='exit'&&!p.foot){const c=p.car;if(c.v.length()<2.5){const s=new V(c.s.w/2+1.1,0,0).applyQuaternion(c.q).add(c.p);p.foot=[s.x,api.H(s.x,s.z),s.z,0]}}
 else if(m.t==='enter'&&p.foot){if(Math.hypot(p.foot[0]-p.car.p.x,p.foot[2]-p.car.p.z)<8)p.foot=null}
 else if(m.t==='recover'&&!p.foot){const c=p.car,f=new V(0,0,1).applyQuaternion(c.q);c.q.setFromAxisAngle(new V(0,1,0),Math.atan2(f.x,f.z));c.p.y=api.H(c.p.x,c.p.z)+2;c.v.set(0,0,0);c.av.set(0,0,0)}
 else if(m.t==='chat'){const text=clean(m.text,160,'');if(text&&Date.now()-p.chat>600){p.chat=Date.now();all(r,{t:'chat',name:p.name,text})}}
 else if(m.t==='settings'&&r.host===p.id){r.max=int(m.max,Math.max(2,r.players.size),16,r.max);r.weather=int(m.weather,0,2,r.weather);if(Number.isFinite(m.hour))r.hour=((m.hour%24)+24)%24;all(r,info(r))}
 else if(m.t==='leave'){ws.room=ws.p=null;leave(r,p)}}

let last=Date.now(),acc=0;
setInterval(()=>{const now=Date.now();acc=Math.min(.1,acc+(now-last)/1000);const dt=(now-last)/1000;last=now;
 for(;acc>=DT;acc-=DT)for(const r of rooms.values())for(const p of r.players.values())api.step(p.car,p.input,DT,r.weather);
 for(const r of rooms.values()){const cs=[...r.players.values()].map(p=>p.car);
  r.hour=(r.hour+dt/60)%24;
  for(const p of r.players.values()){api.collide(p.car,cs);const c=p.car;
   if(!p.input.park)c.fuel=Math.max(0,c.fuel-dt*(p.input.k.KeyW?.14:.02));
   if(p.gone&&now-p.gone>GRACE)leave(r,p)}
  if(++r.tick%3===0){const n=x=>Math.round(x*1000)/1000;
   const ps=[...r.players.values()].map(p=>{const c=p.car;return[p.id,...c.p.toArray().map(n),...c.q.toArray().map(n),...c.v.toArray().map(n),n(c.steer),Math.round(c.dmg),Math.round(c.fuel),c.gear,c.wheels.map(w=>n(w.comp)),p.input.park?0:(p.input.k.KeyS||p.input.k.KeyH?1:0),p.lights?1:0,p.foot&&p.foot.map(n),p.gone?1:0]});
   for(const p of r.players.values())send(p,{t:'s',ack:p.input.seq,hour:n(r.hour),av:p.car.av.toArray().map(n),ps})}}
},1000/60);

const types={'.html':'text/html; charset=utf-8','.js':'text/javascript'};
const server=http.createServer((q,res)=>{const u=q.url.split('?')[0],f={'/':'index.html','/index.html':'index.html','/net.js':'net.js'}[u];
 if(u==='/health'){res.end('ok');return}if(!f){res.writeHead(404);return res.end('Not found')}
 res.writeHead(200,{'Content-Type':types[path.extname(f)],'Cache-Control':'no-cache'});fs.createReadStream(path.join(PUB,f)).pipe(res)});
const wss=new WebSocketServer({server,maxPayload:2048});
wss.on('connection',ws=>{ws.alive=true;let n=0,t=Date.now();ws.on('pong',()=>ws.alive=true);ws.on('error',()=>{});
 ws.on('message',d=>{if(Date.now()-t>1000){t=Date.now();n=0}if(++n>90)return;let m;try{m=JSON.parse(d)}catch{return}if(m&&typeof m==='object')try{handle(ws,m)}catch(e){console.error(e)}});
 ws.on('close',()=>{const p=ws.p;if(p&&p.ws===ws){p.ws=null;p.gone=Date.now();p.input=idle()}})});
setInterval(()=>wss.clients.forEach(ws=>{if(!ws.alive)return ws.terminate();ws.alive=false;ws.ping()}),10000);
server.listen(process.env.PORT||8080,()=>console.log('TerraTrail server on port '+(process.env.PORT||8080)));
