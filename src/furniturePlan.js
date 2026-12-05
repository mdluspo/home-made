import clipping from 'polygon-clipping';
import {furnitureFootprint} from './model.js';
import {furnitureGeometry} from './furnitureGeometry.js';

const cache=new Map();
const area=points=>Math.abs(points.reduce((sum,p,i)=>{const q=points[(i+1)%points.length];return sum+p.x*q.y-q.x*p.y;},0))/2;
const path=points=>'M'+points.map(p=>`${p.x},${p.y}`).join(' L')+' Z';

// The same physical solids as Decorate, viewed straight down: no wall-height
// lift or camera foreshortening, and no second hand-maintained furniture model.
export function furniturePlan(type){
  if(cache.has(type))return cache.get(type);
  const [width,height]=furnitureFootprint(type),mesh=furnitureGeometry(type,width,height);
  if(!mesh){cache.set(type,null);return null;}
  const faces=mesh.filter(face=>!face.open).map(face=>({
    points:face.points.map(({x,y})=>({x:Number(x.toFixed(5)),y:Number(y.toFixed(5))})),
    height:face.points.reduce((sum,p)=>sum+p.z,0)/face.points.length,
    visible:!face.normal||face.normal.z>0,
  })).filter(face=>face.points.length>2&&area(face.points)>.001);
  if(!faces.length){cache.set(type,null);return null;}
  const points=faces.flatMap(face=>face.points),x=Math.min(...points.map(p=>p.x)),y=Math.min(...points.map(p=>p.y));
  const polygons=faces.map(face=>{const ring=face.points.map(p=>[p.x,p.y]);return [[...ring,ring[0]]];});
  let silhouette;
  try{silhouette=clipping.union(...polygons).flatMap(polygon=>polygon.map(ring=>path(ring.map(([x,y])=>({x,y}))))).join(' ');}
  catch{silhouette=faces.map(face=>path(face.points)).join(' ');}
  const plan={silhouette,details:faces.filter(face=>face.visible).sort((a,b)=>a.height-b.height).map(face=>path(face.points)),
    bounds:{x,y,width:Math.max(...points.map(p=>p.x))-x,height:Math.max(...points.map(p=>p.y))-y}};
  cache.set(type,plan);return plan;
}

export function furniturePlanBounds(type,item={}){
  // Stickers have no physical mesh. Their marker still needs the exact image
  // canvas used by Decorate, not dimensions guessed from catalogue thumbnails.
  const [width,height]=furnitureFootprint(type);
  const bounds=furniturePlan(type)?.bounds||{x:-width/2,y:-height/2,width,height};
  return item.flipped?{...bounds,x:-bounds.x-bounds.width}:bounds;
}
