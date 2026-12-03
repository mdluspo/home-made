import test from 'node:test';
import assert from 'node:assert/strict';
import {initialHome,normalizePlan,rectangleFromPoints} from '../src/model.js';
import {createProjectLink,makeProject,readProjectFile,readProjectLink,usernameId,MAX_SHARE_LENGTH} from '../src/projectFiles.js';

const sample=()=>normalizePlan({...initialHome(),name:'Cedar House',boundary:rectangleFromPoints({x:100,y:100},{x:600,y:450}),walls:[{id:'wall',points:[{x:350,y:100},{x:350,y:450}]}],openings:[{id:'door',type:'door',x:350,y:275,angle:90,open:false}]});
test('usernames identify the same local library regardless of case',()=>{
  assert.equal(usernameId(' Martin '),'martin');assert.equal(usernameId('MARTIN'),'martin');
  for(const name of ['x','bad name','<script>','a'.repeat(25)])assert.throws(()=>usernameId(name));
});
test('new and imported projects have independent ids and explicit access',()=>{
  const one=makeProject('martin',sample()),two=makeProject('martin',sample(),'view');
  assert.notEqual(one.id,two.id);assert.equal(one.access,'edit');assert.equal(two.access,'view');assert.equal(one.owner,'martin');
  assert.deepEqual(readProjectFile({name:'Old export',home:one.home}),one.home);
  for(const bad of [null,{},'<script>',{...initialHome(),walls:[null]},{...initialHome(),name:'a'.repeat(81)}])assert.throws(()=>readProjectFile(bad),/valid Home, Made project/);
});
test('view and edit snapshot links round trip the complete floor plan and images',async()=>{
  const home={...sample(),custom:[{id:'photo',name:'My photo',src:'data:image/png;base64,aW1hZ2U=',original:'data:image/webp;base64,aW1hZ2U='}]};
  for(const access of ['view','edit']){
    const link=await createProjectLink(home,access,'https://home-made-ecru.vercel.app/?old=value');
    const url=new URL(link);assert.equal(url.search,'');assert.ok(url.hash.startsWith('#project='));
    const shared=await readProjectLink(url.hash);assert.equal(shared.access,access);assert.deepEqual(shared.home,readProjectFile(home));
    home.name='Changed after sharing';assert.notEqual(shared.home.name,home.name);home.name='Cedar House';
  }
});
test('invalid or corrupt links produce a recoverable message',async()=>{
  assert.equal(await readProjectLink(''),null);
  for(const hash of ['#project=!!','#project=YWJj','#project='+'a'.repeat(MAX_SHARE_LENGTH+1)])await assert.rejects(readProjectLink(hash),/project link/);
});
test('image-heavy projects reject oversized links rather than producing a broken share',async()=>{
  let seed=12345;let noise='';const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  for(let i=0;i<110000;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;noise+=alphabet[seed>>>26];}
  const home={...sample(),custom:[{id:'photo',name:'Large photo',src:'data:image/png;base64,'+noise}]};
  await assert.rejects(createProjectLink(home,'view','https://example.com'),/project file/);
});
