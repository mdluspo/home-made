// Interior walls form a movable boundary in decoration order. The outside
// back/side/front walls never enter this list and cannot be crossed by arrows.
const interiorLayer={kind:'walls',object:{id:'@interior-walls'}};
function withInteriorLayer(objects){
  const at=objects.findIndex(entry=>entry.object.aboveInteriorWalls);
  return [...objects.slice(0,at<0?objects.length:at),interiorLayer,...objects.slice(at<0?objects.length:at)];
}

// Creation always appends to the saved paint order, not just the legacy item
// array. Otherwise a new/duplicated piece can be hidden behind a divider.
export function appendTopObjects(home,{items=[],stairs=[]}={}){
  const addedItems=items.map(object=>({...object,aboveInteriorWalls:true}));
  const addedStairs=stairs.map(object=>({...object,aboveInteriorWalls:true}));
  if(!addedItems.length&&!addedStairs.length)return home;
  return {...home,items:[...home.items,...addedItems],
    ...(home.stairs||addedStairs.length?{stairs:[...(home.stairs||[]),...addedStairs]}:{}),
    objectOrder:[...orderedObjects(home).map(entry=>entry.object.id),...addedStairs.map(object=>object.id),...addedItems.map(object=>object.id)]};
}

function saveObjectOrder(home,all,local,scope){
  const wallAt=local.indexOf(interiorLayer);
  const reordered=local.flatMap((entry,index)=>{
    if(entry===interiorLayer)return [];
    const above=wallAt>=0&&index>wallAt;
    return wallAt>=0&&above!==!!entry.object.aboveInteriorWalls?[{...entry,object:{...entry.object,aboveInteriorWalls:above}}]:[entry];
  });
  let at=0;
  const order=all.map(e=>!scope||scope.has(e.object.id)?reordered[at++]:e);
  const changed=new Map(order.filter(e=>e.kind==='stair').map(e=>[e.object.id,e.object]));
  return {...home,objectOrder:order.map(e=>e.object.id),items:order.filter(e=>e.kind==='item').map(e=>e.object),...(home.stairs?{stairs:home.stairs.map(s=>changed.get(s.id)||s)}:{})};
}

// Exact placement for the Layers drawer. Unlike the quick toolbar arrows,
// this moves only to the requested row, including across the divider-wall row.
export function moveObjectLayer(home,id,targetId,placement,scopeIds,{includeWalls=false}={}){
  if(id===targetId||!['above','below'].includes(placement))return home;
  const scope=scopeIds?new Set(scopeIds):null,all=orderedObjects(home);
  const objects=all.filter(e=>!scope||scope.has(e.object.id));
  const local=includeWalls?withInteriorLayer(objects):objects;
  const from=local.findIndex(e=>e.object.id===id),target=local.find(e=>e.object.id===targetId);
  if(from<0||!target||local[from]===interiorLayer||local[from].object.locked)return home;
  const [entry]=local.splice(from,1),to=local.indexOf(target)+(placement==='above'?1:0);
  local.splice(to,0,entry);
  return saveObjectOrder(home,all,local,scope);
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
  if(includeWalls&&(direction==='forward'||direction==='backward')){
    const aboveInteriorWalls=direction==='forward';
    // Cross architecture immediately. Requiring one click per unrelated piece
    // made the normal arrows appear unable to lift furniture above a divider.
    if(objects.some(entry=>selected(entry)&&!!entry.object.aboveInteriorWalls!==aboveInteriorWalls)){
      const update=object=>chosen.has(object.id)&&(!scope||scope.has(object.id))&&!object.locked?{...object,aboveInteriorWalls}:object;
      return {...home,items:home.items.map(update),...(home.stairs?{stairs:home.stairs.map(update)}:{})};
    }
  }
  if(direction==='forward'){
    for(let i=local.length-2;i>=0;i--)if(selected(local[i])&&!selected(local[i+1]))[local[i],local[i+1]]=[local[i+1],local[i]];
  }else if(direction==='backward'){
    for(let i=1;i<local.length;i++)if(selected(local[i])&&!selected(local[i-1]))[local[i],local[i-1]]=[local[i-1],local[i]];
  }else return home;
  // Keep the legacy furniture array in paint order for older consumers, while
  // objectOrder also records where stairs sit relative to furniture/stickers.
  return saveObjectOrder(home,all,local,scope);
}
