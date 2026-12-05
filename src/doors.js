import clipping from 'polygon-clipping';
import {ringIncludes} from './architecture.js';
import {DOOR_SWING_ANGLE} from './doorways.js';

// Paired leaves share a state, even if an older project saved a mixed pair.
export function toggleDoors(home,id){
  const ids=new Set(Array.isArray(id)?id:[id]);
  const doors=home.openings.filter(o=>o.type==='door'&&ids.has(o.id));
  if(!doors.length)return home;
  const open=!doors.every(o=>o.open);
  return {...home,openings:home.openings.map(o=>o.type==='door'&&ids.has(o.id)?{...o,open}:o)};
}

// Divide the physical floor into closed rooms with door gaps treated as walls.
// Touching at a T/crossing is not permission to reveal the neighboring room.
export function connectedDividerGroups(mesh){
  const floor=mesh.roomFloor||[],barriers=mesh.roomBarriers||[];
  const geometry=floor.length&&barriers.length?clipping.difference(floor,...barriers):floor;
  const rooms=geometry.map(poly=>poly.map(ring=>ring.map(([x,y])=>({x,y}))));
  const roomAt=p=>rooms.findIndex(rings=>ringIncludes(rings[0],p)&&!rings.slice(1).some(ring=>ringIncludes(ring,p)));
  const openRooms=new Set(),openHosts=new Set();
  for(const door of mesh.openings){
    if(door.type!=='door'||!door.open)continue;
    const edge=mesh.edges[door.wallIndex];if(!edge||edge.exterior)continue;
    const t=door.wallPosition??.5,point={x:edge.a.x+t*(edge.b.x-edge.a.x),y:edge.a.y+t*(edge.b.y-edge.a.y)};
    const angle=(door.planAngle??door.angle??0)*Math.PI/180,normal={x:-Math.sin(angle),y:Math.cos(angle)};
    const probe=side=>{
      for(const clearance of [2,5,10]){
        const distance=edge.thickness/2+clearance;
        const room=roomAt({x:point.x+normal.x*distance*side,y:point.y+normal.y*distance*side});
        if(room>=0)return room;
      }
      return -1;
    };
    const side=Math.sign(Math.sin(DOOR_SWING_ANGLE*Math.PI/180)),into=probe(side),from=probe(-side);
    if(into>=0&&into!==from)openRooms.add(into);
    else if(into<0&&from>=0)openRooms.add(from);
    else openHosts.add(door.wallIndex); // A freestanding wall has no closed room.
  }
  const groups=new Map();
  mesh.edges.forEach((edge,index)=>{
    if(edge.exterior)return;
    const dx=edge.b.x-edge.a.x,dy=edge.b.y-edge.a.y,length=Math.hypot(dx,dy);
    if(length<.001)return;
    const owners=new Set(),offset=edge.thickness/2+1.5;let separating=false;
    for(const t of [.25,.5,.75]){
      const point={x:edge.a.x+dx*t,y:edge.a.y+dy*t};
      const sides=[-1,1].map(side=>roomAt({x:point.x-dy/length*offset*side,y:point.y+dx/length*offset*side}));
      sides.filter(room=>room>=0).forEach(room=>owners.add(room));
      if(sides[0]>=0&&sides[1]>=0&&sides[0]!==sides[1])separating=true;
    }
    const roomIds=[...owners].sort((a,b)=>a-b);
    const key=separating?`rooms:${roomIds.join('|')}`:`wall:${edge.wallId||index}:${roomIds.join('|')}`;
    if(!groups.has(key))groups.set(key,{key,roomIds,indices:[]});
    groups.get(key).indices.push(index);
  });
  return [...groups.values()].map(group=>({...group,edges:group.indices.map(i=>mesh.projectedEdges[i]),open:group.roomIds.some(room=>openRooms.has(room))||group.indices.some(index=>openHosts.has(index))}));
}

export function openDoorDividerEdges(mesh){
  return connectedDividerGroups(mesh).filter(group=>group.open).flatMap(group=>group.edges);
}
