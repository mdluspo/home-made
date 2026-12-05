export const DOOR_WIDTH=42;
export const DOOR_PAIR_GAP=3;
// Match the side shown by the floor-plan swing arc (negative local Y).
export const DOOR_SWING_ANGLE=-70;

// An edge-on closed door is a compact plan-position marker, not the top of
// an upright panel. Lifting that marker by the full wall height makes a door
// in the middle of a side wall appear at the far end of the room instead.
export function doorDisplayHeights(opening){
  const height=opening.height||0;
  const compact=opening.type==='door'&&!opening.open&&height>18&&Math.abs(Math.cos((opening.angle||0)*Math.PI/180))<.15;
  return {compact,leaf:compact?0:Math.max(8,height-9),frame:compact?8:height};
}

export function doorSpacing(a,b){
  if(a.type!=='door'||b.type!=='door'||a.level!=null&&b.level!=null&&a.level!==b.level)return null;
  if(Math.abs(Math.sin(((a.angle||0)-(b.angle||0))*Math.PI/180))>.08)return null;
  const angle=(a.angle||0)*Math.PI/180,dx=b.x-a.x,dy=b.y-a.y;
  if(Math.abs(-dx*Math.sin(angle)+dy*Math.cos(angle))>1.5)return null;
  return Math.abs(dx*Math.cos(angle)+dy*Math.sin(angle));
}
export function adjacentDoors(a,b,gap=DOOR_PAIR_GAP){
  if(a.wallIndex!=null&&b.wallIndex!=null&&a.wallIndex!==b.wallIndex)return false;
  const distance=doorSpacing(a,b);
  return distance!==null&&Math.abs(distance-DOOR_WIDTH)<=gap;
}
