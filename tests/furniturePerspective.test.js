import test from 'node:test';
import assert from 'node:assert/strict';
import {CATALOG,furnitureFootprint,furnitureVisualBounds} from '../src/model.js';
import {furnitureAngle,furnitureGeometry,furnitureSurfaces,furnitureFaceVisible,projectFurniturePoint} from '../src/furnitureGeometry.js';
import {emptySelection,selectionBounds} from '../src/editor.js';
import {initialHome} from '../src/model.js';
import {projectStairPoint} from '../src/stairs.js';

const builtins=CATALOG.filter(c=>c.type!=='fence');
const angles=[0,90,180,270];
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
  for(const rotation of angles)for(const flipped of [false,true]){
    const r=rotation*Math.PI/180,ground={x:17,y:-13,z:0},raised={...ground,z:41};
    const a=world(projectFurniturePoint(ground,rotation,flipped),r),b=world(projectFurniturePoint(raised,rotation,flipped),r);
    assert.ok(Math.abs(a.x-b.x)<1e-8);
    assert.ok(Math.abs(a.y-b.y-41)<1e-8);
  }
});

test('furniture changes its viewing angle using the same upright projection as stairs, not a flat sprite spin',()=>{
  for(const {type} of builtins){
    const mesh=furnitureGeometry(type,...furnitureFootprint(type));
    for(const rotation of angles)for(const flipped of [false,true]){
      for(const face of furnitureSurfaces(mesh,rotation,flipped)){
        const original=mesh[face.index];
        assert.strictEqual(face.points,original.points,`${type}: never substitute a different shape for another angle`);
        assert.strictEqual(face.texture,original.texture,`${type}: keep the original illustration bound to its surface`);
        assert.equal(face.fill,original.fill,`${type}: preserve the material colour`);
        for(const point of face.points){
          const ground=projectFurniturePoint({...point,z:0},rotation,flipped,mesh.projection);
          const actual=projectFurniturePoint(point,rotation,flipped,mesh.projection),expected=projectStairPoint(ground,point.z,rotation);
          assert.ok(Math.abs(actual.x-expected.x)<1e-8&&Math.abs(actual.y-expected.y)<1e-8,type);
        }
      }
    }
  }
});

test('turning furniture exposes side and rear faces instead of the front illustration',()=>{
  const mesh=furnitureGeometry('wardrobe',90,34),fronts=mesh.filter(f=>f.texture&&f.normal?.y===1);
  assert.ok(fronts.length);
  assert.ok(fronts.every(f=>furnitureFaceVisible(f,45)));
  assert.ok(fronts.every(f=>!furnitureFaceVisible(f,180)));
  assert.ok(mesh.some(f=>f.normal?.y===-1&&furnitureFaceVisible(f,180)));
  assert.ok(mesh.some(f=>f.normal?.x===1&&furnitureFaceVisible(f,90)));
});

test('old diagonal values use the same cardinal angle for drawing, selection and the rotate control',()=>{
  for(const rotation of [-405,-45,0,15,45,91,135,225,315,361])assert.ok(angles.includes(furnitureAngle({rotation})));
  assert.equal(furnitureAngle({rotation:45}),90);
  assert.equal(furnitureAngle({rotation:315}),0);
  assert.equal(furnitureAngle({type:'fence',rotation:45}),45,'free-form fence paths keep their registration');
});

test('the original wooden chair keeps its honey frame and two cream cushions instead of becoming a green sofa',()=>{
  const mesh=furnitureGeometry('chair',45,46),colors=new Set(mesh.map(f=>f.fill));
  assert.ok(colors.has('#caa679'));
  assert.ok(colors.has('#e3c795'));
  assert.ok(colors.has('#e4c694'));
  assert.ok(!colors.has('#a0b18b'));
  assert.equal(mesh.filter(f=>f.texture).length,2,'the same back and seat artwork stays attached to the chair');
  for(const rotation of angles)assert.strictEqual(furnitureGeometry('chair',45,46),mesh,'direction never chooses a replacement design');
});

test('rotated and flipped selection bounds enclose the projected furniture, once at its saved scale',()=>{
  for(const meta of builtins)for(const rotation of angles)for(const flipped of [false,true]){
    const item={id:'piece',type:meta.type,x:230,y:170,rotation,flipped,scale:1.4};
    const b=furnitureVisualBounds(meta.type,item),mesh=furnitureGeometry(meta.type,...furnitureFootprint(meta.type));
    const home={...initialHome(),items:[item]},selection={...emptySelection(),items:['piece']};
    const selected=selectionBounds(home,selection,'decorate'),r=rotation*Math.PI/180;
    for(const face of mesh)for(const vertex of face.points){
      const local=projectFurniturePoint(vertex,rotation,flipped,mesh.projection);
      assert.ok(local.x>=b.x&&local.x<=b.x+b.width&&local.y>=b.y&&local.y<=b.y+b.height,meta.type);
      const screen=world(local,r),x=item.x+screen.x*item.scale,y=item.y+screen.y*item.scale;
      assert.ok(x>=selected.x&&x<=selected.x+selected.width&&y>=selected.y&&y<=selected.y+selected.height,meta.type);
    }
  }
});

test('a cushion resting on a large seat draws after the seat even when its centre is farther back',()=>{
  const top=(x,y,z,width,depth)=>({normal:{x:0,y:0,z:1},points:[{x,y,z},{x:x+width,y,z},{x:x+width,y:y+depth,z},{x,y:y+depth,z}]});
  const seat=top(-40,-30,10,80,60),cushion=top(-15,-25,14,15,15),mesh=[seat,cushion];
  for(const rotation of angles)for(const flipped of [false,true]){
    const faces=furnitureSurfaces(mesh,rotation,flipped);
    assert.deepEqual(faces.map(f=>f.index),[0,1]);
    assert.strictEqual(furnitureSurfaces(mesh,rotation,flipped),faces,'stable cardinal projections are cached');
  }
});

test('every cardinal projection orders each visible surface once without changing the design',()=>{
  for(const {type} of builtins){
    const mesh=furnitureGeometry(type,...furnitureFootprint(type)),before=JSON.stringify(mesh);
    for(const rotation of angles)for(const flipped of [false,true]){
      const faces=furnitureSurfaces(mesh,rotation,flipped);
      assert.equal(faces.length,new Set(faces.map(f=>f.index)).size,type);
      assert.equal(faces.length,mesh.filter(f=>furnitureFaceVisible(f,rotation,flipped,mesh.projection)).length,type);
    }
    assert.equal(JSON.stringify(mesh),before,type);
  }
});

test('the bed keeps both pillows and its blanket above the mattress in every view',()=>{
  const mesh=furnitureGeometry('bed',82,108);
  for(const rotation of angles)for(const flipped of [false,true]){
    const faces=furnitureSurfaces(mesh,rotation,flipped),mattress=faces.findIndex(f=>f.normal?.z===1&&f.points[0].z===19);
    const bedding=faces.filter(f=>f.normal?.z===1&&[21,22].includes(f.points[0].z));
    assert.equal(bedding.length,3);
    for(const face of bedding)assert.ok(faces.indexOf(face)>mattress,`${rotation}: blanket and pillows must not disappear under the mattress`);
  }
});
