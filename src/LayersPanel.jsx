import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Armchair,ArrowDown,ArrowUp,GripVertical,LockKeyhole,X} from 'lucide-react';
import {SketchFrame} from './SketchFrame.jsx';
import {LayersIcon} from './LayersIcon.jsx';
import {TopDownFurniture} from './TopDown.jsx';
import {StairArt} from './Stairs.jsx';
import {STAIR_TYPES} from './stairs.js';
import {CATALOG} from './model.js';
import {emptySelection,selectionBounds} from './editor.js';
import {orderedObjects} from './layers.js';
import {furnitureAngle} from './furnitureGeometry.js';

export function DrawerSwitcher({current,onChange}){
  return <nav className="drawer-switcher" aria-label="Editor panel">
    <button type="button" aria-pressed={current==='furnish'} aria-controls="furnish-drawer" onClick={()=>onChange('furnish')}><Armchair size={16}/>Furnish</button>
    <button type="button" aria-pressed={current==='layers'} aria-controls="layers-drawer" onClick={()=>onChange('layers')}><LayersIcon size={17}/>Layers</button>
  </nav>;
}

function entryBounds(home,entry){
  return selectionBounds(home,{...emptySelection(),[entry.kind==='stair'?'stairs':'items']:[entry.object.id]},'decorate');
}

function LayerPreview({entry,home,bounds}){
  if(entry.kind==='walls')return <span className="layer-wall-preview" aria-hidden="true"><span/></span>;
  if(!bounds)return <LayersIcon/>;
  const {object,kind}=entry,angle=kind==='stair'?object.rotation||0:furnitureAngle(object);
  return <svg className="layer-preview" viewBox={`${bounds.x} ${bounds.y} ${bounds.width} ${bounds.height}`} aria-hidden="true" focusable="false">
    <g transform={`translate(${object.x} ${object.y}) rotate(${angle}) scale(${object.scale||1})`} opacity={object.opacity??1}>
      {kind==='stair'?<StairArt stair={object} decorated/>:<g transform={`scale(${object.flipped?-1:1} 1)`}><TopDownFurniture item={object} type={object.type} finish={object.finish} custom={home.custom?.find(c=>c.id===object.type)}/></g>}
    </g>
  </svg>;
}

export function LayersPanel({home,level,open,onClose,onPanelChange,selectedIds,onSelect,onMove,canEdit,canBuild}){
  const [filter,setFilter]=useState('all'),[grabbed,setGrabbed]=useState(null),[drop,setDrop]=useState(null),[announcement,setAnnouncement]=useState(''),[retainContent,setRetainContent]=useState(open);
  const listRef=useRef(null),drag=useRef(null),frame=useRef(null);
  const selected=new Set(selectedIds),selectionKey=selectedIds.join('|');
  // Keep the outgoing rows during the slide, but don't render hundreds of
  // furniture meshes in a closed drawer while somebody edits on their phone.
  useEffect(()=>{
    if(open){setRetainContent(true);return;}
    const timer=setTimeout(()=>setRetainContent(false),480);
    return()=>clearTimeout(timer);
  },[open]);
  const entries=useMemo(()=>!open&&!retainContent?[]:orderedObjects(home,{includeWalls:true}).reverse().map(entry=>{
    const meta=entry.kind==='item'?(CATALOG.find(c=>c.type===entry.object.type)||home.custom?.find(c=>c.id===entry.object.type)):null;
    return {...entry,name:entry.kind==='walls'?'Interior walls':entry.kind==='stair'?(STAIR_TYPES.find(s=>s.id===entry.object.kind)?.name||'Stairs'):meta?.name||'Custom piece',bounds:entry.kind==='walls'?null:entryBounds(home,entry)};
  }),[home,open,retainContent]);
  const overlaps=useMemo(()=>{
    const boxes=entries.filter(e=>selected.has(e.object.id)&&e.bounds).map(e=>e.bounds);
    return new Set(entries.filter(e=>e.bounds&&boxes.some(b=>e.bounds.x<b.x+b.width&&e.bounds.x+e.bounds.width>b.x&&e.bounds.y<b.y+b.height&&e.bounds.y+e.bounds.height>b.y)).map(e=>e.object.id));
  },[entries,selectionKey]);
  const rows=entries.filter(e=>filter==='all'||e.kind==='walls'||overlaps.has(e.object.id));
  const canMove=entry=>entry.kind!=='walls'&&canEdit&&(entry.kind!=='stair'||canBuild)&&!entry.object.locked;
  const cancelDrag=()=>{cancelAnimationFrame(frame.current);drag.current=null;setGrabbed(null);setDrop(null);};
  useEffect(()=>{cancelDrag();if(!open)setAnnouncement('');return()=>cancelAnimationFrame(frame.current);},[open,level]);
  useEffect(()=>{if(!selectedIds.length)setFilter('all');},[selectionKey]);
  useEffect(()=>{
    if(!grabbed)return;
    const key=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();cancelDrag();}};
    window.addEventListener('keydown',key,true);window.addEventListener('blur',cancelDrag);
    return()=>{window.removeEventListener('keydown',key,true);window.removeEventListener('blur',cancelDrag);};
  },[grabbed]);
  const move=(entry,target,placement)=>{
    if(!target||!canMove(entry))return;
    onMove(entry.object.id,target.object.id,placement);
    setAnnouncement(`${entry.name} moved ${placement} ${target.name}.`);
  };
  const locateDrop=()=>{
    const state=drag.current,list=listRef.current;
    if(!state?.active||!list)return;
    const element=document.elementFromPoint(state.clientX,state.clientY)?.closest('[data-layer-id]');
    let next=null;
    if(element&&list.contains(element)&&element.dataset.layerId!==state.entry.object.id){
      const rect=element.getBoundingClientRect();
      next={id:element.dataset.layerId,placement:state.clientY<rect.top+rect.height/2?'above':'below'};
    }
    if(next?.id!==state.target?.id||next?.placement!==state.target?.placement){state.target=next;setDrop(next);}
  };
  const autoScroll=()=>{
    const state=drag.current,list=listRef.current;
    if(!state?.active||!list)return;
    const rect=list.getBoundingClientRect(),inside=state.clientX>=rect.left&&state.clientX<=rect.right;
    const speed=!inside?0:state.clientY<rect.top+38?-Math.min(12,(rect.top+38-state.clientY)/3):state.clientY>rect.bottom-38?Math.min(12,(state.clientY-rect.bottom+38)/3):0;
    if(speed){list.scrollTop+=speed;locateDrop();}
    frame.current=requestAnimationFrame(autoScroll);
  };
  const startDrag=(e,entry)=>{
    if(!canMove(entry)||e.button!==0||!e.isPrimary)return;
    e.preventDefault();e.stopPropagation();onSelect(entry);
    drag.current={entry,pointerId:e.pointerId,x:e.clientX,y:e.clientY,clientX:e.clientX,clientY:e.clientY,active:false,target:null};
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const moveDrag=e=>{
    const state=drag.current;if(!state||state.pointerId!==e.pointerId)return;
    state.clientX=e.clientX;state.clientY=e.clientY;
    if(!state.active&&Math.hypot(e.clientX-state.x,e.clientY-state.y)>5){state.active=true;setGrabbed(state.entry.object.id);frame.current=requestAnimationFrame(autoScroll);}
    locateDrop();
  };
  const finishDrag=e=>{
    const state=drag.current;if(!state||state.pointerId!==e.pointerId)return;
    if(state.active&&state.target){
      const target=entries.find(entry=>entry.object.id===state.target.id);
      move(state.entry,target,state.target.placement);
    }
    cancelDrag();
  };
  return <aside id="layers-drawer" className={`library-panel layers-panel ${open?'is-open':''}`} aria-label={`Layers on Level ${level}`} aria-hidden={!open} inert={!open} onPointerDown={e=>e.stopPropagation()}>
    <SketchFrame/>
    <DrawerSwitcher current="layers" onChange={onPanelChange}/>
    <button type="button" className="icon-button close-library" aria-label="Close layers" onClick={onClose}><X size={19}/></button>
    <div className="layers-intro"><span className="eyebrow">LEVEL {level}</span><h2>Layers</h2><p>Front at the top, back at the bottom.<br/>Drag a handle or use the arrows to arrange.</p></div>
    <div className="layer-filters" role="group" aria-label="Show layers">
      <button type="button" aria-pressed={filter==='all'} onClick={()=>setFilter('all')}>All</button>
      <button type="button" aria-pressed={filter==='overlap'} disabled={!selectedIds.length} onClick={()=>setFilter('overlap')} aria-label={selectedIds.length?'Show pieces overlapping the selection':'Select a piece to see overlapping layers'}>Overlapping</button>
    </div>
    <div ref={listRef} className={`layers-list ${grabbed?'is-reordering':''}`} role="list" aria-label="Layer stacking order">
      {home.boundary.length>2&&<div className="layer-fixed" role="listitem"><LockKeyhole size={13}/><span>Outer walls <small>Sides & front · always above</small></span></div>}
      {rows.map((entry,index)=>{
        const {object,kind,name}=entry,active=selected.has(object.id),movable=canMove(entry);
        return <div key={object.id} role="listitem" data-layer-id={object.id} className={`layer-row ${active?'is-selected':''} ${kind==='walls'?'is-wall':''} ${grabbed===object.id?'is-grabbed':''} ${drop?.id===object.id?'drop-'+drop.placement:''}`}>
          {kind==='walls'?<span className="layer-handle-placeholder"><LockKeyhole size={14}/></span>:<button type="button" className="icon-button layer-drag-handle" aria-label={`Drag ${name} to reorder, or use up and down arrow keys`} disabled={!movable} onPointerDown={e=>startDrag(e,entry)} onPointerMove={moveDrag} onPointerUp={finishDrag} onPointerCancel={cancelDrag} onLostPointerCapture={cancelDrag} onKeyDown={e=>{
            if(!['ArrowUp','ArrowDown'].includes(e.key))return;
            e.preventDefault();e.stopPropagation();move(entry,rows[index+(e.key==='ArrowUp'?-1:1)],e.key==='ArrowUp'?'above':'below');
          }}><GripVertical size={17}/></button>}
          {kind==='walls'?<div className="layer-main"><LayerPreview entry={entry}/><span><strong>{name}</strong><small>Place pieces above or below</small></span></div>:<button type="button" className="layer-main" aria-label={`Select ${name}`} aria-pressed={active} onClick={()=>onSelect(entry)}><LayerPreview entry={entry} home={home} bounds={entry.bounds}/><span><strong>{name}</strong><small>{object.locked?'Locked':kind==='stair'&&!canBuild?'Build permission required':object.aboveInteriorWalls?'Above interior walls':'Furniture & decor'}</small></span>{object.locked&&<LockKeyhole size={12}/>}</button>}
          {kind!=='walls'&&<div className="layer-row-actions"><button type="button" className="icon-button" aria-label={`Move ${name} up one layer`} disabled={!movable||index===0} onClick={()=>move(entry,rows[index-1],'above')}><ArrowUp size={15}/></button><button type="button" className="icon-button" aria-label={`Move ${name} down one layer`} disabled={!movable||index===rows.length-1} onClick={()=>move(entry,rows[index+1],'below')}><ArrowDown size={15}/></button></div>}
        </div>;
      })}
      {!entries.some(e=>e.kind!=='walls')&&<p className="layers-empty">Your pieces will appear here as you furnish this floor.</p>}
      {home.boundary.length>2&&<div className="layer-fixed" role="listitem"><LockKeyhole size={13}/><span>Back wall & floor <small>Always behind your pieces</small></span></div>}
    </div>
    <p className="layers-footnote">{canEdit?'Move a piece across Interior walls to change which one sits in front.':'View only. Make an editable copy to arrange layers.'}</p>
    <span className="layers-announcement" role="status" aria-live="polite">{announcement}</span>
  </aside>;
}
