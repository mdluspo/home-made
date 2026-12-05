import clipping from 'polygon-clipping';
import {distanceToSegment,floorOutlines,getSections,pointInPolygon,homeSpawn,canMove,withFloorOrigins} from './model.js';
import {dividerPolylines} from './dividers.js';

export const ringContains=(ring,p)=>pointInPolygon(p,ring)||ring.some((a,i)=>distanceToSegment(p,a,ring[(i+1)%ring.length])<.2);
export function floorDescriptors(home){
  return floorOutlines(home).map((ring,i)=>{
    const x=Math.min(...ring.map(p=>p.x)),y=Math.min(...ring.map(p=>p.y));
    const level=home.floorLevels?.[i]??i+1;
    return {level,ring,x,y,width:Math.max(...ring.map(p=>p.x))-x,height:Math.max(...ring.map(p=>p.y))-y,origin:home.floorOrigins?.[level]||{x,y},offset:home.floorOffsets?.[level]||{x:0,y:0}};
  }).sort((a,b)=>a.level-b.level);
}
// One source-to-guide translation owns the outline AND every referenced object.
// Decorate uses its inverse when registering the floor drawn over that guide.
export function blueprintPlacement(home,blueprint,floors=floorDescriptors(home)){
  const section=getSections(home).find(s=>s.id===blueprint.sourceSectionId);
  const source=section&&floors.find(f=>f.level===section.level);
  return source?{source,offset:{x:blueprint.x-source.x,y:blueprint.y-source.y}}:null;
}
export function floorAtPoint(home,point){return floorDescriptors(home).find(f=>ringContains(f.ring,point));}
// An object's level is identity, not a visibility test against its moving centre.
// Recover legacy unassigned decorations just outside an edge on the nearest floor.
export function objectFloorLevel(home,object,floors=floorDescriptors(home)){
  if(object.level!=null&&floors.some(f=>f.level===object.level))return object.level;
  const inside=floors.find(f=>ringContains(f.ring,object));if(inside)return inside.level;
  let nearest=null,distance=Infinity;
  for(const floor of floors)for(let i=0;i<floor.ring.length;i++){
    const d=distanceToSegment(object,floor.ring[i],floor.ring[(i+1)%floor.ring.length]);
    if(d<distance){nearest=floor;distance=d;}
  }
  return nearest?.level;
}
const polygon=ring=>[ring.map(p=>[p.x,p.y])];
const polygonArea=ring=>Math.abs(ring.reduce((sum,p,i)=>{const q=ring[(i+1)%ring.length];return sum+p[0]*q[1]-q[0]*p[1];},0))/2;
function blueprintLinks(home,floors){
  const sections=getSections(home),saved=home.floorBlueprints||{},links={};
  const references=(home.blueprints||[]).flatMap(b=>{
    const placement=blueprintPlacement(home,b,floors);if(!placement)return [];
    const {source,offset}=placement;
    return [{...b,...placement,ring:source.ring.map(p=>({x:p.x+offset.x,y:p.y+offset.y}))}];
  });
  for(const floor of floors){
    const members=sections.filter(s=>s.level===floor.level),candidates=references.filter(b=>b.source.level<floor.level);
    const previous=candidates.find(b=>members.some(s=>saved[s.id]===b.id));
    const overlap=b=>{
      if(floor.x+floor.width<=b.x||floor.x>=b.x+b.source.width||floor.y+floor.height<=b.y||floor.y>=b.y+b.source.height)return 0;
      return clipping.intersection(polygon(floor.ring),polygon(b.ring)).reduce((sum,p)=>sum+polygonArea(p[0])-p.slice(1).reduce((area,r)=>area+polygonArea(r),0),0);
    };
    // Source growth must not replace an established guide with a different
    // overlapping footprint. A guide belongs to the floor until it is removed.
    if(previous){for(const section of members)links[section.id]=previous.id;continue;}
    let best=null,bestArea=0;
    for(const candidate of candidates){
      const area=overlap(candidate);
      if(area>1&&(area>bestArea+1||Math.abs(area-bestArea)<=1&&candidate.source.level>(best?.source.level||0))){best=candidate;bestArea=area;}
    }
    if(best)for(const section of members)links[section.id]=best.id;
  }
  return links;
}
export function linkFloorBlueprints(home){
  home=withFloorOrigins(home);
  const floors=floorDescriptors(home),links=blueprintLinks(home,floors),saved=home.floorBlueprints||{};
  const registrations=floorRegistrations(home,floors,links),base=floors[0];
  let offsets=home.floorOffsets;
  const levels=new Set(floors.map(f=>f.level));
  if(offsets&&Object.keys(offsets).some(level=>!levels.has(Number(level))))offsets=Object.fromEntries(Object.entries(offsets).filter(([level])=>levels.has(Number(level))));
  for(const floor of floors){
    const offset={x:registrations[floor.level].x-base.origin.x+floor.origin.x+base.offset.x,y:registrations[floor.level].y-base.origin.y+floor.origin.y+base.offset.y};
    const before=offsets?.[floor.level];
    if(!before||Math.abs(before.x-offset.x)>.00001||Math.abs(before.y-offset.y)>.00001)offsets={...offsets,[floor.level]:offset};
  }
  // Save the latest live guide registration as a fallback. Removing a guide
  // then preserves that alignment, while unlinked legacy floors keep theirs.
  // This changes registration only, never the saved walls/object coordinates.
  if(offsets===home.floorOffsets&&Object.keys(links).length===Object.keys(saved).length&&Object.entries(links).every(([id,value])=>saved[id]===value))return home;
  return {...home,floorBlueprints:links,...(offsets?{floorOffsets:offsets}:{})};
}
function floorRegistrations(home,floors,links=blueprintLinks(home,floors)){
  const sections=getSections(home),registrations={},base=floors[0];
  for(const floor of floors){
    const id=sections.filter(s=>s.level===floor.level).map(s=>links[s.id]).find(Boolean);
    const blueprint=(home.blueprints||[]).find(b=>b.id===id);
    const placement=blueprint&&blueprintPlacement(home,blueprint,floors);
    const source=placement&&registrations[placement.source.level];
    if(source){
      // A saved offset must not override the guide currently used in Build.
      // For every point p: (p + guideOffset) + targetRegistration equals
      // p + sourceRegistration, including chained references across levels.
      registrations[floor.level]={x:source.x-placement.offset.x,y:source.y-placement.offset.y};
      continue;
    }
    const saved=home.floorOffsets?.[floor.level];
    if(saved&&Number.isFinite(saved.x)&&Number.isFinite(saved.y)){
      registrations[floor.level]={x:base.origin.x-floor.origin.x+saved.x-base.offset.x,y:base.origin.y-floor.origin.y+saved.y-base.offset.y};
      continue;
    }
    registrations[floor.level]={x:base.origin.x-floor.origin.x+floor.offset.x-base.offset.x,y:base.origin.y-floor.origin.y+floor.offset.y-base.offset.y};
  }
  return registrations;
}
export function previousFloorBlueprint(home,level,draft=null){
  const floors=floorDescriptors(home),active=floors.find(f=>f.level===level),lower=floors.filter(f=>f.level<level).at(-1);
  const target=active||(draft?{origin:home.floorOrigins?.[level]||draft,offset:home.floorOffsets?.[level]||{x:0,y:0}}:null);
  if(!target||!lower)return null;
  const registrations=floorRegistrations(home,floors),base=floors[0];
  const targetOffset=registrations[level]||{x:base.origin.x-target.origin.x+target.offset.x-base.offset.x,y:base.origin.y-target.origin.y+target.offset.y-base.offset.y};
  // Use the same live guide registration as rendering and stair travel.
  const dx=registrations[lower.level].x-targetOffset.x,dy=registrations[lower.level].y-targetOffset.y;
  return {level:lower.level,ring:lower.ring.map(p=>({x:p.x+dx,y:p.y+dy}))};
}
export function floorHome(home,floor){
  if(!floor)return {...home,boundary:[],outlines:[],holes:[],sections:[],walls:[],items:[],openings:[],stairs:[],floorLevels:[]};
  const owns=p=>p.level!=null?p.level===floor.level:ringContains(floor.ring,p);
  const floors=floorDescriptors(home),ownsObject=p=>objectFloorLevel(home,p,floors)===floor.level;
  return {...home,...home.levelDecor?.[floor.level],level:floor.level,boundary:floor.ring,outlines:[floor.ring],floorLevels:[floor.level],
    sections:(home.sections||[]).filter(s=>s.level===floor.level||s.level==null&&s.points.some(p=>ringContains(floor.ring,p))),
    holes:(home.holes||[]).filter(r=>r.some(p=>ringContains(floor.ring,p))),
    walls:home.walls.flatMap(w=>{const paths=dividerPolylines(w).filter(path=>path.some((b,i)=>i>0&&ringContains(floor.ring,{x:(b.x+path[i-1].x)/2,y:(b.y+path[i-1].y)/2})));return paths.length?[{...w,paths}]:[];}),
    openings:home.openings.filter(owns),items:home.items.filter(ownsObject),stairs:(home.stairs||[]).filter(ownsObject)};
}
export function stackLayers(home,level){
  const floors=floorDescriptors(home),active=floors.find(f=>f.level===level)||floors[0];
  if(!active)return {floors,active:null,adjacent:null,offset:{x:0,y:0},adjacentOffset:{x:0,y:0},registrations:{}};
  const at=floors.indexOf(active),adjacent=at>0?floors[at-1]:floors[at+1]||null,registrations=floorRegistrations(home,floors),offset=registrations[active.level];
  return {floors,active,adjacent,registrations,offset,adjacentOffset:adjacent?{x:registrations[adjacent.level].x-offset.x,y:registrations[adjacent.level].y-offset.y}:{x:0,y:0}};
}
const stairTarget=(floors,level,stair)=>stair.toLevel==null?floors.find(f=>f.level>level):floors.find(f=>f.level===stair.toLevel&&f.level>level);
export function stairArrivals(home,level,draft=null){
  const floors=floorDescriptors(home),active=floors.find(f=>f.level===level);
  if(!floors.length||!active&&!draft)return [];
  const registrations=floorRegistrations(home,floors),base=floors[0];
  const origin=active?.origin||home.floorOrigins?.[level]||draft,offset=active?.offset||home.floorOffsets?.[level]||{x:0,y:0};
  const target=registrations[level]||{x:base.origin.x-origin.x+offset.x-base.offset.x,y:base.origin.y-origin.y+offset.y-base.offset.y};
  const destinations=active?floors:[...floors,{level}].sort((a,b)=>a.level-b.level);
  return (home.stairs||[]).flatMap(stair=>{
    const fromLevel=objectFloorLevel(home,stair,floors);
    if(stairTarget(destinations,fromLevel,stair)?.level!==level)return [];
    const source=registrations[fromLevel];
    return [{fromLevel,stair:{...stair,x:stair.x+source.x-target.x,y:stair.y+source.y-target.y}}];
  });
}
export function stairTravel(home,level,point){
  const layers=stackLayers(home,level),{active,floors}=layers;if(!active)return null;
  const exits=floorHome(home,active).stairs.map(s=>({stair:s,x:s.x,y:s.y,target:stairTarget(floors,active.level,s)}));
  for(const {stair,fromLevel} of stairArrivals(home,active.level))exits.push({stair,x:stair.x,y:stair.y,target:floors.find(f=>f.level===fromLevel)});
  const exit=exits.find(s=>s.target&&Math.hypot(s.x-point.x,s.y-point.y)<85);if(!exit)return null;
  const target=floorHome(home,exit.target),registration=layers.registrations[exit.target.level],arrival={x:point.x+layers.offset.x-registration.x,y:point.y+layers.offset.y-registration.y};
  return {level:exit.target.level,position:canMove(arrival,target)?arrival:homeSpawn(target)};
}
