// Paired leaves share a state, even if an older project saved a mixed pair.
export function toggleDoors(home,id){
  const ids=new Set(Array.isArray(id)?id:[id]);
  const doors=home.openings.filter(o=>o.type==='door'&&ids.has(o.id));
  if(!doors.length)return home;
  const open=!doors.every(o=>o.open);
  return {...home,openings:home.openings.map(o=>o.type==='door'&&ids.has(o.id)?{...o,open}:o)};
}

// Only physical interior connections propagate a door's fade. Never walk via
// an exterior edge: otherwise every divider touching the floor perimeter joins
// one enormous group, including unrelated walls across an open living space.
export function connectedDividerGroups(mesh){
  const parent=mesh.edges.map((_,i)=>i),nodes=new Map(),tolerance=.5;
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  mesh.edges.forEach((edge,index)=>{
    if(edge.exterior)return;
    for(const point of [edge.a,edge.b]){
      const x=Math.floor(point.x/tolerance),y=Math.floor(point.y/tolerance);
      for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)for(const other of nodes.get(`${x+dx}:${y+dy}`)||[]){
        if(Math.hypot(point.x-other.point.x,point.y-other.point.y)<=tolerance)parent[root(index)]=root(other.index);
      }
      const key=`${x}:${y}`;if(!nodes.has(key))nodes.set(key,[]);nodes.get(key).push({point,index});
    }
  });
  const groups=new Map();
  mesh.edges.forEach((edge,index)=>{
    if(edge.exterior)return;
    const key=root(index);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(index);
  });
  return [...groups.values()].map(indices=>{
    const selected=new Set(indices),edges=indices.map(i=>mesh.projectedEdges[i]);
    const points=indices.flatMap(i=>[mesh.edges[i].a,mesh.edges[i].b]);
    const key=[...new Set(edges.map(e=>e.wallId))].sort().join('|')+`:${Math.min(...points.map(p=>p.x))}:${Math.min(...points.map(p=>p.y))}`;
    return {key,indices,edges,open:mesh.openings.some(o=>o.type==='door'&&o.open&&selected.has(o.wallIndex))};
  });
}

export function openDoorDividerEdges(mesh){
  return connectedDividerGroups(mesh).filter(group=>group.open).flatMap(group=>group.edges);
}
