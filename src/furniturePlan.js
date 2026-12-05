import clipping from 'polygon-clipping';
import {furnitureFootprint} from './model.js';
import {furnitureAngle,furnitureGeometry,furnitureSurfaces,projectFurniturePoint} from './furnitureGeometry.js';
import {stickerImageBounds} from './stickerBounds.js';

const cache=new Map();
const area=points=>Math.abs(points.reduce((sum,p,i)=>{const q=points[(i+1)%points.length];return sum+p.x*q.y-q.x*p.y;},0))/2;
const path=points=>'M'+points.map(p=>`${p.x},${p.y}`).join(' L')+' Z';

// Trace the displayed solids using Decorate's exact projection. Flattening Z
// here shifted a table's outline below its visible top, even at the same x/y.
export function furniturePlan(type,item={}){
  const rotation=furnitureAngle(item),flipped=!!item.flipped,key=`${type}:${rotation}:${flipped}`;
  if(cache.has(key))return cache.get(key);
  const [width,height]=furnitureFootprint(type),mesh=furnitureGeometry(type,width,height);
  if(!mesh){cache.set(key,null);return null;}
  const faces=furnitureSurfaces(mesh,rotation,flipped).filter(face=>!face.open).map(face=>({
    points:face.points.map(point=>{const p=projectFurniturePoint(point,rotation,flipped,mesh.projection);return {x:Number(p.x.toFixed(5)),y:Number(p.y.toFixed(5))};}),
  })).filter(face=>face.points.length>2&&area(face.points)>.001);
  if(!faces.length){cache.set(key,null);return null;}
  const points=faces.flatMap(face=>face.points),x=Math.min(...points.map(p=>p.x)),y=Math.min(...points.map(p=>p.y));
  const polygons=faces.map(face=>{const ring=face.points.map(p=>[p.x,p.y]);return [[...ring,ring[0]]];});
  let silhouette;
  try{silhouette=clipping.union(...polygons).flatMap(polygon=>polygon.map(ring=>path(ring.map(([x,y])=>({x,y}))))).join(' ');}
  catch{silhouette=faces.map(face=>path(face.points)).join(' ');}
  const plan={silhouette,details:faces.map(face=>path(face.points)),
    bounds:{x,y,width:Math.max(...points.map(p=>p.x))-x,height:Math.max(...points.map(p=>p.y))-y}};
  cache.set(key,plan);return plan;
}

export function furniturePlanBounds(type,item={},custom){
  // Stickers have no physical mesh. Their marker still needs the exact image
  // canvas used by Decorate, not dimensions guessed from catalogue thumbnails.
  const [width,height]=furnitureFootprint(type);
  const plan=furniturePlan(type,item);if(plan)return plan.bounds;
  const bounds=stickerImageBounds(custom,width,height);
  return item.flipped?{...bounds,x:-bounds.x-bounds.width}:bounds;
}
