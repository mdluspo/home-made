import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdir,mkdtemp,rm,readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,sep} from 'node:path';
import {WebSocket} from 'ws';
import {initialHome,normalizePlan,rectangleFromPoints} from '../src/model.js';

function inbox(socket){
  const messages=[],waiting=[];
  socket.on('message',raw=>{
    const msg=JSON.parse(raw),at=waiting.findIndex(w=>w.type===msg.type);
    if(at<0)messages.push(msg);else waiting.splice(at,1)[0].resolve(msg);
  });
  return type=>{
    const at=messages.findIndex(m=>m.type===type);
    if(at>=0)return Promise.resolve(messages.splice(at,1)[0]);
    return new Promise((resolve,reject)=>{
      const timeout=setTimeout(()=>reject(Error('No message: '+type)),5000);
      waiting.push({type,resolve:msg=>{clearTimeout(timeout);resolve(msg);}});
    });
  };
}
test('sessions, explicit lot claims, naming, player appearance and authoritative movement',{timeout:25000},async t=>{
  await mkdir(tmpdir(),{recursive:true});
  const dir=await mkdtemp(join(tmpdir(),'homemade-test-'));
  await writeFile(join(dir,'world.json'),JSON.stringify({homes:{},profiles:{legacy:{id:'legacy',token:'legacy-token',name:'Old player',color:'#a2ad83',homeId:null}}}));
  const child=spawn(process.execPath,['server.js','--production'],{cwd:resolve('.'),env:{...process.env,PORT:'0',WORLD_DATA_DIR:dir,ALLOWED_ORIGINS:'https://home-made.vercel.app',REMOVE_BG_API_KEY:'',LEONARDO_API_KEY:''},stdio:['ignore','pipe','pipe']});
  const sockets=[];
  t.after(async()=>{
    for(const s of sockets)s.terminate();
    child.kill();await once(child,'exit').catch(()=>{});
    const target=resolve(dir);assert.ok(target.startsWith(resolve(tmpdir())+sep));
    await rm(target,{recursive:true,force:true});
  });
  const port=await new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>reject(Error('Server did not start')),10000);
    child.on('error',reject);child.stderr.on('data',b=>reject(Error(b.toString())));
    child.stdout.on('data',b=>{const m=/localhost:(\d+)/.exec(b.toString());if(m){clearTimeout(timeout);resolve(m[1]);}});
  });
  const api=async(path,{token,body,method=body?'POST':'GET'}={})=>{
    const r=await fetch(`http://127.0.0.1:${port}/api${path}`,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})});
    return {status:r.status,data:await r.json()};
  };
  assert.deepEqual((await api('/health')).data,{service:'home-made',ready:true});
  const preflight=await fetch(`http://127.0.0.1:${port}/api/session`,{method:'OPTIONS',headers:{Origin:'https://home-made.vercel.app','Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'content-type,authorization'}});
  assert.equal(preflight.status,204);assert.equal(preflight.headers.get('access-control-allow-origin'),'https://home-made.vercel.app');
  const rejected=await fetch(`http://127.0.0.1:${port}/api/session`,{method:'POST',headers:{Origin:'https://untrusted.example.com','Content-Type':'application/json'},body:JSON.stringify({username:'intruder'})});
  assert.equal(rejected.status,403);assert.equal(rejected.headers.get('access-control-allow-origin'),null);
  assert.equal((await api('/session',{body:{}})).status,401);
  assert.equal((await api('/session',{body:{username:'bad name!'}})).status,400);
  assert.equal((await api('/session',{body:{username:'x'}})).status,400);
  const legacy=(await api('/session',{body:{token:'legacy-token',username:'old_builder'}})).data;
  assert.equal(legacy.profile.id,'legacy');assert.equal(legacy.profile.username,'old_builder');
  const one=(await api('/session',{body:{username:'fern_builder'}})).data,two=(await api('/session',{body:{username:'moss_friend'}})).data;
  assert.equal(one.profile.username,'fern_builder');
  assert.equal((await api('/session',{body:{username:'FERN_BUILDER'}})).data.profile.id,one.profile.id);
  assert.equal((await api('/session',{body:{token:one.token}})).data.profile.id,one.profile.id);
  assert.equal((await api('/session',{body:{token:'expired'}})).status,401);
  assert.equal(one.profile.homeId,null);assert.equal(two.profile.homeId,null);
  assert.equal((await api('/missing',{token:one.token})).status,404);
  assert.deepEqual((await api('/neighborhood',{token:one.token})).data,[]);
  assert.equal((await api('/lots/claim',{token:one.token,body:{lotIndex:0}})).status,409);
  const connect=async token=>{const socket=new WebSocket(`ws://127.0.0.1:${port}/live?token=${token}`,{origin:'https://home-made.vercel.app'});sockets.push(socket);const next=inbox(socket);await once(socket,'open');return {socket,next,send:msg=>socket.send(JSON.stringify(msg))};};
  const a=await connect(one.token);a.send({type:'street'});await a.next('streetpresence');
  const claim=await api('/lots/claim',{token:one.token,body:{lotIndex:0}});
  assert.equal(claim.status,201);const id=claim.data.homeId;
  assert.equal((await api('/neighborhood',{token:one.token})).data[0].built,false);
  const b=await connect(two.token);b.send({type:'street'});await b.next('streetpresence');
  const street=await a.next('streetpresence');
  assert.deepEqual(street.players.map(p=>p.username).sort(),['fern_builder','moss_friend']);
  b.send({type:'streetmove',x:540,y:580});
  assert.deepEqual((await a.next('streetmove')).position,{x:540,y:580});
  b.send({type:'streetmove',x:180,y:580});await a.next('streetmove');
  assert.equal((await api('/lots/claim',{token:two.token,body:{lotIndex:0}})).status,409);
  assert.equal((await api('/lots/claim',{token:one.token,body:{lotIndex:5}})).status,409);
  assert.equal((await api(`/homes/${id}/name`,{token:two.token,method:'PATCH',body:{name:'No'}})).status,403);
  assert.equal((await api(`/homes/${id}/name`,{token:one.token,method:'PATCH',body:{name:'Clover Cottage'}})).status,200);
  a.send({type:'join',homeId:id});let home=await a.next('home');
  const plan=normalizePlan({...initialHome(),boundary:rectangleFromPoints({x:100,y:100},{x:900,y:600}),walls:[{id:'wall',points:[{x:500,y:100},{x:500,y:600}]}],openings:[{id:'door',type:'door',x:500,y:350,angle:90,open:false}]});
  a.send({type:'update',version:home.version,state:plan});home=await a.next('updated');
  assert.equal(home.state.name,'Clover Cottage');
  assert.equal((await api('/neighborhood',{token:one.token})).data[0].built,true);
  b.send({type:'join',homeId:id});assert.equal((await b.next('home')).role,'viewer');
  b.send({type:'chat',text:'Hello from Moss!'});
  assert.equal((await a.next('chat')).text,'Hello from Moss!');
  a.send({type:'explore',level:1});await a.next('position');
  a.send({type:'move',x:300,y:350,level:1});
  a.send({type:'move',x:700,y:350,level:1});
  assert.deepEqual((await a.next('position')).position,{x:300,y:350});
  a.send({type:'update',version:home.version,state:{...home.state,openings:home.state.openings.map(o=>({...o,open:true}))}});home=await a.next('updated');
  a.send({type:'move',x:700,y:350,level:1});
  // A rejected exterior move reports the last accepted position beyond the open doorway.
  a.send({type:'move',x:950,y:350,level:1});
  assert.deepEqual((await a.next('position')).position,{x:700,y:350});
  const profile=await api('/profile',{token:one.token,method:'PATCH',body:{name:'Fern',color:'#123456',face:'sleepy',accessory:'sprout'}});
  assert.equal(profile.data.face,'sleepy');assert.equal(profile.data.accessory,'sprout');
  assert.equal((await api('/background-removal',{token:one.token})).data.provider,'local');
  assert.equal((await api('/background-removal',{token:one.token,body:{image:'no'}})).status,503);
  await new Promise(resolve=>setTimeout(resolve,350));
  const saved=JSON.parse(await readFile(join(dir,'world.json'),'utf8'));
  assert.equal(Object.keys(saved.homes).length,1);
  assert.equal(saved.profiles[one.profile.id].accessory,'sprout');
});
