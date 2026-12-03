import React,{useId} from 'react';
import {furnitureAngle,furnitureDepth,furnitureFaceVisible,projectFurniturePoint} from './furnitureGeometry.js';
import {WOOD_FINISHES,FABRIC_FINISHES,materialColor} from './design.js';

const path=points=>'M'+points.map(p=>`${Number(p.x.toFixed(5))},${Number(p.y.toFixed(5))}`).join(' L');

export function FurniturePerspective({type,item={},mesh,art,w,h}){
  const id=useId().replace(/:/g,''),rotation=furnitureAngle(item),flipped=!!item.flipped;
  const project=p=>projectFurniturePoint(p,rotation,flipped);
  const surfaces=mesh.map((face,index)=>({...face,index,depth:face.points.reduce((sum,p)=>sum+furnitureDepth(p,rotation,flipped),0)/face.points.length+(face.bias||0)})).filter(face=>furnitureFaceVisible(face,rotation,flipped)).sort((a,b)=>a.depth-b.depth||a.index-b.index);
  const wood=WOOD_FINISHES.find(f=>f.id===item.finish?.wood)?.color,fabric=FABRIC_FINISHES.find(f=>f.id===item.finish?.fabric)?.color;
  const fill=face=>{const target=face.material==='wood'?wood:face.material==='fabric'?fabric:null;return target&&/^#[a-f\d]{6}$/i.test(face.fill)?materialColor(face.fill,target):face.fill;};
  return <g className={`topdown-furniture sprite-${type} furniture-volume`} data-perspective="three-quarter" data-view-angle={rotation} transform={flipped?'scale(-1 1)':undefined} stroke="#69755c" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
    <path className="sprite-ground-shadow" d={path([{x:-w*.48,y:-h*.45,z:0},{x:w*.48,y:-h*.45,z:0},{x:w*.48,y:h*.45,z:0},{x:-w*.48,y:h*.45,z:0}].map(project))+' Z'} fill="#596344" opacity=".12" stroke="none"/>
    {surfaces.map(face=>{
      const points=face.points.map(project),d=path(points)+(face.open?'':' Z'),clip=`furniture-${id}-${face.index}`;
      let texture=null;
      if(face.texture){
        const s=face.texture,tl=points[3],tr=points[2],bl=points[0];
        const a=(tr.x-tl.x)/s.width,b=(tr.y-tl.y)/s.width,c=(bl.x-tl.x)/s.height,d=(bl.y-tl.y)/s.height;
        texture=<><defs><clipPath id={clip}><path d={path(points)+' Z'}/></clipPath></defs><g clipPath={`url(#${clip})`}><g transform={`matrix(${a} ${b} ${c} ${d} ${tl.x-a*s.x-c*s.y} ${tl.y-b*s.x-d*s.y})`} strokeWidth="1.6">{art}</g></g></>;
      }
      return <g key={face.index} opacity={face.opacity??1} data-surface={face.open?'detail':face.texture?'illustrated-front':face.normal?.z?'top':'side'}>
        <path className={!face.open&&face.normal?.z===0?'sprite-front-face':undefined} d={d} fill={fill(face)} stroke={face.stroke||'#69755c'} strokeWidth={face.width??1.1}/>
        {texture}
      </g>;
    })}
  </g>;
}
