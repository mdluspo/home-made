import {designRooms,inRoom} from './design.js';

// Paired leaves share a state, even if an older project saved a mixed pair.
export function toggleDoors(home,id){
  const ids=new Set(Array.isArray(id)?id:[id]);
  const doors=home.openings.filter(o=>o.type==='door'&&ids.has(o.id));
  if(!doors.length)return home;
  const open=!doors.every(o=>o.open);
  return {...home,openings:home.openings.map(o=>o.type==='door'&&ids.has(o.id)?{...o,open}:o)};
}

// Door leaves swing toward the positive normal of their plan direction. Pick
// that room, not every space sharing the door's wall or a whole divider ID.
export function openDoorRoomEdges(home,mesh){
  const doors=mesh.openings.filter(o=>o.type==='door'&&o.open);
  if(!doors.length||!home.walls.length)return [];
  const rooms=designRooms({...home,walls:mesh.edges.filter(e=>!e.exterior).map(e=>({points:[e.a,e.b],thickness:e.thickness}))});
  const entered=new Set();
  for(const door of doors){
    const edge=mesh.edges[door.wallIndex],rendered=mesh.projectedEdges[door.wallIndex];
    if(!edge||!rendered)continue;
    const rx=rendered.b.x-rendered.a.x,ry=rendered.b.y-rendered.a.y;
    const t=Math.max(0,Math.min(1,((door.x-rendered.a.x)*rx+(door.y-rendered.a.y)*ry)/(rx*rx+ry*ry)));
    const dx=edge.b.x-edge.a.x,dy=edge.b.y-edge.a.y,length=Math.hypot(dx,dy);
    const angle=(door.angle||0)*Math.PI/180,side=rx*Math.cos(angle)+ry*Math.sin(angle)>=0?1:-1;
    const offset=edge.thickness/2+5,center={x:edge.a.x+t*dx,y:edge.a.y+t*dy};
    const sample=sign=>({x:center.x-dy/length*offset*side*sign,y:center.y+dx/length*offset*side*sign});
    const room=rooms.find(r=>inRoom(r,sample(1)))||rooms.find(r=>inRoom(r,sample(-1)));
    if(room)entered.add(room);
  }
  if(!entered.size)return [];
  return mesh.projectedEdges.filter((edge,index)=>{
    if(edge.exterior)return false;
    const source=mesh.edges[index],dx=source.b.x-source.a.x,dy=source.b.y-source.a.y,length=Math.hypot(dx,dy),offset=source.thickness/2+2;
    return [.2,.5,.8].some(t=>[-1,1].some(side=>{
      const point={x:source.a.x+t*dx-dy/length*offset*side,y:source.a.y+t*dy+dx/length*offset*side};
      return [...entered].some(room=>inRoom(room,point));
    }));
  });
}
