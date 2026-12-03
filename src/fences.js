import {ringIncludes} from './architecture.js';

export const FENCE_HEIGHT=28,MAX_FENCE_LENGTH=10000;
export const fencePoints=item=>item.points||[{x:-40,y:0},{x:40,y:0}];
export function fenceWorldPoints(item){
  const angle=(item.rotation||0)*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle),scale=item.scale||1,flip=item.flipped?-1:1;
  return fencePoints(item).map(p=>({x:item.x+(p.x*flip*c-p.y*s)*scale,y:item.y+(p.x*flip*s+p.y*c)*scale}));
}
export function fenceBounds(item,{raised=true}={}){
  const points=fencePoints(item).map(p=>({x:p.x*(item.flipped?-1:1),y:p.y})),angle=(item.rotation||0)*Math.PI/180,h=raised?FENCE_HEIGHT:0;
  const lift={x:-Math.sin(angle)*h,y:-Math.cos(angle)*h};
  const all=points.flatMap(p=>[p,{x:p.x+lift.x,y:p.y+lift.y}]),xs=all.map(p=>p.x),ys=all.map(p=>p.y);
  const x=Math.min(...xs)-6,y=Math.min(...ys)-6;
  return {x,y,width:Math.max(...xs)+6-x,height:Math.max(...ys)+6-y};
}
export function makeFence(points,level=1){
  const clean=[];for(const p of points)if(!clean.length||Math.hypot(p.x-clean.at(-1).x,p.y-clean.at(-1).y)>2)clean.push(p);
  if(clean.length<2)return null;
  return {id:crypto.randomUUID(),type:'fence',x:clean[0].x,y:clean[0].y,rotation:0,scale:1,level,fenceColor:'#bb966d',points:clean.map(p=>({x:p.x-clean[0].x,y:p.y-clean[0].y}))};
}
export function fenceFitsFloor(points,home){
  const rings=home.outlines?.length?home.outlines:[home.boundary],inside=p=>rings.some(r=>r?.length&&ringIncludes(r,p))&&!(home.holes||[]).some(r=>ringIncludes(r,p));
  return points.every((b,i)=>{
    if(!inside(b))return false;if(!i)return true;
    const a=points[i-1],steps=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/4));
    for(let n=1;n<steps;n++)if(!inside({x:a.x+(b.x-a.x)*n/steps,y:a.y+(b.y-a.y)*n/steps}))return false;
    return true;
  });
}
export const fenceLength=points=>points.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p.x-points[i].x,p.y-points[i].y),0);
