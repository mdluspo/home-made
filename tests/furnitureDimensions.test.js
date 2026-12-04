import test from 'node:test';
import assert from 'node:assert/strict';
import {furnitureFootprint} from '../src/model.js';
import {furnitureGeometry,projectFurniturePoint} from '../src/furnitureGeometry.js';

const cases=['fridge','stove','cabinet','nightstand','shelf','bookcase','tvStand','wardrobe','dresser','pantry','upperCabinet','bathroomCabinet','filingCabinet','washer','dryer','dishwasher','microwave','printer','kitchenIsland','desk','sideTable','entryTable','bench'];
const shallowTops={shelf:13,bookcase:13,cabinet:19,nightstand:15,tvStand:13,wardrobe:13,dresser:13,pantry:13,upperCabinet:13,bathroomCabinet:13,filingCabinet:8,fridge:14,washer:11,dryer:11,dishwasher:10,microwave:8,printer:14};
const range=(points,axis)=>Math.max(...points.map(p=>p[axis]))-Math.min(...points.map(p=>p[axis]));
const world=(point,rotation)=>{const r=rotation*Math.PI/180;return {x:point.x*Math.cos(r)-point.y*Math.sin(r),y:point.x*Math.sin(r)+point.y*Math.cos(r)};};

test('rectangular furniture retains its full physical depth instead of becoming a thin board',()=>{
  for(const type of cases){
    const [w,h]=furnitureFootprint(type),mesh=furnitureGeometry(type,w,h),points=mesh.flatMap(f=>f.points);
    assert.ok(range(points,'y')>=h-.01,`${type}: physical depth must be at least ${h}`);
    for(const rotation of [0,90,180,270])for(const flipped of [false,true]){
      const screen=points.map(p=>world(projectFurniturePoint(p,rotation,flipped,mesh.projection),rotation));
      const expected=rotation%180===0?w:h;
      assert.ok(range(screen,'x')>=expected-.01,`${type} at ${rotation}: visible width must reflect the actual ${expected}-unit dimension`);
    }
  }
});

test('restoring depth preserves the approved front-view silhouette and elevation',()=>{
  for(const [type,depth] of Object.entries(shallowTops)){
    const [w,h]=furnitureFootprint(type),mesh=furnitureGeometry(type,w,h);
    for(const face of mesh)for(const p of face.points){
      const actual=projectFurniturePoint(p,0,false,mesh.projection),expected=h/2+(p.y-h/2)*depth/h-p.z;
      assert.ok(Math.abs(actual.x-p.x)<1e-8,type);
      assert.ok(Math.abs(actual.y-expected)<1e-8,`${type}: improve the side view without stretching the front`);
    }
  }
});

test('all four legs of each round table penetrate the underside inside the elliptical top',()=>{
  for(const type of ['table','coffeeTable','diningTable']){
    const [w,h]=furnitureFootprint(type),mesh=furnitureGeometry(type,w,h);
    const slab=mesh.filter(f=>f.part==='tabletop').flatMap(f=>f.points),legs=mesh.filter(f=>f.part==='leg'&&f.normal?.z===1);
    assert.ok(slab.length,type);assert.equal(legs.length,4,type);
    const underside=Math.min(...slab.map(p=>p.z)),top=Math.max(...slab.map(p=>p.z));
    for(const leg of legs)for(const p of leg.points){
      assert.ok((p.x/(w/2))**2+(p.y/(h/2))**2<1,`${type}: support must be underneath the curved tabletop, not outside it`);
      assert.ok(p.z>underside&&p.z<top,`${type}: leg should overlap the underside, leaving no gap`);
    }
  }
});

test('Shelf is empty while Bookcase retains its books',()=>{
  const shelf=furnitureGeometry('shelf',...furnitureFootprint('shelf')),bookcase=furnitureGeometry('bookcase',...furnitureFootprint('bookcase'));
  assert.equal(shelf.filter(f=>f.part==='book').length,0);
  assert.ok(bookcase.some(f=>f.part==='book'));
});
