import test from 'node:test';
import assert from 'node:assert/strict';
import {liveURL,requestJSON,worldURL} from '../src/worldConnection.js';
import {allowedOrigin} from '../serverOrigins.js';

test('HTTP and live traffic use the same configured world server',()=>{
  assert.equal(worldURL('/api/session','https://world.example.com/','https://site.vercel.app').href,'https://world.example.com/api/session');
  assert.equal(liveURL('a token','https://world.example.com','https://site.vercel.app'),'wss://world.example.com/live?token=a+token');
  assert.equal(liveURL('token','','http://localhost:3000'),'ws://localhost:3000/live?token=token');
  assert.throws(()=>worldURL('/api/session','file:///tmp/'),/Invalid/);
});

test('static deployment HTML is reported as an unavailable server',async()=>{
  await assert.rejects(requestJSON('https://site.vercel.app/api/session',{},async()=>new Response('<html>website</html>',{headers:{'content-type':'text/html'}})),/server is unavailable/);
});

test('API errors are preserved and stalled requests can be retried',async()=>{
  await assert.rejects(requestJSON('https://world.example.com',{},async()=>Response.json({error:'Choose another username.'},{status:400})),/Choose another username/);
  await assert.rejects(requestJSON('https://world.example.com',{timeout:5},async(_url,{signal})=>new Promise((_resolve,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}))),/took too long/);
  assert.deepEqual(await requestJSON('https://world.example.com',{},async()=>Response.json({ready:true})),{ready:true});
});

test('explicit cancellation reaches the underlying request',async()=>{
  const controller=new AbortController();
  const pending=requestJSON('https://world.example.com',{signal:controller.signal},async(_url,{signal})=>new Promise((_resolve,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true})));
  controller.abort();
  await assert.rejects(pending,{name:'AbortError'});
});

test('only the same host or exact configured website origins can connect',()=>{
  const configured='https://home-made.vercel.app, https://my-home.example.com';
  assert.equal(allowedOrigin('https://home-made.vercel.app','world.example.com',configured),true);
  assert.equal(allowedOrigin('https://my-home.example.com','world.example.com',configured),true);
  assert.equal(allowedOrigin('http://localhost:3000','localhost:3000',''),true);
  assert.equal(allowedOrigin(undefined,'localhost:3000',''),true);
  for(const origin of ['null','bad URL','https://home-made.vercel.app.evil.com','https://home-made.vercel.app/','http://home-made.vercel.app'])assert.equal(allowedOrigin(origin,'world.example.com',configured),false,origin);
});
