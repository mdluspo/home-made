// Interior walls form a movable boundary in decoration order. The outside
// back/side/front walls never enter this list and cannot be crossed by arrows.
const interiorLayer={kind:'walls',object:{id:'@interior-walls'}};
function withInteriorLayer(objects){
  const at=objects.findIndex(entry=>entry.object.aboveInteriorWalls);
  return [...objects.slice(0,at<0?objects.length:at),interiorLayer,...objects.slice(at<0?objects.length:at)];
}
export function orderedObjects(home,{useLayers=true,includeWalls=false}={}){
  const objects=[...(home.stairs||[]).map(object=>({kind:'stair',object})),...home.items.map(object=>({kind:'item',object}))];
  if(!useLayers)return objects.sort((a,b)=>a.object.id.localeCompare(b.object.id));
  const saved=new Map((home.objectOrder||[]).map((id,index)=>[id,index]));
  const ordered=objects.map((entry,index)=>({...entry,index})).sort((a,b)=>Number(!!a.object.aboveInteriorWalls)-Number(!!b.object.aboveInteriorWalls)||(saved.get(a.object.id)??saved.size+a.index)-(saved.get(b.object.id)??saved.size+b.index));
  return includeWalls&&home.walls?.length?withInteriorLayer(ordered):ordered;
}

export function reorderObjects(home,ids,direction,scopeIds,{includeWalls=false}={}){
  const chosen=new Set(ids),scope=scopeIds?new Set(scopeIds):null;
  const all=orderedObjects(home),objects=all.filter(e=>!scope||scope.has(e.object.id)),local=includeWalls?withInteriorLayer(objects):objects;
  const selected=entry=>chosen.has(entry.object.id)&&!entry.object.locked;
  if(!local.some(selected))return home;
  if(direction==='forward'){
    for(let i=local.length-2;i>=0;i--)if(selected(local[i])&&!selected(local[i+1]))[local[i],local[i+1]]=[local[i+1],local[i]];
  }else if(direction==='backward'){
    for(let i=1;i<local.length;i++)if(selected(local[i])&&!selected(local[i-1]))[local[i],local[i-1]]=[local[i-1],local[i]];
  }else return home;
  const wallAt=local.indexOf(interiorLayer),reordered=local.flatMap((entry,index)=>{
    if(entry===interiorLayer)return [];
    const above=wallAt>=0&&index>wallAt;
    return wallAt>=0&&above!==!!entry.object.aboveInteriorWalls?[{...entry,object:{...entry.object,aboveInteriorWalls:above}}]:[entry];
  });
  let at=0;
  const order=all.map(e=>!scope||scope.has(e.object.id)?reordered[at++]:e);
  const changed=new Map(order.filter(e=>e.kind==='stair').map(e=>[e.object.id,e.object]));
  // Keep the legacy furniture array in paint order for older consumers, while
  // objectOrder also records where stairs sit relative to furniture/stickers.
  return {...home,objectOrder:order.map(e=>e.object.id),items:order.filter(e=>e.kind==='item').map(e=>e.object),...(home.stairs?{stairs:home.stairs.map(s=>changed.get(s.id)||s)}:{})};
}
