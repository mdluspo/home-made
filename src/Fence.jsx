import React from 'react';
import {fencePoints,FENCE_HEIGHT} from './fences.js';

const path=points=>'M'+points.map(p=>`${p.x},${p.y}`).join(' L');
export function Fence({item={},plan=false}){
  const points=fencePoints(item),color=item.fenceColor||'#bb966d',angle=(item.rotation||0)*Math.PI/180,flip=item.flipped?-1:1;
  const lift=h=>({x:-Math.sin(angle)*h*flip,y:-Math.cos(angle)*h});
  const raised=(p,h)=>{const d=lift(h);return {x:p.x+d.x,y:p.y+d.y};};
  const posts=new Map();
  points.slice(1).forEach((b,i)=>{const a=points[i],steps=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/30));for(let n=0;n<=steps;n++){const p={x:a.x+(b.x-a.x)*n/steps,y:a.y+(b.y-a.y)*n/steps};posts.set(`${p.x.toFixed(3)},${p.y.toFixed(3)}`,p);}});
  return <g className={`wooden-fence sprite-fence ${plan?'fence-plan':''}`} fill="none" strokeLinecap="round" strokeLinejoin="round" data-material="wood" data-perspective="three-quarter">
    <path className="fence-hit-target" d={path(points)} stroke="transparent" strokeWidth={plan?18:26} pointerEvents="stroke"/>
    {plan?<><path d={path(points)} stroke="#79664f" strokeWidth="7"/><path d={path(points)} stroke={color} strokeWidth="4"/>{[...posts.values()].map((p,i)=><rect key={i} x={p.x-3.5} y={p.y-3.5} width="7" height="7" fill={color} stroke="#79664f" strokeWidth="1"/>)}</>:<>
      <path className="sprite-ground-shadow" d={path(points)} stroke="#526344" strokeWidth="9" opacity=".12" transform="translate(2 3)" pointerEvents="none"/>
      {[8,20].map(h=><g key={h}><path className="sprite-front-face" d={path(points.map(p=>raised(p,h)))} stroke="#7d684f" strokeWidth="6"/><path d={path(points.map(p=>raised(p,h)))} stroke={color} strokeWidth="3.8"/></g>)}
      {[...posts.values()].map((p,i)=>{const top=raised(p,FENCE_HEIGHT);return <g key={i}><path d={path([p,top])} stroke="#79664f" strokeWidth="8"/><path d={path([p,top])} stroke={color} strokeWidth="5.8"/><circle cx={top.x} cy={top.y} r="3.2" fill={color} stroke="#f8e4bd" strokeWidth=".7"/><path d={path([raised(p,5),raised(p,23)])} stroke="#71583f" strokeWidth=".55" opacity=".4"/></g>;})}
    </>}
  </g>;
}
