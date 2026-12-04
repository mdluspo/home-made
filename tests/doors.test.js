import test from 'node:test';
import assert from 'node:assert/strict';
import {initialHome,normalizePlan,pointInPolygon,rectangleFromPoints} from '../src/model.js';
import {toggleDoors,connectedDividerGroups,openDoorDividerEdges} from '../src/doors.js';
import {buildRoomWalls,openDoorWallGeometry} from '../src/roomWalls.js';
import {floorDescriptors,floorHome} from '../src/floors.js';

const contains=(geometry,p)=>geometry.some(poly=>pointInPolygon(p,poly[0].map(([x,y])=>({x,y})))&&!poly.slice(1).some(r=>pointInPolygon(p,r.map(([x,y])=>({x,y})))));
const fixture=()=>normalizePlan({...initialHome(),boundary:rectangleFromPoints({x:100,y:100},{x:900,y:600}),walls:[
  {id:'spine',points:[{x:400,y:100},{x:400,y:600}]},
  {id:'room-front',points:[{x:100,y:350},{x:400,y:350}]},
  {id:'other-room',points:[{x:600,y:450},{x:900,y:450}]},
],openings:[{id:'door',type:'door',x:400,y:220,angle:90,open:false}]});

test('door toggles preserve geometry, ignore windows and synchronize paired leaves',()=>{
  const home=fixture(),opened=toggleDoors(home,'door');
  assert.equal(opened.openings[0].open,true);assert.equal(toggleDoors(opened,'door').openings[0].open,false);
  assert.equal(opened.walls,home.walls);assert.equal(opened.boundary,home.boundary);
  assert.equal(toggleDoors(home,'missing'),home);
  const mixed={...home,openings:[{id:'a',type:'door',open:true},{id:'b',type:'door',open:false},{id:'w',type:'window',open:false}]};
  const pair=toggleDoors(mixed,['a','b','w']);assert.deepEqual(pair.openings.map(o=>o.open),[true,true,false]);
  assert.deepEqual(toggleDoors(pair,['a','b']).openings.map(o=>o.open),[false,false,false]);
});

test('an open door fades its connected divider group, not other walls in the same space',()=>{
  const home=toggleDoors(fixture(),'door'),mesh=buildRoomWalls(home),edges=openDoorDividerEdges(mesh);
  assert.ok(edges.some(e=>e.wallId==='room-front'));
  assert.ok(edges.some(e=>e.wallId==='spine'&&Math.max(e.planA.y,e.planB.y)<=350));
  assert.ok(edges.some(e=>e.wallId==='spine'&&Math.min(e.planA.y,e.planB.y)>=350),'physically connected segments remain one divider group');
  assert.equal(edges.some(e=>e.wallId==='other-room'||e.exterior),false,'unrelated rooms and exterior walls stay solid');
});

test('closing the door restores all walls without changing saved wall geometry',()=>{
  const home=fixture(),before=JSON.stringify(home.walls),opened=toggleDoors(home,'door');
  assert.ok(openDoorWallGeometry(opened,buildRoomWalls(opened)).length);
  const closed=toggleDoors(opened,'door');assert.deepEqual(openDoorWallGeometry(closed,buildRoomWalls(closed)),[]);
  assert.equal(JSON.stringify(closed.walls),before);
});

test('fading includes divider faces and caps but protects outer walls and their shared junctions',()=>{
  const home=toggleDoors(fixture(),'door'),region=openDoorWallGeometry(home,buildRoomWalls(home));
  assert.ok(contains(region,{x:250,y:320}),'front divider face fades');
  assert.ok(contains(region,{x:250,y:280}),'front divider cap fades');
  assert.ok(contains(region,{x:400,y:180}),'side divider cap fades');
  for(const p of [{x:100,y:300},{x:100,y:280},{x:250,y:100},{x:250,y:30},{x:900,y:350},{x:500,y:600},{x:600,y:420}])assert.equal(contains(region,p),false,'outer walls, connected outer returns and other rooms stay opaque');
});

test('door swing direction cannot make a disconnected divider fade',()=>{
  const home=fixture();home.openings[0]={...home.openings[0],angle:270,open:true};
  const edges=openDoorDividerEdges(buildRoomWalls(home));
  assert.ok(edges.some(e=>e.wallId==='room-front'));
  assert.equal(edges.some(e=>e.wallId==='other-room'||e.exterior),false);
});

test('an exterior door never propagates fading along the floor perimeter',()=>{
  const home=fixture();home.openings=[{id:'entrance',type:'door',x:250,y:100,angle:180,open:true}];
  assert.deepEqual(openDoorDividerEdges(buildRoomWalls(home)),[]);
});

test('a connected divider group remains faded until its last open door closes',()=>{
  let home=fixture();home.openings.push({id:'second-door',type:'door',x:400,y:500,angle:90,open:true});
  home=toggleDoors(home,'door');home=toggleDoors(home,'door');
  assert.ok(openDoorDividerEdges(buildRoomWalls(home)).length);
  home=toggleDoors(home,'second-door');assert.deepEqual(openDoorDividerEdges(buildRoomWalls(home)),[]);
});

test('open doors on another floor cannot fade the active floor',()=>{
  const home=fixture();home.sections=[{id:'lower',level:1,points:home.boundary},{id:'upper',level:2,points:rectangleFromPoints({x:1100,y:100},{x:1900,y:600})}];
  home.openings=[{id:'upper-door',type:'door',x:1300,y:100,angle:0,open:true,level:2}];
  const normalized=normalizePlan(home),floor=floorHome(normalized,floorDescriptors(normalized).find(f=>f.level===1));
  assert.deepEqual(openDoorDividerEdges(buildRoomWalls(floor)),[]);
});

test('independent dividers touching the same exterior wall remain separate, stable fade groups',()=>{
  const home=fixture(),closed=connectedDividerGroups(buildRoomWalls(home));
  assert.equal(closed.length,2);assert.ok(closed.every(g=>!g.open));
  const open=connectedDividerGroups(buildRoomWalls(toggleDoors(home,'door')));
  assert.deepEqual(open.map(g=>g.key),closed.map(g=>g.key),'stable groups remain mounted for fade-out as well as fade-in');
  assert.equal(open.filter(g=>g.open).length,1);
  assert.equal(open.find(g=>g.edges.some(e=>e.wallId==='other-room')).open,false);
});
