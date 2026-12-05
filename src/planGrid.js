import {exteriorSegments} from './architecture.js';
import {dividerPolylines} from './dividers.js';

// Rendering and editing share one world-space grid, including after pan/zoom.
export const PLAN_GRID_STEP=1.25;
export const PLAN_GRID_GUIDE_STEP=2.5;
export const PLAN_GRID_MAJOR_STEP=50;
export const snapPlanCoordinate=value=>Math.round(value/PLAN_GRID_STEP)*PLAN_GRID_STEP;
export function planAlignmentGuides(home,excludeWallIds=[]){
  const guides={x:new Set(),y:new Set()},excluded=new Set(excludeWallIds);
  const segments=[...exteriorSegments(home),...(home.walls||[]).filter(w=>!excluded.has(w.id)).flatMap(w=>dividerPolylines(w).flatMap(path=>path.slice(1).map((b,i)=>({a:path[i],b}))))];
  for(const {a,b} of segments){
    if(Math.hypot(b.x-a.x,b.y-a.y)<.01)continue;
    // Use actual straight wall centre lines, not unrelated corner coordinates.
    if(Math.abs(b.x-a.x)<.001)guides.x.add(a.x);
    if(Math.abs(b.y-a.y)<.001)guides.y.add(a.y);
  }
  return {x:[...guides.x],y:[...guides.y]};
}
export function snapPlanPoint(point,{guides,tolerance=3}={}){
  const result={x:snapPlanCoordinate(point.x),y:snapPlanCoordinate(point.y)};
  for(const axis of ['x','y']){
    let distance=tolerance;
    for(const value of guides?.[axis]||[]){
      const next=Math.abs(value-point[axis]);
      if(next<=distance){result[axis]=value;distance=next;}
    }
  }
  return result;
}

