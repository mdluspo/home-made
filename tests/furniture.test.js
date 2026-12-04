import test from 'node:test';
import assert from 'node:assert/strict';
import {CATALOG,initialHome} from '../src/model.js';
import {transformFurniture} from '../src/editor.js';

const homeWith=(...items)=>({...initialHome(),items:items.map(i=>({type:'chair',x:300,y:300,scale:1,rotation:0,...i}))});
test('the single rotate action visits only four cardinal directions and wraps to the same piece',()=>{
  let home=homeWith({id:'chair'});
  const original=home.items[0];
  for(const angle of [90,180,270,0]){home=transformFurniture(home,['chair'],'rotate');assert.equal(home.items[0].rotation,angle);assert.deepEqual({...home.items[0],rotation:0},original);}
  home=transformFurniture(home,['chair'],'rotateBack');assert.equal(home.items[0].rotation,270);
  home=transformFurniture(home,['chair'],'rotate');assert.equal(home.items[0].rotation,0);
  assert.equal(transformFurniture(homeWith({id:'chair',rotation:15}),['chair'],'rotate').items[0].rotation,90);
});
test('furniture transforms preserve positions and leave locked pieces unchanged',()=>{
  const home=homeWith({id:'chair'},{id:'locked',locked:true}),flipped=transformFurniture(home,['chair','locked'],'flip');
  assert.equal(flipped.items[0].flipped,true);assert.deepEqual(flipped.items[1],home.items[1]);
  assert.equal(flipped.items[0].x,300);assert.equal(home.items[0].flipped,undefined);
  assert.equal(transformFurniture(flipped,['chair'],'flip').items[0].flipped,false);
  assert.equal(transformFurniture(home,['locked'],'rotate'),home);
});

test('a complete turn preserves every piece, its materials, mirror state, size and floor',()=>{
  for(const {type} of CATALOG){
    let home=homeWith({id:'piece',type,flipped:true,opacity:.8,level:2,scale:1.3,finish:{wood:'walnut',fabric:'blue'}});
    const original=home;
    for(let n=0;n<4;n++)home=transformFurniture(home,['piece'],'rotate');
    assert.deepEqual(home,original,type);
  }
  const legacy=transformFurniture(homeWith({id:'fence',type:'fence',rotation:45}),['fence'],'rotate');
  assert.equal(legacy.items[0].rotation,180,'even a legacy fence turns onto a cardinal direction');
});
test('layer controls move a selected group one place and preserve its internal order',()=>{
  const home=homeWith(...['a','b','c','d','e'].map(id=>({id}))),ids=h=>h.items.map(i=>i.id);
  assert.deepEqual(ids(transformFurniture(home,['b','c'],'forward')),['a','d','b','c','e']);
  assert.deepEqual(ids(transformFurniture(home,['b','c'],'backward')),['b','c','a','d','e']);
  assert.deepEqual(ids(transformFurniture(home,['e'],'forward')),ids(home));
  assert.deepEqual(ids(home),['a','b','c','d','e']);
});
