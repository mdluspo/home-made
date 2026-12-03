import express from 'express';
import { createServer } from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import { randomUUID, randomBytes } from 'node:crypto';
import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {loadEnvFile} from 'node:process';
import { initialHome, validateHome, canTravel, migrateHome, homeSpawn, normalizePlan } from './src/model.js';
import {linkFloorBlueprints,floorHome,stackLayers,stairTravel} from './src/floors.js';
import {backgroundProvider,cloudBackgroundRemoval} from './backgroundRemoval.js';
import {allowedOrigin} from './serverOrigins.js';

try{loadEnvFile();}catch(e){if(e.code!=='ENOENT')throw e;}
const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server, path: '/live', maxPayload: 12 * 1024 * 1024 });
const dataDir = process.env.WORLD_DATA_DIR ? pathToFileURL(resolve(process.env.WORLD_DATA_DIR)+'/') : new URL('./data/', import.meta.url);
await mkdir(dataDir, { recursive: true });
let db = { profiles: {}, homes: {} };
try { db = JSON.parse(await readFile(new URL('world.json', dataDir), 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; }
let saveTimer, writeQueue = Promise.resolve();
function persist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const snapshot = JSON.stringify(db);
    writeQueue = writeQueue.then(async () => {
      await writeFile(new URL('world.tmp', dataDir), snapshot);
      await rename(new URL('world.tmp', dataDir), new URL('world.json', dataDir));
    }).catch(e => console.error('Could not save world:', e));
  }, 200);
}
const token = () => randomBytes(24).toString('hex');
for (const home of Object.values(db.homes)) {
  const state=linkFloorBlueprints(normalizePlan(migrateHome(home.state)));
  if(JSON.stringify(state)!==JSON.stringify(home.state)){home.state=state;home.version++;persist();}
}
const safeProfile = p => ({ id: p.id, username:p.username, name: p.name, color: p.color, face:p.face||'smile', accessory:p.accessory||'none', homeId: p.homeId||null, lotIndex:db.homes[p.homeId]?.lotIndex??0 });
const streetCount=()=>Math.max(6,...Object.values(db.homes).map(h=>(h.lotIndex??0)+3));
const findProfile = t => Object.values(db.profiles).find(p => p.token === t);
const roleFor = (home, p) => home.owner === p.id ? 'owner' : home.permissions[p.id] || (home.public ? 'viewer' : null);
const send = (ws, type, payload) => ws.readyState === WebSocket.OPEN && ws.send(JSON.stringify({ type, ...payload }));
function broadcast(homeId, type, payload, except) {
  for (const ws of wss.clients) if (ws.homeId === homeId && ws !== except) send(ws, type, payload);
}
function presence(homeId) {
  if(!homeId)return;
  const players = [...wss.clients].filter(ws => ws.homeId === homeId && ws.profile).map(ws => ({ ...safeProfile(ws.profile), connectionId: ws.connectionId, position: ws.position || { x: 540, y: 575 }, level:ws.level||1,role: ws.role }));
  broadcast(homeId, 'presence', { players });
}
function streetPresence(){
  const players=[...wss.clients].filter(w=>w.street&&w.readyState===WebSocket.OPEN).map(w=>({...safeProfile(w.profile),connectionId:w.connectionId,position:w.streetPosition}));
  for(const ws of wss.clients)if(ws.street)send(ws,'streetpresence',{players});
}
app.use('/api', (req,res,next)=>{
  const origin=req.headers.origin;
  res.vary('Origin');
  if(!allowedOrigin(origin,req.headers.host))return res.status(403).json({error:'This website cannot connect to this neighborhood.'});
  if(origin)res.setHeader('Access-Control-Allow-Origin',origin);
  res.setHeader('Access-Control-Allow-Headers','Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Methods','GET, POST, PATCH, DELETE, OPTIONS');
  res.setHeader('Cache-Control','no-store');
  if(req.method==='OPTIONS')return res.sendStatus(204);
  next();
});
app.get('/api/health',(_,res)=>res.json({service:'home-made',ready:true}));
app.use(express.json({ limit: '12mb' }));
app.post('/api/session', (req, res) => {
  let profile = findProfile(req.body.token);
  if(req.body.username!==undefined){
    const username=String(req.body.username).trim();
    if(!/^[a-zA-Z0-9_][a-zA-Z0-9_-]{1,23}$/.test(username))return res.status(400).json({error:'Use 2–24 letters, numbers, underscores or hyphens. Start with a letter, number or underscore.'});
    const existing=Object.values(db.profiles).find(p=>p.username?.toLowerCase()===username.toLowerCase());
    if(existing)profile=existing;
    else if(profile&&!profile.username){profile.username=username;profile.name=username;persist();}
    else profile=null;
    if(!profile){
      const id = randomUUID();
      profile = { id, token: token(), username, name: username, color: '#a2ad83', homeId:null };
      db.profiles[id] = profile;
      persist();
    }
  }
  if(!profile?.username)return res.status(401).json({error:'Enter your username to join the neighborhood.'});
  res.json({ profile: safeProfile(profile), token: profile.token });
});
app.use('/api', (req, res, next) => {
  req.profile = findProfile(req.headers.authorization?.replace('Bearer ', ''));
  if (!req.profile?.username) return res.status(401).json({ error: 'Enter your username to join the neighborhood.' });
  next();
});
app.patch('/api/profile', (req, res) => {
  const name = String(req.body.name || '').trim().slice(0, 24);
  if (!name) return res.status(400).json({ error: 'Your name needs a little something.' });
  req.profile.name = name;
  if (/^#[0-9a-f]{6}$/i.test(req.body.color)) req.profile.color = req.body.color;
  if(['smile','sleepy','surprised','plain'].includes(req.body.face))req.profile.face=req.body.face;
  if(['none','sprout','bow','hat'].includes(req.body.accessory))req.profile.accessory=req.body.accessory;
  persist();
  for (const ws of wss.clients) if (ws.profile?.id === req.profile.id) presence(ws.homeId);
  streetPresence();
  res.json(safeProfile(req.profile));
});
app.get('/api/neighborhood', (req, res) => {
  res.json(Object.values(db.homes).map(h => ({ id: h.id, lotIndex:h.lotIndex, name: h.state.name, built:h.state.boundary.length>=3, owner: safeProfile(db.profiles[h.owner]), public: h.public, visitors: [...wss.clients].filter(w => w.homeId === h.id).length, canVisit: !!roleFor(h, req.profile) })));
});
app.post('/api/lots/claim',(req,res)=>{
  const lotIndex=req.body.lotIndex;
  if(!Number.isInteger(lotIndex)||lotIndex<0||lotIndex>=streetCount())return res.status(400).json({error:'Choose an available lot on this street.'});
  const outside=[...wss.clients].some(w=>w.profile?.id===req.profile.id&&w.street&&Math.floor(w.streetPosition.x/360)===lotIndex);
  if(!outside)return res.status(409).json({error:'Walk to the lot outside before claiming it.'});
  if(Object.values(db.homes).some(h=>h.lotIndex===lotIndex))return res.status(409).json({error:'Someone already claimed this lot. Try the next one.'});
  const state=req.body.state||initialHome();
  if(!validateHome(state))return res.status(400).json({error:'This floor plan could not be placed.'});
  const id=randomUUID();
  db.homes[id]={id,owner:req.profile.id,lotIndex,public:true,permissions:{},invites:{},version:0,state:linkFloorBlueprints(normalizePlan(state))};
  req.profile.homeId=id;persist();
  res.status(201).json({homeId:id,profile:safeProfile(req.profile)});
});
app.patch('/api/homes/:id/name',(req,res)=>{
  const home=db.homes[req.params.id];
  if(!home||home.owner!==req.profile.id)return res.status(403).json({error:'Only the homeowner can rename this house.'});
  const name=String(req.body.name||'').trim().slice(0,80);
  if(!name)return res.status(400).json({error:'Give your home a name.'});
  home.state={...home.state,name};home.version++;persist();
  broadcast(home.id,'updated',{state:home.state,version:home.version});res.json({ok:true});
});
app.get('/api/background-removal',(_,res)=>res.json({provider:backgroundProvider()}));
const cutoutRequests=new Map();
setInterval(()=>{for(const [id,time] of cutoutRequests)if(Date.now()-time>60000)cutoutRequests.delete(id);},60000).unref();
app.post('/api/background-removal',async(req,res)=>{
  if(backgroundProvider()==='local')return res.status(503).json({error:'Detailed cleanup is not available.'});
  if(Date.now()-(cutoutRequests.get(req.profile.id)||0)<3000)return res.status(429).json({error:'Wait a moment before trying again.'});
  const match=/^data:image\/(?:png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(req.body.image||'');
  if(!match||match[1].length>10*1024*1024)return res.status(400).json({error:'Choose a smaller PNG, JPG, or WebP image.'});
  cutoutRequests.set(req.profile.id,Date.now());
  try{
    res.json(await cloudBackgroundRemoval(match[1]));
  }catch(e){res.status(502).json({error:e.name==='TimeoutError'?'Background removal timed out. Try Quick cleanup.':e.message});}
});
app.get('/api/homes/:id/access', (req, res) => {
  const home = db.homes[req.params.id];
  if (!home || home.owner !== req.profile.id) return res.status(403).json({ error: 'Only the homeowner can manage guests.' });
  res.json({ public: home.public, collaborators: Object.entries(home.permissions).map(([id, role]) => ({ ...safeProfile(db.profiles[id]), role })) });
});
app.patch('/api/homes/:id/access', (req, res) => {
  const home = db.homes[req.params.id];
  if (!home || home.owner !== req.profile.id) return res.status(403).json({ error: 'Only the homeowner can manage guests.' });
  if (typeof req.body.public === 'boolean') home.public = req.body.public;
  if (req.body.playerId && db.profiles[req.body.playerId] && req.body.playerId !== home.owner) {
    if (['viewer', 'decorator', 'builder'].includes(req.body.role)) home.permissions[req.body.playerId] = req.body.role;
    else delete home.permissions[req.body.playerId];
  }
  for (const ws of wss.clients) if (ws.homeId === home.id) {
    ws.role = roleFor(home, ws.profile);
    send(ws, 'role', { role: ws.role, public: home.public });
    if (!ws.role) { ws.homeId = null; send(ws, 'error', { message: 'This home is now private. Head back to your own little place.' }); }
  }
  presence(home.id);
  persist();
  res.json({ ok: true });
});
app.post('/api/homes/:id/invite', (req, res) => {
  const home = db.homes[req.params.id];
  if (!home || home.owner !== req.profile.id) return res.status(403).json({ error: 'Only the homeowner can make invitations.' });
  const code = token();
  home.invites[code] = { role: ['viewer', 'decorator', 'builder'].includes(req.body.role) ? req.body.role : 'viewer', expires: Date.now() + 7 * 86400000 };
  persist();
  res.json({ code });
});
wss.on('connection', (ws, req) => {
  const origin = req.headers.origin;
  if (!allowedOrigin(origin,req.headers.host)) return ws.close(1008, 'Unrecognized origin');
  ws.profile = findProfile(new URL(req.url, 'http://localhost').searchParams.get('token'));
  if (!ws.profile?.username) return ws.close(1008, 'Please sign in');
  ws.connectionId = randomUUID();
  ws.alive = true;
  ws.on('pong', () => { ws.alive = true; });
  ws.on('message', raw => {
    try {
      const msg = JSON.parse(raw.toString());
      if(msg.type==='street'){
        const previous=ws.homeId;ws.homeId=null;ws.street=true;
        ws.streetPosition={x:safeProfile(ws.profile).lotIndex*360+180,y:580};
        if(previous)presence(previous);streetPresence();return;
      }
      if(msg.type==='streetmove'&&ws.street){
        if(Number.isFinite(msg.x)&&Number.isFinite(msg.y)&&msg.x>=40&&msg.x<=streetCount()*360-40&&msg.y>=530&&msg.y<=650){
          ws.streetPosition={x:msg.x,y:msg.y};
          for(const other of wss.clients)if(other.street&&other!==ws)send(other,'streetmove',{connectionId:ws.connectionId,position:ws.streetPosition});
        }return;
      }
      if (msg.type === 'join') {
        const home = db.homes[msg.homeId];
        if (!home) return send(ws, 'error', { message: 'This home could not be found.' });
        const invite = home.invites[msg.invite];
        if (invite && invite.expires > Date.now() && home.owner !== ws.profile.id) { home.permissions[ws.profile.id] = invite.role; persist(); }
        const role = roleFor(home, ws.profile);
        if (!role) return send(ws, 'error', { message: 'This little home is private. Ask the owner for an invitation.' });
        const previous = ws.homeId;
        const wasStreet=ws.street;ws.street=false;
        ws.level=stackLayers(home.state,1).active?.level||1;
        ws.homeId = home.id; ws.role = role; ws.position = homeSpawn(floorHome(home.state,stackLayers(home.state,ws.level).active));
        if(wasStreet)streetPresence();
        if (previous) presence(previous);
        send(ws, 'home', { homeId: home.id, state: home.state, version: home.version, role, public: home.public });
        presence(home.id);
      }
      const home = db.homes[ws.homeId];
      if (!home) return;
      if(msg.type==='explore'){
        const floor=stackLayers(home.state,msg.level).active;
        ws.level=floor?.level||1;ws.position=homeSpawn(floorHome(home.state,floor));
        send(ws,'position',{position:ws.position,level:ws.level});presence(home.id);return;
      }
      if (msg.type === 'update') {
        ws.role = roleFor(home, ws.profile);
        if (!['owner', 'builder', 'decorator'].includes(ws.role)) return send(ws, 'error', { message: 'You have a visitor pass. Ask the owner for decorating permission.' });
        if (msg.version !== home.version) return send(ws, 'conflict', { state: home.state, version: home.version });
        if (!validateHome(msg.state)) return send(ws, 'error', { message: 'That change could not be saved. Try a smaller image or fewer objects.' });
        if (ws.role === 'decorator') {
          for (const key of ['boundary', 'sections', 'removedJoins', 'walls', 'openings', 'stairs', 'blueprints', 'floorBlueprints', 'floorOffsets', 'floorOrigins', 'wallColor', 'floor', 'name']) if (JSON.stringify(msg.state[key]) !== JSON.stringify(home.state[key])) return send(ws, 'error', { message: 'Only builders can change the floor plan.' });
        }
        home.state = linkFloorBlueprints(normalizePlan({...msg.state,name:home.state.name})); home.version++;
        persist();
        broadcast(home.id, 'updated', { state: home.state, version: home.version, by: ws.profile.name, clientId: msg.clientId });
      }
      if (msg.type === 'move' && Number.isFinite(msg.x) && Number.isFinite(msg.y)) {
        const floor=stackLayers(home.state,ws.level).active,travel=stairTravel(home.state,ws.level,ws.position);
        const stair=travel&&msg.level===travel.level&&Math.hypot(msg.x-travel.position.x,msg.y-travel.position.y)<3;
        if(stair||((msg.level==null||msg.level===ws.level)&&canTravel(ws.position,msg,floorHome(home.state,floor)))){
          if(stair)ws.level=travel.level;
          ws.position = { x: msg.x, y: msg.y };
          broadcast(home.id, 'move', { connectionId: ws.connectionId, position: ws.position,level:ws.level }, ws);
        }else send(ws,'position',{position:ws.position,level:ws.level});
      }
      if (msg.type === 'chat' && typeof msg.text === 'string' && Date.now() - (ws.lastChat || 0) > 500) {
        ws.lastChat = Date.now();
        broadcast(home.id, 'chat', { id: randomUUID(), name: ws.profile.name, text: msg.text.trim().slice(0, 240), color: ws.profile.color });
      }
    } catch { send(ws, 'error', { message: 'A little hiccup. Please try that again.' }); }
  });
  ws.on('close', () => {presence(ws.homeId);if(ws.street)streetPresence();});
  ws.on('error', () => {});
});
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.alive) { ws.terminate(); continue; }
    ws.alive = false; ws.ping();
  }
}, 30000).unref();
app.use('/api',(_,res)=>res.status(404).json({error:'This neighborhood request could not be found.'}));
if (process.argv.includes('--production') || process.env.NODE_ENV==='production') {
  const dist=fileURLToPath(new URL('./dist/',import.meta.url));
  app.use(express.static(dist));
  app.get('/{*path}', (_, res) => res.sendFile(resolve(dist,'index.html')));
} else {
  const { createServer: createViteServer } = await import('vite');
  const vite = await createViteServer({ server: { middlewareMode: true }, appType: 'spa' });
  app.use(vite.middlewares);
}
const port = Number(process.env.PORT || 3000);
server.listen(port, '0.0.0.0', () => console.log(`Home, Made is ready at http://localhost:${server.address().port}`));
async function shutdown() {
  clearTimeout(saveTimer);
  await writeQueue;
  await writeFile(new URL('world.json', dataDir), JSON.stringify(db));
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
