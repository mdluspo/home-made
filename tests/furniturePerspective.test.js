import test from 'node:test';
import assert from 'node:assert/strict';
import {CATALOG,furnitureFootprint,furnitureVisualBounds} from '../src/model.js';
import {furnitureGeometry,furnitureFaceVisible,projectFurniturePoint} from '../src/furnitureGeometry.js';
import {emptySelection,selectionBounds} from '../src/editor.js';
import {initialHome} from '../src/model.js';

const builtins=CATALOG.filter(c=>c.type!=='fence');
const angles=[45,90,135,180,225,270,315];
const world=(p,r)=>({x:p.x*Math.cos(r)-p.y*Math.sin(r),y:p.x*Math.sin(r)+p.y*Math.cos(r)});

test('every built-in furniture piece has finite solid geometry for angled views',()=>{
  for(const item of builtins){
    const mesh=furnitureGeometry(item.type,...furnitureFootprint(item.type));
    assert.ok(mesh?.length,`${item.type} needs an angled model`);
    for(const face of mesh){
      assert.ok(face.points.length>=2);
      assert.ok(face.points.every(p=>[p.x,p.y,p.z].every(Number.isFinite)),item.type);
    }
  }
});

test('furniture elevations stay screen-vertical at every rotation, including flipped pieces',()=>{
  for(const rotation of [0,...angles])for(const flipped of [false,true]){
    const r=rotation*Math.PI/180,ground={x:17,y:-13,z:0},raised={...ground,z:41};
    const a=world(projectFurniturePoint(ground,rotation,flipped),r),b=world(projectFurniturePoint(raised,rotation,flipped),r);
    assert.ok(Math.abs(a.x-b.x)<1e-8);
    assert.ok(Math.abs(a.y-b.y-41)<1e-8);
  }
});

test('turning furniture exposes side and rear faces instead of the front illustration',()=>{
  const mesh=furnitureGeometry('wardrobe',90,34),fronts=mesh.filter(f=>f.texture);
  assert.ok(fronts.length);
  assert.ok(fronts.every(f=>furnitureFaceVisible(f,45)));
  assert.ok(fronts.every(f=>!furnitureFaceVisible(f,180)));
  assert.ok(mesh.some(f=>f.normal?.y===-1&&furnitureFaceVisible(f,180)));
  assert.ok(mesh.some(f=>f.normal?.x===1&&furnitureFaceVisible(f,90)));
});

test('rotated and flipped selection bounds enclose the projected furniture, once at its saved scale',()=>{
  for(const meta of builtins)for(const rotation of angles)for(const flipped of [false,true]){
    const item={id:'piece',type:meta.type,x:230,y:170,rotation,flipped,scale:1.4};
    const b=furnitureVisualBounds(meta.type,item),mesh=furnitureGeometry(meta.type,...furnitureFootprint(meta.type));
    const home={...initialHome(),items:[item]},selection={...emptySelection(),items:['piece']};
    const selected=selectionBounds(home,selection,'decorate'),r=rotation*Math.PI/180;
    for(const face of mesh)for(const vertex of face.points){
      const local=projectFurniturePoint(vertex,rotation,flipped);
      assert.ok(local.x>=b.x&&local.x<=b.x+b.width&&local.y>=b.y&&local.y<=b.y+b.height,meta.type);
      const screen=world(local,r),x=item.x+screen.x*item.scale,y=item.y+screen.y*item.scale;
      assert.ok(x>=selected.x&&x<=selected.x+selected.width&&y>=selected.y&&y<=selected.y+selected.height,meta.type);
    }
  }
});
