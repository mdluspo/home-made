import React, { useEffect, useId, useMemo, useState } from 'react';
import { CATALOG, distanceToSegment, floorOutlines, getSections, homeSpawn, planArea, planToWorld, PLAN_UNIT, pointInHome, smoothPath } from './model.js';
import { outlineCornerControls, outlineEdgeControls, outlineCorners } from './editor.js';
import {gameCursor} from './cursors.js';
import {LevelLabels} from './LevelLabels.jsx';
import {StairObject} from './Stairs.jsx';
import {orderedObjects} from './layers.js';
import { mergeRoomOpenings, roomOpenings, roomWallEdges } from './roomWalls.js';
import {dividerControls,dividerPath,dividerPolylines,withDividerPoints} from './dividers.js';
import {exteriorSegments} from './architecture.js';
import {Fence} from './Fence.jsx';
import {furnitureAngle} from './furnitureGeometry.js';
import {furniturePlan,furniturePlanBounds} from './furniturePlan.js';
import {measureStickerBounds} from './stickerBounds.js';
import {PLAN_GRID_STEP,PLAN_GRID_GUIDE_STEP,PLAN_GRID_MAJOR_STEP} from './planGrid.js';

const linePath = points => points.length ? 'M' + points.map(p => `${p.x},${p.y}`).join(' L') : '';

export function PlanGrid({outline}){
  const id=`plan-grid-${useId().replace(/:/g,'')}`;
  return <g className="plan-grid" pointerEvents="none">
    <defs>
      <pattern id={`${id}-minor`} x="0" y="0" width={PLAN_GRID_STEP} height={PLAN_GRID_STEP} patternUnits="userSpaceOnUse" patternContentUnits="userSpaceOnUse">
        <path d={`M${PLAN_GRID_STEP} 0H0V${PLAN_GRID_STEP}`} fill="none" stroke="#bcc8ad" strokeOpacity=".12" strokeWidth=".2"/>
      </pattern>
      <pattern id={`${id}-guides`} x="0" y="0" width={PLAN_GRID_GUIDE_STEP} height={PLAN_GRID_GUIDE_STEP} patternUnits="userSpaceOnUse" patternContentUnits="userSpaceOnUse">
        <rect width={PLAN_GRID_GUIDE_STEP} height={PLAN_GRID_GUIDE_STEP} fill={`url(#${id}-minor)`}/>
        <path d={`M${PLAN_GRID_GUIDE_STEP} 0H0V${PLAN_GRID_GUIDE_STEP}`} fill="none" stroke="#bcc8ad" strokeOpacity=".2" strokeWidth=".35"/>
      </pattern>
      <pattern id={`${id}-major`} x="0" y="0" width={PLAN_GRID_MAJOR_STEP} height={PLAN_GRID_MAJOR_STEP} patternUnits="userSpaceOnUse" patternContentUnits="userSpaceOnUse">
        <rect width={PLAN_GRID_MAJOR_STEP} height={PLAN_GRID_MAJOR_STEP} fill={`url(#${id}-guides)`}/>
        <path d={`M${PLAN_GRID_MAJOR_STEP} 0H0V${PLAN_GRID_MAJOR_STEP}`} fill="none" stroke="#b4c0a5" strokeWidth=".7" strokeOpacity=".6"/>
      </pattern>
    </defs>
    {outline?<path d={outline} fill={`url(#${id}-major)`} fillRule="evenodd"/>:<rect x="-4000" y="-4000" width="9000" height="9000" fill={`url(#${id}-major)`}/>}
  </g>;
}

export function Dimension({ a, b, offset = 31, live = false, onEdit }) {
  const length = Math.hypot(b.x-a.x,b.y-a.y);
  if (length < (onEdit ? 20 : 45)) return null;
  const nx=(b.y-a.y)/length,ny=-(b.x-a.x)/length;
  const x=(a.x+b.x)/2+nx*offset,y=(a.y+b.y)/2+ny*offset;
  let angle=Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI;
  if(angle>90)angle-=180;if(angle< -90)angle+=180;
  return <g className={`plan-dimension ${live?'live':''}`} pointerEvents="none" strokeWidth=".8" fill="none">
    <path d={`M${a.x+nx*15},${a.y+ny*15}L${a.x+nx*(offset+7)},${a.y+ny*(offset+7)}M${b.x+nx*15},${b.y+ny*15}L${b.x+nx*(offset+7)},${b.y+ny*(offset+7)}M${a.x+nx*offset},${a.y+ny*offset}L${b.x+nx*offset},${b.y+ny*offset}`}/>
    {[a,b].map((p,i)=><path key={i} d={`M${p.x+nx*offset-3},${p.y+ny*offset+3}l6-6`}/>)}
    <g className={onEdit?'editable-dimension-label':undefined} transform={`translate(${x} ${y}) rotate(${angle})`} pointerEvents={onEdit?'all':'none'} role={onEdit?'button':undefined} tabIndex={onEdit?0:undefined} aria-label={onEdit?`Set measurement, current ${(length/PLAN_UNIT).toFixed(2)} metres`:undefined} onPointerDown={onEdit?e=>{e.preventDefault();e.stopPropagation();onEdit(e);}:undefined} onKeyDown={onEdit?e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();onEdit(e);}}:undefined}>
      {onEdit&&<title>Click to enter an exact measurement in metres</title>}
      <rect x="-30" y="-12" width="60" height="24" rx="4" stroke="none" fill={live?'#e7eddb':'#f3f3e9'}/><text textAnchor="middle" y="3" fontSize="9" stroke="none">{(length/PLAN_UNIT).toFixed(2)} m</text>
    </g>
  </g>;
}

// Flood the walkable cells to label the spaces created by room dividers.
export function findRooms(home) {
  if (home.boundary.length < 3) return [];
  const allPoints=floorOutlines(home).flat();
  const step=10,minX=Math.floor(Math.min(...allPoints.map(p=>p.x))/step)*step,minY=Math.floor(Math.min(...allPoints.map(p=>p.y))/step)*step;
  const cols=Math.ceil((Math.max(...allPoints.map(p=>p.x))-minX)/step),rows=Math.ceil((Math.max(...allPoints.map(p=>p.y))-minY)/step);
  if(cols*rows>15000)return [{...homeSpawn(home),area:planArea(home.boundary)}];
  const cells=new Uint8Array(cols*rows),wallPaths=home.walls.flatMap(dividerPolylines);
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
    const p={x:minX+x*step+step/2,y:minY+y*step+step/2};
    if(!pointInHome(p,home)||wallPaths.some(path=>path.some((a,i)=>i>0&&distanceToSegment(p,path[i-1],a)<8)))cells[y*cols+x]=1;
  }
  const rooms=[];
  for(let n=0;n<cells.length;n++){
    if(cells[n])continue;
    const queue=[n];cells[n]=1;let head=0,sx=0,sy=0;
    while(head<queue.length){const at=queue[head++],x=at%cols,y=Math.floor(at/cols);sx+=x;sy+=y;
      for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]]){const xx=x+dx,yy=y+dy,nn=yy*cols+xx;if(xx>=0&&xx<cols&&yy>=0&&yy<rows&&!cells[nn]){cells[nn]=1;queue.push(nn);}}
    }
    if(queue.length<14)continue;
    const cx=sx/queue.length,cy=sy/queue.length;
    const closest=queue.reduce((a,b)=>Math.hypot(a%cols-cx,Math.floor(a/cols)-cy)<Math.hypot(b%cols-cx,Math.floor(b/cols)-cy)?a:b);
    rooms.push({x:minX+(closest%cols)*step+step/2,y:minY+Math.floor(closest/cols)*step+step/2,area:home.walls.length||floorOutlines(home).length>1?queue.length*step**2/PLAN_UNIT**2:planArea(home.boundary)});
  }
  return rooms;
}

export function PlanFurniture({item:i,home,onPointerDown}){
  if(i.type==='fence')return <g className="plan-furniture" data-item-id={i.id} transform={`translate(${i.x} ${i.y}) rotate(${i.rotation||0}) scale(${i.scale||1})`} onPointerDown={e=>onPointerDown?.(e,i)}><g transform={`scale(${i.flipped?-1:1} 1)`}><Fence item={i} plan/></g></g>;
  const builtin=CATALOG.find(c=>c.type===i.type),plan=builtin&&furniturePlan(i.type,i);
  if(plan)return <g className="plan-furniture" data-item-id={i.id} transform={`translate(${i.x} ${i.y}) rotate(${furnitureAngle(i)}) scale(${i.scale||1})`} onPointerDown={e=>onPointerDown?.(e,i)}>
    <title>{builtin.name}</title>
    <g stroke="#789961" strokeWidth=".85" strokeLinejoin="round" strokeLinecap="round">
      {plan.details.map((d,index)=><path key={index} d={d} fill="#f5f7eb" vectorEffect="non-scaling-stroke" pointerEvents="none"/>)}
      <path className="plan-furniture-footprint" d={plan.silhouette} fill="transparent" fillRule="evenodd" strokeWidth="1.5" vectorEffect="non-scaling-stroke" pointerEvents="all"/>
    </g>
  </g>;
  return <PlanSticker item={i} meta={builtin||home.custom?.find(c=>c.id===i.type)} onPointerDown={onPointerDown}/>;
}
function PlanSticker({item:i,meta,onPointerDown}){
  const [,refresh]=useState(0);
  useEffect(()=>{
    if(!meta?.src)return;
    let active=true;measureStickerBounds(meta).then(()=>{if(active)refresh(value=>value+1);});
    return()=>{active=false;};
  },[meta]);
  const bounds=furniturePlanBounds(i.type,i,meta);
  return <g className="plan-furniture plan-sticker" data-item-id={i.id} transform={`translate(${i.x} ${i.y}) rotate(${furnitureAngle(i)}) scale(${i.scale||1})`} onPointerDown={e=>onPointerDown?.(e,i)}>
    <title>{meta?.name||'Sticker'} — visible image bounds at its saved position</title>
    <rect {...bounds} rx="5" fill="transparent" stroke="#86a66f" strokeWidth="1.6" strokeDasharray="4 3" vectorEffect="non-scaling-stroke"/>
    <text x={bounds.x+bounds.width/2} y={bounds.y+bounds.height/2+3} textAnchor="middle" fontSize="9" fill="#76955f" pointerEvents="none">{meta?.name||'Sticker'}</text>
  </g>;
}

function PlanOpening({opening:o,onPointerDown}){
  const span=o.windowSpan||o.doorSpan||42,half=span/2,paired=o.doorSpan>42,jamb=paired?half+2:22;
  return <g className={`plan-opening plan-${o.type} ${paired?'double-door':''}`} transform={`translate(${o.x} ${o.y}) rotate(${o.angle||0})`} onPointerDown={e=>onPointerDown?.(e,o)}>
    <path d={`M-${half} 0h${span}`} stroke="#fbfaf2" strokeWidth="15"/>
    {o.type==='door'?<g fill="none" stroke="#8b997a" strokeWidth="1.1">
      {/* Compact the swing into the room, but keep its hinge and the doorway
          width fixed to the actual wall attachment. */}
      <g className="plan-door-swing" transform="scale(1 .85)">{paired?<>
        <path d={`M-${half} 0v-${half}M${half} 0v-${half}`} strokeWidth="2"/>
        <path d={`M-${half}-${half}A${half} ${half} 0 0 1 0 0M${half}-${half}A${half} ${half} 0 0 0 0 0`} strokeDasharray="3 2"/>
      </>:<>
        <path d="M-20 0v-40" strokeWidth="2"/>
        <path d="M-20-40A40 40 0 0 1 20 0" strokeDasharray="3 2"/>
      </>}</g>
      <path d={`M-${jamb}-5v10M${jamb}-5v10`} stroke="#65715b" strokeWidth="2"/>
    </g>:<path className="window-line" d={`M-${half} 0h${span}`} fill="none" stroke="#7e8b70" strokeWidth="1.6"/>}
  </g>;
}

export function FloorEdgeTargets({home,onResize}){
  if(!onResize)return null;
  const sections=getSections(home);
  return <g className="floor-edge-targets">{sections.map(section=>{
    const sectionIds=[section.id],level=section.level??home.floorLevels?.[0]??1;
    return <g key={section.id} data-edge-level={level} data-edge-section={section.id}>{outlineEdgeControls(section.points).map(edge=>{
      const {a,b,control,index}=edge,length=Math.hypot(b.x-a.x,b.y-a.y),angle=Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI;
      let spans=[[0,1]];
      // Keep doors and windows selectable instead of covering them with the
      // floor's resize target. Only the remaining exterior wall is draggable.
      for(const o of home.openings){
        if(distanceToSegment(o,a,b)>14||Math.abs(Math.sin(((o.angle||0)-angle)*Math.PI/180))>.35)continue;
        const at=((o.x-a.x)*(b.x-a.x)+(o.y-a.y)*(b.y-a.y))/length**2,half=((o.doorSpan||o.windowSpan||42)/2+10)/length;
        spans=spans.flatMap(([start,end])=>at+half<=start||at-half>=end?[[start,end]]:[[start,Math.max(start,at-half)],[Math.min(end,at+half),end]].filter(([x,y])=>y-x>.001));
      }
      const point=t=>`${a.x+(b.x-a.x)*t},${a.y+(b.y-a.y)*t}`;
      return <path key={index} className="floor-edge-resize-hit" d={spans.map(([start,end])=>`M${point(start)}L${point(end)}`).join(' ')} fill="none" stroke="transparent" strokeWidth="14" vectorEffect="non-scaling-stroke" pointerEvents="stroke" style={{cursor:gameCursor(edge.cursor)}} aria-label={`Resize area ${control.axis==='x'?'width':'height'}`} onPointerDown={e=>onResize(e,{sectionIds,control,index,level})}/>;
    })}{outlineCornerControls(section.points).map(({point,control,index,cursor})=><path key={`corner-${index}`} className="floor-corner-resize-hit" d={`M${point.x},${point.y}h.01`} fill="none" stroke="transparent" strokeWidth="20" strokeLinecap="round" vectorEffect="non-scaling-stroke" pointerEvents="stroke" style={{cursor:gameCursor(cursor)}} aria-label="Resize this area diagonally" onPointerDown={e=>onResize(e,{sectionIds,control,index,level})}/>)}</g>;
  })}</g>;
}
export function FloorPlan({ home: savedHome, preview, selectedWall, selection, onWallDown, onBoundaryDown, onOpeningDown, onStairDown, onItemDown, onDimensionEdit, showObjects=true,showGrid,showGridBackdrop=true,hideLevelLabels=false,dividerEditable=true,showArchitecture=true,architectureOnly=false,referenceOnly=false }) {
  const home=preview?.home||savedHome;
  const boundary=preview?.wallId==='boundary'?preview.points:home.boundary;
  const walls=home.walls.map(w=>w.id===preview?.wallId?withDividerPoints(w,preview.points):w);
  const rooms=useMemo(()=>architectureOnly||referenceOnly?[]:findRooms({...home,boundary,walls}),[home.boundary,home.walls,preview,architectureOnly,referenceOnly]);
  const alignedOpenings=useMemo(()=>{
    const source={...home,boundary,walls};
    return showArchitecture?roomOpenings(source,roomWallEdges(source),{space:'plan'}):[];
  },[home,boundary,walls,showArchitecture]);
  const renderedOpenings=useMemo(()=>mergeRoomOpenings(alignedOpenings),[alignedOpenings]);
  const rings=[...floorOutlines(home),...(home.holes||[])];
  const outline=rings.map(r=>linePath(r)+' Z').join(' ');
  const exterior=exteriorSegments(home).map(e=>linePath([e.a,e.b])).join(' ');
  const sections=getSections(home);
  const ellipse=sections.length===1&&sections[0].type==='ellipse';
  const dimensionRings=ellipse?[outlineCorners(boundary)]:rings;
  const editLength=(e,a,b,wallId)=>onDimensionEdit?.(e,wallId?{kind:'wall',wallId,a,b}:{kind:'outline',sectionIds:sections.map(s=>s.id),a,b});
  return <g className={architectureOnly?'plan-architecture-overlay':'floor-plan'}>
    {!architectureOnly&&<>
    {showGrid&&showGridBackdrop&&<PlanGrid/>}
    {!!boundary.length&&!referenceOnly&&<>
      <path data-testid="plan-floor" d={outline} fill="#fbfaf2" fillRule="evenodd" stroke="none"/>
      {sections.filter(s=>s.open).map(s=><path key={`open-${s.id}`} className="open-area-fill" d={linePath(s.points)+' Z'} fill="#e0e8ce" fillOpacity=".55" stroke="#95a880" strokeWidth="1" strokeDasharray="5 5" pointerEvents="none"/>)}
      {showGrid&&<PlanGrid outline={outline}/>}
      {sections.map(section=><path key={section.id} className="plan-section-hit plan-outer-wall" data-section-id={section.id} d={linePath(section.points)+' Z'} fill="transparent" stroke="transparent" strokeWidth="18" onPointerDown={e=>onBoundaryDown(e,{kind:'body',sectionId:section.id})}/>)}
      {dimensionRings.map((ring,ri)=>{const signed=ring.reduce((s,p,i)=>{const n=ring[(i+1)%ring.length];return s+p.x*n.y-n.x*p.y;},0);return ring.map((a,i)=>{const b=ring[(i+1)%ring.length],start=signed>=0?a:b,end=signed>=0?b:a;return ellipse&&i>1?null:<Dimension key={`${ri}-${i}`} a={start} b={end} onEdit={onDimensionEdit?e=>editLength(e,start,end):undefined}/>;});})}
      {rooms.map((room,i)=><g className="plan-room-label" key={i} transform={`translate(${room.x} ${room.y})`} pointerEvents="none"><text textAnchor="middle" y="-4" fontSize="10" fontWeight="600" letterSpacing="2">{`ROOM ${String(i+1).padStart(2,'0')}`}</text><text textAnchor="middle" y="15" fontSize="10" opacity=".65">{room.area.toFixed(1)} m²</text></g>)}
    </>}
    {showObjects&&orderedObjects(home,{useLayers:false}).filter(({kind})=>kind==='item').map(({object})=><PlanFurniture key={object.id} item={object} home={home} onPointerDown={onItemDown}/>)}
    </>}
    {showArchitecture&&<>
      <g className="joined-wall-network" fill="none" strokeLinejoin="round" strokeLinecap="round" pointerEvents="none">
        <g className="wall-outlines" stroke="#7e8b70">
          <path data-testid="joined-plan-walls" className="exterior-wall-outline" d={exterior} strokeWidth="12"/>
          {walls.map(w=><path key={w.id} className="divider-wall-outline" d={dividerPath(w)} strokeWidth={Math.max(3,Number(w.thickness)||7)}/>)}
        </g>
        <g className="wall-centers" stroke="#fffef5">
          <path className="exterior-wall-center" d={exterior} strokeWidth="4"/>
          {walls.map(w=><path key={w.id} className="divider-wall-center" d={dividerPath(w)} strokeWidth={Math.max(1,Math.max(3,Number(w.thickness)||7)-4.5)}/>)}
        </g>
      </g>
    {walls.map(w=>{const d=dividerPath(w);return <g key={w.id} className="plan-divider" data-wall-id={w.id}>
      <title>{w.curved?'Curved divider — drag either end or the middle point to reshape.':'Divider — select and drag to move independently.'} Click a crossing again to select the other divider.</title>
      <path className="divider-body-hit" d={d} fill="none" stroke="transparent" strokeWidth="22" pointerEvents={onWallDown?'stroke':'none'} onPointerDown={e=>onWallDown?.(e,w)}/>
      {dividerEditable&&selectedWall===w.id&&<><path d={d} fill="none" stroke="#6e9852" strokeWidth="2" pointerEvents="none"/><Dimension a={w.points[0]} b={w.points.at(-1)} offset={24} onEdit={onDimensionEdit?e=>editLength(e,w.points[0],w.points.at(-1),w.id):undefined}/></>}
    </g>;})}
      {renderedOpenings.map(o=><PlanOpening key={o.id} opening={o} onPointerDown={onOpeningDown}/>)}
      <g className="plan-opening-hit-targets" pointerEvents="none">
        {alignedOpenings.map(o=><g key={`hit-${o.id}`} transform={`translate(${o.x} ${o.y}) rotate(${o.angle||0})`} pointerEvents="stroke" onPointerDown={e=>onOpeningDown(e,o)}>
          <path d="M-21 0H21" stroke="transparent" strokeWidth="24"/>
        </g>)}
      </g>
    {dividerEditable&&walls.filter(w=>w.id===selectedWall).map(w=><g key={`controls-${w.id}`} className="divider-controls">{dividerControls(w).map((p,i)=>{
      const index=w.curved?i:i===0?0:w.points.length-1;
      return <g key={i}><title>{w.curved?'Drag to reshape. Alt: free adjustment.':'Drag to align with walls or the fine grid. Shift: keep straight. Alt: free adjustment.'}</title><circle className="divider-end-hit" data-wall-end={i===0?'start':w.curved&&i===1?'middle':'end'} cx={p.x} cy={p.y} r="11" fill="transparent" onPointerDown={e=>onWallDown?.(e,w,index)}/><circle className="plan-vertex" cx={p.x} cy={p.y} r="5" fill="#fffdf0" stroke="#5d7e48" strokeWidth="1.8" pointerEvents="none"/></g>;
    })}</g>)}
    </>}
    {!architectureOnly&&!referenceOnly&&showObjects&&<g className="plan-stair-overlay">{(home.stairs||[]).map(stair=><StairObject key={stair.id} stair={stair} planBackdrop onPointerDown={onStairDown}/>)}</g>}
    {!architectureOnly&&!referenceOnly&&!hideLevelLabels&&<LevelLabels home={home}/>}
  </g>;
}

export function WorldStructure({ home }) {
  if(home.boundary.length<3)return null;
  const rings=[...floorOutlines(home),...(home.holes||[])].map(r=>r.map(planToWorld));
  const outline=rings.map(points=>linePath(points)+' Z').join(' ');
  const floorColor={oak:'#dec49c',birch:'#e9d9bb',tile:'#c6d0b7',rose:'#d4b8a5'}[home.floor];
  return <g className="world-structure" stroke="#7f8469" strokeLinejoin="round" strokeWidth="2">
    <defs><pattern id="world-floor" width="90" height="45" patternUnits="userSpaceOnUse" patternTransform="matrix(.78 .4 -.78 .4 540 285)"><rect width="90" height="45" fill={floorColor}/><path d={home.floor==='tile'?'M0 0h90v45H0zM45 0v45':'M0 0h90v45H0zM45 0v45M8 14h23m28 16h18'} stroke="#a99673" strokeOpacity=".28" strokeWidth="1.3" fill="none"/></pattern></defs>
    <path d={outline} transform="translate(0 13)" fill="#baa882" fillRule="evenodd"/>
    <path d={outline} fill="url(#world-floor)" fillRule="evenodd"/>
    {rings.map((points,ri)=>{const signed=points.reduce((s,p,i)=>{const n=points[(i+1)%points.length];return s+p.x*n.y-n.x*p.y;},0);return points.map((a,i)=>{const b=points[(i+1)%points.length];if((b.x-a.x)*(signed>=0?1:-1)<0)return null;return <g key={`${ri}-${i}`}><path d={`M${a.x} ${a.y}V${a.y-140}L${b.x} ${b.y-140}V${b.y}Z`} fill={home.wallColor}/><path d={`M${a.x} ${a.y-140}L${b.x} ${b.y-140}`} stroke="#f2eedb" strokeWidth="6"/><path d={`M${a.x} ${a.y}L${b.x} ${b.y}`} stroke="#a6af91" strokeWidth="9"/></g>;});})}
    {home.walls.map(w=>{const ps=w.points.map(planToWorld),top=ps.map(p=>({...p,y:p.y-62}));return <g key={w.id}><path d={linePath(ps)+' L'+[...top].reverse().map(p=>`${p.x},${p.y}`).join(' L')+' Z'} fill={home.wallColor}/><path d={w.curved?smoothPath(top):linePath(top)} fill="none" stroke="#f0ecd9" strokeWidth="6"/></g>;})}
    {home.openings.map(o=>{const p=planToWorld(o);return <g key={o.id} transform={`translate(${p.x} ${p.y-30})`}><path d={o.type==='door'?'M-15 30v-70l30 15v70':'M-23-39l46 23v35L-23-4z'} fill={o.type==='door'?'#c5a77d':'#d5e3d8'} stroke="#8b9173" strokeWidth="2"/>{o.type==='window'&&<path d="M0-28v35M-21-20l42 22" stroke="#a7af93"/>}</g>;})}
  </g>;
}
