import test from 'node:test';
import assert from 'node:assert/strict';
import {orderedObjects,reorderObjects} from '../src/layers.js';

const sample=()=>({items:[{id:'sofa'},{id:'sticker'},{id:'plant'}],stairs:[{id:'stairs'}]});
const order=home=>orderedObjects(home).map(e=>e.object.id);
test('stairs, furniture and stickers share a persistent decoration order',()=>{
  const home=sample(),moved=reorderObjects(home,['stairs'],'forward');
  assert.deepEqual(order(moved),['sofa','stairs','sticker','plant']);
  assert.deepEqual(order(reorderObjects(moved,['sticker'],'backward')),['sofa','sticker','stairs','plant']);
  assert.deepEqual(order(home),['stairs','sofa','sticker','plant']);
});
test('lowering an object stops at the lowest decoration, never the architecture',()=>{
  let home=sample();
  for(let i=0;i<8;i++)home=reorderObjects(home,['plant'],'backward');
  assert.deepEqual(order(home),['plant','stairs','sofa','sticker']);
  assert.deepEqual(home.stairs,[{id:'stairs'}]);
});
test('layer controls skip hidden floors and move mixed selections together',()=>{
  const home={...sample(),objectOrder:['stairs','plant','sofa','sticker']};
  const moved=reorderObjects(home,['stairs','sofa'],'forward',['stairs','sofa','sticker']);
  assert.deepEqual(order(moved),['sticker','plant','stairs','sofa']);
});
test('locked objects cannot be reordered but other objects can pass them',()=>{
  const home={items:[{id:'a',locked:true},{id:'b'}],stairs:[]};
  assert.strictEqual(reorderObjects(home,['a'],'forward'),home);
  assert.deepEqual(order(reorderObjects(home,['b'],'backward')),['b','a']);
});

test('Build ignores saved decoration-layer ordering',()=>{
  const home=sample(),moved=reorderObjects(home,['stairs'],'forward');
  const planOrder=h=>orderedObjects(h,{useLayers:false}).map(e=>e.object.id);
  assert.deepEqual(planOrder(home),planOrder(moved));
});

test('Bring forward and Send backward can cross interior walls without adding walls to saved object order',()=>{
  const home={...sample(),walls:[{id:'divider'}]},scope=order(home);
  const forward=reorderObjects(home,['plant'],'forward',scope,{includeWalls:true});
  assert.equal(forward.items.find(i=>i.id==='plant').aboveInteriorWalls,true);
  assert.deepEqual(orderedObjects(forward,{includeWalls:true}).map(e=>e.object.id),['stairs','sofa','sticker','@interior-walls','plant']);
  assert.ok(!forward.objectOrder.includes('@interior-walls'),'virtual architecture never becomes a saved object');
  const backward=reorderObjects(forward,['plant'],'backward',scope,{includeWalls:true});
  assert.equal(backward.items.find(i=>i.id==='plant').aboveInteriorWalls,false);
  assert.deepEqual(orderedObjects(backward,{includeWalls:true}).map(e=>e.object.id),['stairs','sofa','sticker','plant','@interior-walls']);
  assert.equal(orderedObjects(forward).length,4,'selection and blueprint consumers still receive only real decorations');
});

test('crossing interior walls respects locks, floor scope, stairs and mixed selections',()=>{
  const home={items:[{id:'other-floor',aboveInteriorWalls:true},{id:'a'},{id:'b',locked:true}],stairs:[{id:'s'}],walls:[{id:'wall'}]},scope=['a','b','s'];
  const moved=reorderObjects(home,['a','s'],'forward',scope,{includeWalls:true});
  assert.equal(moved.items.find(i=>i.id==='other-floor').aboveInteriorWalls,true);
  assert.equal(moved.items.find(i=>i.id==='b').aboveInteriorWalls,undefined);
  let lifted=moved;
  for(let n=0;n<4;n++)lifted=reorderObjects(lifted,['a','s'],'forward',scope,{includeWalls:true});
  assert.equal(lifted.items.find(i=>i.id==='a').aboveInteriorWalls,true);
  assert.equal(lifted.stairs[0].aboveInteriorWalls,true);
  assert.strictEqual(reorderObjects(home,['b'],'forward',scope,{includeWalls:true}),home);
  assert.deepEqual(orderedObjects(lifted,{useLayers:false}).map(e=>e.object.id),['a','b','other-floor','s'],'Build ignores the wall-layer setting');
});
