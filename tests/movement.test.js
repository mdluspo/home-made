import test from 'node:test';
import assert from 'node:assert/strict';
import {canMove,canTravel,initialHome,normalizePlan,rectangleFromPoints} from '../src/model.js';

const makeHome=()=>normalizePlan({...initialHome(),boundary:rectangleFromPoints({x:100,y:100},{x:900,y:600}),walls:[{id:'divider',points:[{x:500,y:100},{x:500,y:600}],thickness:30}]});
test('movement checks the entire path through walls and furniture',()=>{
  const home=makeHome();
  assert.equal(canMove({x:700,y:300},home),true);
  assert.equal(canTravel({x:300,y:300},{x:700,y:300},home),false);
  assert.equal(canTravel({x:300,y:300},{x:400,y:400},home),true);
  assert.equal(canMove({x:478,y:300},home),false);
  const furnished={...home,items:[{id:'bed',type:'bed',x:300,y:300,scale:1,rotation:0}]};
  assert.equal(canTravel({x:200,y:300},{x:400,y:300},furnished),false);
});
test('closed doors and windows block movement; an aligned open doorway permits it',()=>{
  const home=makeHome(),from={x:400,y:350},to={x:600,y:350};
  const opening={id:'door',type:'door',x:500,y:350,angle:90};
  assert.equal(canTravel(from,to,{...home,openings:[{...opening,open:false}]}),false);
  assert.equal(canTravel(from,to,{...home,openings:[{...opening,open:true}]}),true);
  assert.equal(canTravel(from,to,{...home,openings:[{...opening,type:'window',open:true}]}),false);
  assert.equal(canTravel(from,to,{...home,openings:[{...opening,angle:0,open:true}]}),false);
});
test('a nearby open door cannot erase a different wall or a doorway jamb',()=>{
  const home=makeHome();home.openings=[{id:'door',type:'door',x:500,y:350,angle:90,open:true}];
  assert.equal(canMove({x:500,y:366},home),false);
  assert.equal(canTravel({x:400,y:375},{x:600,y:375},home),false);
});
test('paired open leaves form one wide doorway, including across a divider segment join',()=>{
  const home=makeHome();
  home.walls=[{id:'split',points:[{x:500,y:100},{x:500,y:350},{x:500,y:600}]}];
  home.openings=[329,371].map((y,i)=>({id:'door-'+i,type:'door',x:500,y,angle:90,open:true}));
  assert.equal(canTravel({x:400,y:350},{x:600,y:350},home),true);
  home.openings[1].open=false;
  assert.equal(canTravel({x:400,y:350},{x:600,y:350},home),false);
});
test('outer walls, hole edges, and disconnected rooms cannot be crossed',()=>{
  const home=makeHome();
  assert.equal(canMove({x:110,y:300},home),false);
  const holes={...home,holes:[rectangleFromPoints({x:250,y:200},{x:350,y:400})]};
  assert.equal(canTravel({x:200,y:300},{x:400,y:300},holes),false);
  assert.equal(canMove({x:240,y:300},holes),false);
  assert.equal(canTravel({x:200,y:300},{x:Infinity,y:300},home),false);
});
