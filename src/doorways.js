export const DOOR_WIDTH=42;
export const DOOR_PAIR_GAP=3;
// Match the side shown by the floor-plan swing arc (negative local Y).
export const DOOR_SWING_ANGLE=-70;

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
