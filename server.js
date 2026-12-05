import express from 'express';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {loadEnvFile} from 'node:process';
import backgroundRemoval from './api/background-removal.js';
import projectShare from './api/project-share.js';

try{loadEnvFile();}catch(error){if(error.code!=='ENOENT')throw error;}
const app=express(),production=process.argv.includes('--production')||process.env.NODE_ENV==='production';
app.locals.projectShareDevelopment=!production;
app.use(express.json({limit:'6mb'}));
app.all('/api/background-removal',backgroundRemoval);
app.all('/api/project-share',projectShare);
// Local development only: preserve designs created with the retired world server.
if(!production)app.get('/api/legacy-projects',async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  try{
    const db=JSON.parse(await readFile(new URL('./data/world.json',import.meta.url),'utf8'));
    const profile=Object.values(db.profiles||{}).find(p=>p.username?.toLowerCase()===String(req.query.username||'').toLowerCase());
    res.json({profileId:profile?.id,homes:profile?Object.values(db.homes||{}).filter(h=>h.owner===profile.id).map(h=>h.state):[]});
  }catch{res.json({homes:[]});}
});
app.use('/api',(_,res)=>res.status(404).json({error:'This action is not available.'}));
if(production){
  const dist=fileURLToPath(new URL('./dist/',import.meta.url));
  app.use(express.static(dist));app.get('/{*path}',(_,res)=>res.sendFile(resolve(dist,'index.html')));
}else{
  const {createServer}=await import('vite');
  const vite=await createServer({server:{middlewareMode:true},appType:'spa'});app.use(vite.middlewares);
}
const server=app.listen(Number(process.env.PORT||3000),'0.0.0.0',error=>{
  if(error){console.error(error.message);process.exit(1);}
  console.log('Home, Made is ready at http://localhost:'+server.address().port);
});
