import React,{useId} from 'react';
import {furnitureAngle,furnitureSurfaces,projectFurniturePoint} from './furnitureGeometry.js';
import {WOOD_FINISHES,FABRIC_FINISHES,materialColor} from './design.js';

const path=points=>'M'+points.map(p=>`${Number(p.x.toFixed(5))},${Number(p.y.toFixed(5))}`).join(' L');
// Soft edges match the hand-drawn collection without changing the solid or
// disconnecting its supports. Texture clips use this very same outline.
const outline=face=>{
  const points=face.points;
  if(face.open||face.width===0||points.length!==4)return path(points)+(face.open?'':' Z');
  const corner=(a,b)=>{const length=Math.hypot(b.x-a.x,b.y-a.y),t=length?Math.min(1.5,length*.18)/length:0;return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};};
  return points.map((p,i)=>{const prev=points[(i+3)%4],next=points[(i+1)%4],a=corner(p,prev),b=corner(p,next);return `${i?'L':'M'}${a.x},${a.y} Q${p.x},${p.y} ${b.x},${b.y}`;}).join(' ')+' Z';
};

export function FurniturePerspective({type,item={},mesh,art}){
  const id=useId().replace(/:/g,''),rotation=furnitureAngle(item),flipped=!!item.flipped;
  const project=p=>projectFurniturePoint(p,rotation,flipped,mesh.projection);
  const surfaces=furnitureSurfaces(mesh,rotation,flipped);
  const wood=WOOD_FINISHES.find(f=>f.id===item.finish?.wood)?.color,fabric=FABRIC_FINISHES.find(f=>f.id===item.finish?.fabric)?.color;
  const fill=face=>{const target=face.material==='wood'?wood:face.material==='fabric'?fabric:null;return target&&/^#[a-f\d]{6}$/i.test(face.fill)?materialColor(face.fill,target):face.fill;};
  const ground=mesh.flatMap(f=>f.points).filter(p=>p.z<=4),floor=ground.length?ground:mesh.flatMap(f=>f.points);
  const minX=Math.min(...floor.map(p=>p.x)),maxX=Math.max(...floor.map(p=>p.x)),maxY=Math.max(...floor.map(p=>p.y));
  const shadow=Array.from({length:32},(_,i)=>{const a=i*Math.PI/16;return project({x:(minX+maxX)/2+Math.cos(a)*(maxX-minX)*.46,y:maxY+2+Math.sin(a)*3,z:0});});
  return <g className={`topdown-furniture sprite-${type} furniture-volume`} data-perspective="three-quarter" data-view-angle={rotation} transform={flipped?'scale(-1 1)':undefined} stroke="#69755c" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
    {type!=='rug'&&<path className="sprite-ground-shadow" d={path(shadow)+' Z'} fill="#596344" opacity=".12" stroke="none"/>}
    {surfaces.map(face=>{
      const points=face.points.map(project),d=outline({...face,points}),clip=`furniture-${id}-${face.index}`;
      let texture=null;
      if(face.texture){
        const s=face.texture,tl=points[s.plane==='top'?0:3],tr=points[s.plane==='top'?1:2],bl=points[s.plane==='top'?3:0];
        const a=(tr.x-tl.x)/s.width,b=(tr.y-tl.y)/s.width,c=(bl.x-tl.x)/s.height,d=(bl.y-tl.y)/s.height;
        texture=<><defs><clipPath id={clip}><path d={outline({...face,points})}/></clipPath></defs><g clipPath={`url(#${clip})`}><g transform={`matrix(${a} ${b} ${c} ${d} ${tl.x-a*s.x-c*s.y} ${tl.y-b*s.x-d*s.y})`} strokeWidth="1.6">{art}</g></g></>;
      }
      return <g key={face.index} opacity={face.opacity??1} data-furniture-part={face.part} data-surface={face.open?'detail':face.texture?'illustrated-front':face.normal?.z?'top':'side'}>
        <path className={!face.open&&face.normal?.z===0?'sprite-front-face':undefined} d={d} fill={fill(face)} stroke={face.stroke||'#69755c'} strokeWidth={face.width??1.1}/>
        {texture}
      </g>;
    })}
  </g>;
}
