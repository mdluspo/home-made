import test from 'node:test';
import assert from 'node:assert/strict';
import {initialHome,normalizePlan,rectangleFromPoints,addFloorSection,validateHome,canMove,canTravel} from '../src/model.js';
import {exteriorSegments,enclosedSpans} from '../src/architecture.js';
import {makeFence,fenceWorldPoints,fenceFitsFloor,fenceBounds} from '../src/fences.js';
import {roomWallEdges,buildRoomWalls,wallGeometryPath} from '../src/roomWalls.js';
import {emptySelection,selectInBox,moveSelection,deleteSelection,transformFurniture} from '../src/editor.js';
import {createProjectLink,readProjectLink} from '../src/projectFiles.js';

const rect=(x,y,w,h)=>rectangleFromPoints({x,y},{x:x+w,y:y+h});
const indoor=()=>normalizePlan({...initialHome(),sections:[{id:'room',points:rect(100,100,400,300)}],walls:[],items:[],openings:[]});
const balcony=()=>normalizePlan(addFloorSection(indoor(),rect(500,100,150,300),'rectangle',null,{open:true}));

test('an attached balcony preserves the floor and house wall, without outside balcony walls',()=>{
  const home=balcony(),edges=exteriorSegments(home);
  assert.equal(home.sections.length,2);assert.equal(home.floorLevels.length,1);
  assert.ok(home.sections[1].open);assert.ok(home.outlines[0].some(p=>p.x===650));
  assert.ok(edges.every(e=>e.a.x<=500&&e.b.x<=500));
  assert.ok(home.walls.some(w=>w.points.every(p=>p.x===500)),'the house keeps its wall against the balcony');
  assert.ok(roomWallEdges(home).filter(e=>e.exterior).every(e=>e.planA.x<=500&&e.planB.x<=500));
  assert.doesNotMatch(wallGeometryPath(buildRoomWalls(home).silhouette),/NaN|Infinity/);
});

test('a union edge splits exactly where open floor begins; enclosed overlaps retain their walls',()=>{
  const sections=[{points:rect(0,0,200,100)},{points:rect(200,0,100,100),open:true}];
  assert.deepEqual(enclosedSpans({x:0,y:0},{x:300,y:0},sections),[[0,2/3]]);
  assert.deepEqual(enclosedSpans({x:0,y:0},{x:100,y:0},[{points:rect(0,0,100,100),open:true},{points:rect(0,0,100,100)}]),[[0,1]]);
});

test('adjoining open areas have no generated seam walls and still support Explore',()=>{
  let home=normalizePlan({...initialHome(),sections:[{id:'one',points:rect(100,100,200,300),open:true},{id:'two',points:rect(300,100,200,300),open:true}],items:[],walls:[],openings:[]});
  assert.equal(home.walls.length,0);assert.equal(exteriorSegments(home).length,0);
  assert.equal(roomWallEdges(home).length,0);assert.equal(buildRoomWalls(home).surfaces.length,0);
  assert.equal(canTravel({x:250,y:250},{x:350,y:250},home),true);
  assert.equal(canMove({x:505,y:250},home),false,'the player cannot fall off an open floor');
});

test('converting a floor to open removes unsupported openings',()=>{
  const base=indoor();
  const home=normalizePlan({...base,sections:base.sections.map(s=>({...s,open:true})),openings:[{id:'door',type:'door',x:250,y:100,angle:0}]});
  assert.equal(home.openings.length,0);assert.equal(exteriorSegments(home).length,0);
});

test('stepped front returns are cut away without changing any floor-plan coordinates',()=>{
  const points=[{x:100,y:100},{x:700,y:100},{x:700,y:350},{x:550,y:350},{x:550,y:500},{x:250,y:500},{x:250,y:350},{x:100,y:350}];
  const home=normalizePlan({...initialHome(),sections:[{id:'stepped',points}],walls:[],items:[]}),before=JSON.stringify(home);
  const edges=roomWallEdges(home);
  for(const x of [250,550])assert.ok(edges.some(e=>e.a.x===x&&e.b.x===x&&e.height===0));
  assert.ok(edges.some(e=>e.a.y===100&&e.b.y===100&&e.height===70));
  assert.ok(edges.some(e=>e.a.x===100&&e.b.x===100&&e.height===70));
  assert.equal(JSON.stringify(home),before);
});

test('a fence keeps all clicked corners, removes double-click duplicates and transforms as one piece',()=>{
  const fence=makeFence([{x:150,y:150},{x:350,y:150},{x:350,y:300},{x:350,y:300}]);
  assert.equal(fence.points.length,3);assert.deepEqual(fenceWorldPoints(fence),[{x:150,y:150},{x:350,y:150},{x:350,y:300}]);
  assert.equal(makeFence([{x:0,y:0},{x:0,y:0}]),null);
  const home={...indoor(),items:[fence]},selection={...emptySelection(),items:[fence.id]};
  assert.deepEqual(selectInBox(home,{x:240,y:140,width:20,height:20},'decorate').items,[fence.id]);
  const moved=moveSelection(home,selection,{x:20,y:30});
  assert.deepEqual(fenceWorldPoints(moved.items[0]),[{x:170,y:180},{x:370,y:180},{x:370,y:330}]);
  const rotated=transformFurniture(home,[fence.id],'rotate');
  assert.equal(rotated.items[0].rotation,45);assert.deepEqual(rotated.items[0].points,fence.points);
  assert.equal(deleteSelection(home,selection).items.length,0);
  const flipped={...fence,rotation:90,flipped:true,scale:2},p=fenceWorldPoints(flipped)[1];
  assert.ok(Math.abs(p.x-150)<1e-6&&Math.abs(p.y+250)<1e-6);
  assert.ok(fenceBounds(flipped).height>100);
});

test('fence placement rejects segments crossing concave gaps or holes',()=>{
  const home={boundary:[{x:0,y:0},{x:300,y:0},{x:300,y:100},{x:100,y:100},{x:100,y:300},{x:0,y:300}]};
  assert.equal(fenceFitsFloor([{x:20,y:280},{x:280,y:20}],home),false);
  assert.equal(fenceFitsFloor([{x:0,y:0},{x:300,y:0}],home),true);
  assert.equal(fenceFitsFloor([{x:20,y:50},{x:280,y:50}],{boundary:rect(0,0,300,300),holes:[rect(100,25,50,50)]}),false);
});

test('Explore collides with every transformed fence segment while gaps stay walkable',()=>{
  const home={...indoor(),items:[makeFence([{x:200,y:200},{x:350,y:200},{x:350,y:320}])]};
  assert.equal(canTravel({x:270,y:170},{x:270,y:240},home),false);
  assert.equal(canTravel({x:310,y:270},{x:390,y:270},home),false);
  assert.equal(canTravel({x:170,y:170},{x:170,y:240},home),true);
  assert.equal(canMove({x:300,y:280},home),true);
});

test('open floors and colored fences survive share links with validation',async()=>{
  const home={...balcony(),items:[{...makeFence([{x:520,y:150},{x:620,y:150},{x:620,y:350}]),fenceColor:'#aabbcc'}]};
  assert.equal(validateHome(home),true);
  const shared=await readProjectLink(new URL(await createProjectLink(home,'edit','https://example.com')).hash);
  assert.deepEqual(shared.home.sections,home.sections);assert.deepEqual(shared.home.items,home.items);
  for(const change of [{points:[{x:0,y:0}]},{points:[{x:0,y:0},{x:Infinity,y:20}]},{fenceColor:'url(bad)'}])assert.equal(validateHome({...home,items:[{...home.items[0],...change}]}),false);
});
