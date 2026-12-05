import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Armchair, ArrowDown, ArrowDownToLine, ArrowLeft, ArrowRight, ArrowUp, BookOpen, Check, CheckCheck, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, Coffee, Copy, DoorOpen, Download, Expand, Eye, FlipHorizontal2, Flower2, Grid2X2, Hammer, Hand, Heart, House, ImagePlus, Layers, Leaf as LeafIcon, Lightbulb, Link, LoaderCircle, LockKeyhole, Menu, MessageCircle, Minus, Moon, MousePointer2, Move, Paintbrush, Pencil, Plus, Redo2, RotateCcw, RotateCw, Save, Search, Send, Settings2, ShieldCheck, Sparkles, Sprout, Square, Sun, Trash2, Undo2, Upload, Users, Wallpaper, Wind, X } from 'lucide-react';
import { Character, Leaf } from './Art.jsx';
import { addDivider, addFloorSection, CATALOG, canTravel, cleanPoints, distanceToSegment, floorOutlines, getSections, homeSpawn, makeId, nextFloorLevel, planArea, PLAN_UNIT, pointInPolygon, rectangleFromPoints, smoothPath } from './model.js';
import { Dimension, FloorPlan, FloorEdgeTargets, PlanFurniture } from './FloorPlan.jsx';
import { Toolbox } from './Toolbox.jsx';
import { GameIcon } from './GameIcons.jsx';
import { SketchFrame, RulerMarks } from './SketchFrame.jsx';
import { FurnitureSelection, TopDownCharacter, TopDownFurniture, TopDownInteriorWalls, TopDownPreview, TopDownRoom, TopDownWallOverlay } from './TopDown.jsx';
import { FurnitureToolbar } from './FurnitureToolbar.jsx';
import {DrawerSwitcher,LayersPanel} from './LayersPanel.jsx';
import {ControlTooltips} from './ControlTooltips.jsx';
import {DimensionEditor} from './DimensionEditor.jsx';
import {FurnitureCard,StickerDialog} from './StickerDialog.jsx';
import {BuildPlans,BuildStairs,FloorStack,FloorSwitcher,FloorOverview,StairInspector} from './FloorViews.jsx';
import {floorAtPoint,floorHome,objectFloorLevel,stackLayers,stairTravel} from './floors.js';
import {CanvasBlueprints,BlueprintStairReferences,BlueprintToolbar} from './Blueprints.jsx';
import {changeBlueprintSource,makeBlueprint} from './blueprints.js';
import {appendTopObjects,moveObjectLayer,orderedObjects,reorderObjects} from './layers.js';
import {StairObject} from './Stairs.jsx';
import {LevelLabels} from './LevelLabels.jsx';
import {planAlignmentGuides,snapPlanPoint} from './planGrid.js';
import {adjacentDoors,doorSpacing,DOOR_PAIR_GAP,DOOR_WIDTH} from './doorways.js';
import { boxFromPoints, deleteSelection, emptySelection, mergeSelection, moveSelection, moveVertex, outlineCorners, resizeOutline, selectInBox, selectionBounds, selectionCount, setPlanMeasurement, setWallThickness, transformFurniture, withFloorContents } from './editor.js';
import './styles.css';
import './game.css';
import './interface.css';
import './cursors.css';
import {cursorStyles,gameCursor} from './cursors.js';
import {makeStickerCutout,exportStickerImage} from './stickerBackground.js';
import {createProjectLink,getProjectSharingStatus} from './projectFiles.js';
import {ShareCodeField} from './ShareCodeField.jsx';
import {requestCutout} from './cutoutRequest.js';
import {exteriorSegments} from './architecture.js';
import {Fence} from './Fence.jsx';
import {makeFence,fenceFitsFloor,fenceLength,MAX_FENCE_LENGTH} from './fences.js';
import './projects.css';
import {dividerControls,dividerPolylines} from './dividers.js';
import {advanceTouchGesture,createTouchGesture,queueTouchEdit,transformTouchView} from './touchGesture.js';
import {furnitureAngle} from './furnitureGeometry.js';
import './design.css';
import {ColorPicker} from './ColorPicker.jsx';

const CATEGORIES = [{ name: 'All pieces', icon: Grid2X2 }, { name: 'Furniture', icon: Armchair }, { name: 'Living room', icon: Armchair }, { name: 'Dining', icon: Coffee }, { name: 'Plants', icon: Sprout }, { name: 'Decor', icon: Flower2 }, { name: 'Lighting', icon: Lightbulb }, { name: 'Kitchen', icon: Coffee }, { name: 'Bedroom', icon: Moon }, { name: 'Bathroom', icon: House }, { name: 'Office', icon: BookOpen }, { name: 'Utility', icon: Settings2 }, { name: 'Entry', icon: House }];
const iconProps = { size: 19, strokeWidth: 1.7 };
const ellipsePath=(a,b)=>{const cx=(a.x+b.x)/2,cy=(a.y+b.y)/2,rx=Math.abs(a.x-b.x)/2,ry=Math.abs(a.y-b.y)/2;return `M${cx-rx},${cy}a${rx},${ry} 0 1 0 ${rx*2},0a${rx},${ry} 0 1 0 ${-rx*2},0Z`;};
function IconButton({ icon: Icon, title, active, className = '', ...props }) {
  return <button type="button" className={`icon-button ${active ? 'active' : ''} ${className}`} title={title} aria-label={title} {...props}><Icon {...iconProps}/></button>;
}
function Finishes({home,level,commit,canEdit}){
  const floorColors={oak:'#d8b98c',birch:'#e9d5ae',tile:'#bdc9ad',rose:'#c3a092'};
  return <div className="finish-book">
    <p className="panel-description">Customize the flooring and wall paint on Level {level}. Other levels and furniture stay unchanged.</p>
    <fieldset disabled={!canEdit}><legend>Flooring</legend><div className="floor-options">{[{id:'oak',name:'Warm oak',color:'#d4b58a'},{id:'birch',name:'Light birch',color:'#e8d6b5'},{id:'tile',name:'Sage tile',color:'#b5bfa5'},{id:'rose',name:'Rosewood',color:'#c3a99b'}].map(f=><button type="button" key={f.id} aria-pressed={home.floor===f.id} className={home.floor===f.id?'active':''} onClick={()=>commit(h=>({...h,floor:f.id,floorColor:undefined}))}><span className={`floor-swatch ${f.id}`} style={{backgroundColor:home.floor===f.id&&home.floorColor||f.color}}>{home.floor===f.id&&<Check size={18}/>}</span><span>{f.name}</span></button>)}</div><ColorPicker key={`floor-${level}`} label="Custom floor color" color={home.floorColor||floorColors[home.floor]} disabled={!canEdit} onChange={color=>commit(h=>({...h,floorColor:color}))}/>{home.floorColor&&<button type="button" className="text-button finish-reset" disabled={!canEdit} onClick={()=>commit(h=>({...h,floorColor:undefined}))}><RotateCcw size={13}/>Original floor color</button>}</fieldset>
    <fieldset disabled={!canEdit}><legend>Wall paint</legend><div className="wall-swatches">{['#e7e5cf','#d8dfc7','#d7dfdc','#e8d6c9','#e0d5df','#e9dfbb'].map(c=><button type="button" key={c} style={{background:c}} title={`Wall color ${c}`} aria-label={`Wall color ${c}`} aria-pressed={home.wallColor===c} className={home.wallColor===c?'active':''} onClick={()=>commit(h=>({...h,wallColor:c}))}>{home.wallColor===c&&<Check size={17}/>}</button>)}</div><ColorPicker key={`wall-${level}`} label="Custom wall color" color={home.wallColor} disabled={!canEdit} onChange={color=>commit(h=>({...h,wallColor:color}))}/></fieldset>
    {!canEdit&&<p className="panel-description">Make an editable copy to change these finishes.</p>}
  </div>;
}
function Modal({ title, eyebrow, children, onClose, wide }) {
  const ref = useRef(null);
  useEffect(() => {
    const previous = document.activeElement;
    const dialog = ref.current;
    dialog.focus();
    const key = e => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab') {
        const focusables = [...dialog.querySelectorAll('button,input,select,textarea,[tabindex="0"]')].filter(el => !el.disabled);
        const first = focusables[0], last = focusables.at(-1);
        if (e.shiftKey && (document.activeElement === first || document.activeElement === dialog)) { e.preventDefault(); last?.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
      }
    };
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('keydown', key); previous?.focus(); };
  }, [onClose]);
  return <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && onClose()}><section className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={title} tabIndex="-1" ref={ref}><SketchFrame/><IconButton className="modal-close" title="Close dialog" icon={X} onClick={onClose}/><div className="modal-flower"><Leaf/></div>{eyebrow && <span className="eyebrow">{eyebrow}</span>}<h2>{title}</h2>{children}</section></div>;
}

export default function App({workspace,notify,toast,setToast}) {
  const { home, projectId, profile, role, status, commit, undo, redo, history } = workspace;
  const [mode, setMode] = useState('build');
  const [activeLevel,setActiveLevel]=useState(1);
  const [floorOverview,setFloorOverview]=useState(false);
  const [draftFloor,setDraftFloor]=useState(null);
  const [page, setPage] = useState('home');
  const [category, setCategory] = useState('All pieces');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(null);
  const [selectedBlueprint,setSelectedBlueprint]=useState(null);
  const [measurementEdit,setMeasurementEdit]=useState(null);
  const [selectedWall, setSelectedWall] = useState(null);
  const [selection,setSelection]=useState(emptySelection);
  const [marquee,setMarquee]=useState(null);
  const [tool, setTool] = useState('select');
  const [outlineEditMode,setOutlineEditMode]=useState('resize');
  const [floorContext,setFloorContext]=useState(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelKind,setPanelKind]=useState('furnish');
  const openPanel=kind=>{setPanelKind(kind);setPanelOpen(true);};
  const furnishOpen=panelOpen&&panelKind==='furnish',layersOpen=panelOpen&&panelKind==='layers';
  const [shelf,setShelf]=useState('collection');
  const [menuOpen, setMenuOpen] = useState(false);
  const [{zoom,camera},setView]=useState({zoom:1,camera:{x:0,y:0}});
  const setZoom=useCallback(update=>setView(view=>({...view,zoom:typeof update==='function'?update(view.zoom):update})),[]);
  const setCamera=useCallback(update=>setView(view=>({...view,camera:typeof update==='function'?update(view.camera):update})),[]);
  const adjustZoom=useCallback(direction=>setZoom(z=>Math.max(.2,Math.min(3,Math.round((z+direction*.1)*10)/10))),[]);
  const [panning,setPanning]=useState(false);
  const [modal, setModal] = useState(null);
  const [position, setPosition] = useState({ x: 540, y: 575 });
  const [sitting, setSitting] = useState(false);
  const [preview, setPreview] = useState(null);
  const [draggedObjects,setDraggedObjects]=useState([]);
  const [stroke, setStroke] = useState([]);
  const [customTab, setCustomTab] = useState(false);
  const [inviteRole, setInviteRole] = useState('view');
  const [shareError,setShareError]=useState('');
  const [inviteLink, setInviteLink] = useState('');
  const inviteCode=inviteLink?new URLSearchParams(new URL(inviteLink).hash.slice(1)).get('s')||'':'';
  const [shareHosting,setShareHosting]=useState(null);
  const [shareProgress,setShareProgress]=useState('');
  const [shareCopied,setShareCopied]=useState('');
  const shareRequest=useRef(null);
  const [formName, setFormName] = useState('');
  const [profileColor, setProfileColor] = useState('#a2ad83');
  const [profileFace,setProfileFace]=useState('smile'),[profileAccessory,setProfileAccessory]=useState('none');
  const [cloudProvider,setCloudProvider]=useState(null);
  const [upload, setUpload] = useState(null);
  const [removeBg, setRemoveBg] = useState(true);
  const [cutoutStrength,setCutoutStrength]=useState(45),[cutoutBusy,setCutoutBusy]=useState(false);
  const [cutoutMethod,setCutoutMethod]=useState('ai'),[cutoutStatus,setCutoutStatus]=useState(''),[cutoutError,setCutoutError]=useState('');
  const cutoutReady=!!upload&&(upload.manual||upload.cloud||upload.processedMethod===cutoutMethod&&(cutoutMethod!=='quick'||upload.processedStrength===cutoutStrength));
  useEffect(()=>{
    if(modal!=='upload'||!upload?.original||!removeBg||upload?.cloud||upload?.manual){setCutoutBusy(false);return;}
    let cancelled=false;const controller=new AbortController();setCutoutBusy(true);setCutoutError('');
    const original=upload.original;
    const timer=setTimeout(async()=>{
      try{
        let processed;
        if(cutoutMethod==='ai'){
          if(cloudProvider){
            try{setCutoutStatus('Removing the background…');processed=(await requestCutout({method:'POST',signal:controller.signal,body:{image:original}})).src;}
            catch(error){if(controller.signal.aborted)throw error;}
          }
          if(!processed){
            const {makeAICutout}=await import('./aiCutout.js');
            processed=await makeAICutout(original,{signal:controller.signal,onProgress:text=>{if(!cancelled)setCutoutStatus(text);}});
          }
        }else{setCutoutStatus('Cleaning background edges…');processed=await makeStickerCutout(original,cutoutStrength);}
        if(!cancelled){setUpload(current=>current?.original===original?{...current,processed,processedStrength:cutoutStrength,processedMethod:cutoutMethod}:current);setCutoutStatus(cutoutMethod==='ai'?'Cutout ready. Use the brush to refine any missed areas.':'Quick cleanup ready. Use Erase and Restore for fine details.');}
      }catch(e){if(!cancelled&&e.name!=='AbortError'){setCutoutError('Background removal could not finish. Try again, choose Quick cleanup, or keep the original.');setCutoutStatus('');}}
      finally{if(!cancelled)setCutoutBusy(false);}
    },80);
    return()=>{cancelled=true;controller.abort();clearTimeout(timer);};
  },[modal,upload?.original,upload?.cloud,upload?.manual,removeBg,cutoutStrength,cutoutMethod,upload?.retry,cloudProvider]);
  const [editingStickerId, setEditingStickerId] = useState(null);
  const [editingStickerName, setEditingStickerName] = useState('');
  const [busy, setBusy] = useState(false);
  const svgRef = useRef(), groupRef = useRef(), workspaceRef = useRef(), fileRef = useRef();
  const dragging = useRef(null), drawing = useRef(null), polygonDraft = useRef([]), latestPoint = useRef(position), keys = useRef(new Set()), latest = useRef({ home, mode, page });
  const touchGesture = useRef(createTouchGesture()), touchEditSnapshot = useRef(null), suppressTouchClick = useRef(false);
  const marqueeRef=useRef(null);
  const cameraDrag=useRef(null),suppressContextUntil=useRef(0);
  const doorPress=useRef(null);
  const visibleHome=preview?.home||home;
  const floorLayers=useMemo(()=>stackLayers(visibleHome,activeLevel),[visibleHome,activeLevel]);
  const activeHome=useMemo(()=>floorHome(visibleHome,draftFloor?null:floorLayers.active),[visibleHome,floorLayers.active,draftFloor]);
  const floorShift=mode==='build'?{x:0,y:0}:floorLayers.offset;
  latest.current = { home:activeHome, fullHome:home, activeLevel, mode, page }; latestPoint.current = position;
  useEffect(()=>{
    if(draftFloor){if(floorLayers.floors.some(f=>f.level===activeLevel))setDraftFloor(null);return;}
    if(floorLayers.active&&floorLayers.active.level!==activeLevel)setActiveLevel(floorLayers.active.level);
  },[floorLayers,activeLevel,draftFloor]);
  const editable = ['owner', 'builder', 'decorator'].includes(role);
  const buildable = ['owner', 'builder'].includes(role);
  useEffect(()=>{setMeasurementEdit(null);},[mode,projectId,camera,zoom]);
  useEffect(()=>{
    if(selectedBlueprint&&(mode!=='build'||selected||selectedWall||selectionCount(selection)>0||!(home.blueprints||[]).some(b=>b.id===selectedBlueprint)))setSelectedBlueprint(null);
  },[selectedBlueprint,mode,selected,selectedWall,selection,home.blueprints]);
  const selectedItem = home.items.find(i => i.id === selected);
  const selectedMeta = selectedItem && (CATALOG.find(i => i.type === selectedItem.type) || home.custom.find(i => i.id === selectedItem.type));
  const displayItems = [...(customTab ? [] : CATALOG), ...((customTab || page === 'stickers') ? home.custom.map(i => ({ ...i, type: i.id, category: 'My stickers' })) : [])].filter(i => (customTab || category === 'All pieces' || i.category === category) && i.name.toLowerCase().includes(query.toLowerCase()));
  const libraryItems=(shelf==='stickers'?home.custom.map(i=>({...i,type:i.id})):CATALOG).filter(i=>(shelf==='stickers'||category==='All pieces'||i.category===category)&&i.name.toLowerCase().includes(query.toLowerCase()));
  const closeModal = useCallback(() => {
    if(shareRequest.current){shareRequest.current.abort();shareRequest.current=null;setBusy(false);}
    setShareProgress('');setModal(null);
  }, []);
  useEffect(()=>{
    if(modal!=='invite')return;
    const controller=new AbortController();setShareHosting(null);
    getProjectSharingStatus({signal:controller.signal}).then(value=>{if(!controller.signal.aborted)setShareHosting(value);}).catch(()=>{});
    return()=>controller.abort();
  },[modal]);
  useEffect(()=>()=>{shareRequest.current?.abort();},[]);
  useEffect(()=>{if(!shareCopied)return;const timer=setTimeout(()=>setShareCopied(''),2000);return()=>clearTimeout(timer);},[shareCopied]);
  useEffect(()=>{if(!floorContext)return;const close=e=>{if(!e.target.closest('.floor-context-menu'))setFloorContext(null);};document.addEventListener('pointerdown',close);return()=>document.removeEventListener('pointerdown',close);},[floorContext]);

  useEffect(() => { setTool('select');setSelected(null);setSelectedBlueprint(null); setSelectedWall(null);setSelection(emptySelection()); setPosition(homeSpawn(home));setCamera({x:0,y:0}); }, [projectId]);
  const cancelCanvasEdit=()=>{
    doorPress.current=null;
    dragging.current=null;drawing.current=null;marqueeRef.current=null;
    setDraggedObjects([]);setPreview(null);setMarquee(null);
    const snapshot=touchEditSnapshot.current;
    polygonDraft.current=snapshot?.polygonDraft||[];setStroke(snapshot?.stroke||[]);
    if(snapshot){setSelected(snapshot.selected);setSelectedWall(snapshot.selectedWall);setSelectedBlueprint(snapshot.selectedBlueprint);setSelection(snapshot.selection);setActiveLevel(snapshot.activeLevel);setMeasurementEdit(null);setPosition(snapshot.position);latestPoint.current=snapshot.position;setSitting(snapshot.sitting);}
    touchEditSnapshot.current=null;
  };
  useEffect(()=>{const clear=()=>{
    if(touchGesture.current.pointers.length)suppressTouchClick.current=true;
    touchGesture.current=createTouchGesture();cameraDrag.current=null;setPanning(false);cancelCanvasEdit();
  };window.addEventListener('blur',clear);return()=>window.removeEventListener('blur',clear);},[]);
  useEffect(()=>{
    touchGesture.current=createTouchGesture();touchEditSnapshot.current=null;suppressTouchClick.current=false;
    cameraDrag.current=null;doorPress.current=null;dragging.current=null;drawing.current=null;marqueeRef.current=null;
    setPanning(false);setDraggedObjects([]);setPreview(null);setMarquee(null);polygonDraft.current=[];setStroke([]);
  },[projectId,mode,page]);
  useEffect(() => { if (role === 'viewer') setMode('decorate'); }, [role]);
  const modifyItem = useCallback((id, values) => commit(h => ({ ...h, items: h.items.map(i => i.id === id ? { ...i, ...values } : i) })), [commit]);
  const removeSelected = useCallback(() => {
    if (!editable) return;
    if(selectedBlueprint){if(buildable)commit(h=>({...h,blueprints:(h.blueprints||[]).filter(b=>b.id!==selectedBlueprint)}));setSelectedBlueprint(null);return;}
    if(selectionCount(selection)>0){commit(h=>deleteSelection(h,selection));setSelection(emptySelection());setSelectedWall(null);setSelected(null);return;}
    if(!selectedItem||selectedItem.locked)return;
    commit(h => ({ ...h, items: h.items.filter(i => i.id !== selectedItem.id) })); setSelected(null);
  }, [editable,buildable,selectedBlueprint,selectedItem,selection,commit]);
  const duplicate = useCallback(() => {
    if(!editable)return;
    const ids=selection.items.length?selection.items:selected?[selected]:[];
    const originals=home.items.filter(item=>ids.includes(item.id));
    const stairOriginals=buildable?(home.stairs||[]).filter(stair=>selection.stairs?.includes(stair.id)):[];
    if(!originals.length&&!stairOriginals.length)return;
    if(home.items.length+originals.length>300||(home.stairs||[]).length+stairOriginals.length>100)return notify('Make room for another piece before duplicating.');
    const copy=object=>({...object,id:makeId(),x:object.x+30,y:object.y+18,level:objectFloorLevel(home,object),locked:false});
    const items=originals.map(copy),stairs=stairOriginals.map(copy);
    commit(h=>appendTopObjects(h,{items,stairs}));
    setSelection({...emptySelection(),items:items.map(item=>item.id),stairs:stairs.map(stair=>stair.id)});
    setSelected(items.length===1&&!stairs.length?items[0].id:null);
  }, [selected,selection,home,editable,buildable,commit,notify]);
  const changeMode = next => {
    if (next === 'build' && !buildable) return notify('Make an editable copy to change this project.');
    if (next === 'decorate' && !editable) return notify('Make an editable copy to change this project.');
    if(next!=='build'&&activeHome.boundary.length<3) return notify('Draw your home’s outline first. Start with a rectangle or a custom shape.');
    setMode(next); setTool('select'); setSelected(null); setSelectedWall(null);setSelection(emptySelection()); setSitting(false); setPage('home');setPanelOpen(false);setMenuOpen(false);polygonDraft.current=[];setStroke([]);
    if(next!==mode&&floorLayers.active){
      const f=floorLayers.active,shift=next==='build'?{x:0,y:0}:floorLayers.offset;
      setCamera({x:(540-f.x-shift.x-f.width/2)*zoom,y:(385-f.y-shift.y-f.height/2)*zoom});
    }
  };
  const pointFromEvent = (e,raw=false) => {
    const p = svgRef.current.createSVGPoint(); p.x = e.clientX; p.y = e.clientY;
    const ctm = groupRef.current?.getScreenCTM();
    const point = ctm ? p.matrixTransform(ctm.inverse()) : { x: 540, y: 385 };
    return point;
  };
  const addItem = (type, point) => {
    if (!editable) return notify('Make an editable copy to add a piece.');
    if(activeHome.boundary.length<3)return notify('Build a space for your things first. Draw your home’s outline in Build mode.');
    if (home.items.length >= 300) return notify('Your home is full of lovely things. Remove a piece to make room.');
    if(type==='fence'){
      polygonDraft.current=[];setStroke([]);setPreview(null);setSelected(null);setSelection(emptySelection());setMode('decorate');setPage('home');setTool('fence');setPanelOpen(false);
      notify('Click each fence corner. Double-click or press Enter to finish. Escape cancels.');return;
    }
    const spawn=homeSpawn(activeHome);
    const item = { id: makeId(), type, x: point?.x ?? spawn.x, y: point?.y ?? spawn.y, scale: 1, rotation: 0, level:(point&&mode==='build'?floorAtPoint(home,point):floorLayers.active)?.level||activeLevel };
    commit(h=>appendTopObjects(h,{items:[item]}));
    setSelected(item.id);setSelection({...emptySelection(),items:[item.id]}); setMode('decorate'); setPage('home'); setTool('select');
  };
  const finishFence=()=>{
    const points=polygonDraft.current;if(points.length<2)return;
    const fence=makeFence(points,activeLevel);if(!fence)return;
    commit(h=>appendTopObjects(h,{items:[fence]}));polygonDraft.current=[];setStroke([]);setSelected(fence.id);setSelection({...emptySelection(),items:[fence.id]});setTool('select');
  };
  const snapPoint = p => {
    // Exact existing wall lines take priority within a small screen-space
    // margin; otherwise use the fine grid, not a distant corner magnet.
    return snapPlanPoint(p,{guides:planAlignmentGuides(activeHome),tolerance:3/zoom});
  };
  const nearestWall = (p,excludeWallId=null) => {
    let best = { point: p, dist: Infinity };
    const source=mode==='build'?home:activeHome;
    for (const path of [...exteriorSegments(source).map(({a,b})=>[a,b]),...source.walls.filter(w=>w.id!==excludeWallId).flatMap(dividerPolylines)]) {
      for (let i = 1; i < path.length; i++) {
        const a = path[i-1], b = path[i], dx = b.x-a.x, dy = b.y-a.y;
        const t = Math.max(0, Math.min(1, ((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy || 1)));
        const q = { x: a.x+t*dx, y: a.y+t*dy };
        const dist = Math.hypot(q.x-p.x,q.y-p.y);
        if (dist < best.dist) best = { point: q, dist, angle: Math.atan2(dy,dx)*180/Math.PI, length: Math.hypot(dx,dy), along: t*Math.hypot(dx,dy) };
      }
    }
    return best;
  };
  const cameraPoint=e=>{
    const p=svgRef.current.createSVGPoint();p.x=e.clientX;p.y=e.clientY;
    return p.matrixTransform(svgRef.current.getScreenCTM().inverse());
  };
  const onCameraDown=e=>{
    if(e.button!==2||dragging.current||drawing.current||marqueeRef.current)return;
    e.preventDefault();e.stopPropagation();setFloorContext(null);
    cameraDrag.current={start:cameraPoint(e),screen:{x:e.clientX,y:e.clientY},camera,moved:false,pointerId:e.pointerId};
    setPanning(true);e.currentTarget.setPointerCapture(e.pointerId);
  };
  const updateCanvasTouch=(e,phase)=>{
    const point=cameraPoint(e);
    const result=advanceTouchGesture(touchGesture.current,phase,{pointerId:e.pointerId,x:point.x,y:point.y});
    touchGesture.current=result.gesture;
    if(result.startedPan){
      cancelCanvasEdit();cameraDrag.current=null;setFloorContext(null);suppressTouchClick.current=true;
    }
    if(result.transform)setView(current=>transformTouchView(current,result.transform));
    if(result.suppressEdit){
      e.preventDefault();e.stopPropagation();setPanning(result.panning);suppressContextUntil.current=performance.now()+400;
    }
    for(const edit of result.edits)commit(edit);
    return result;
  };
  const onCanvasDownCapture=e=>{
    if(e.pointerType==='touch'){
      if(!touchGesture.current.pointers.length){
        suppressTouchClick.current=false;
        touchEditSnapshot.current={selected,selectedWall,selectedBlueprint,selection,activeLevel,position,sitting,polygonDraft:[...polygonDraft.current],stroke:[...stroke]};
      }
      // Capture at the canvas before an object can stop propagation. All later
      // contacts, even on furniture/handles, belong to this same gesture.
      e.preventDefault();svgRef.current.setPointerCapture(e.pointerId);
      if(updateCanvasTouch(e,'down').suppressEdit)return;
    }else if(!touchGesture.current.pointers.length)suppressTouchClick.current=false;
    if(mode==='decorate'&&tool==='fence'&&e.button===0)onSceneDown(e);else onCameraDown(e);
  };
  const commitCanvasChange=(e,update)=>{
    if(e.pointerType==='touch')touchGesture.current=queueTouchEdit(touchGesture.current,update);
    else commit(update);
  };
  const onSceneCancel=e=>{
    if(e.pointerType==='touch'){
      if(!touchGesture.current.pointers.some(p=>p.pointerId===e.pointerId))return;
      updateCanvasTouch(e,'cancel');suppressTouchClick.current=true;
      if(touchEditSnapshot.current)cancelCanvasEdit();
      return;
    }
    cameraDrag.current=null;setPanning(false);cancelCanvasEdit();
  };
  const suppressCanvasClick=e=>{
    if(suppressTouchClick.current||touchGesture.current.suppressed){e.preventDefault();e.stopPropagation();}
  };
  const onSceneDown = e => {
    if (e.button !== 0) return;
    setSelectedBlueprint(null);
    const p = pointFromEvent(e);
    if (mode === 'explore') {
      if (canTravel(position,p, activeHome)) { setPosition(p); latestPoint.current=p;  setSitting(false); }
      return;
    }
    if(mode==='decorate'&&tool==='fence'&&editable){
      e.preventDefault();e.stopPropagation();
      const point={x:Math.round(p.x/10)*10,y:Math.round(p.y/10)*10},draft=polygonDraft.current;
      if(draft.length&&Math.hypot(point.x-draft.at(-1).x,point.y-draft.at(-1).y)<3)return;
      if(!fenceFitsFloor(draft.length?[draft.at(-1),point]:[point],activeHome))return notify('Keep each fence segment on this floor.');
      if(draft.length>=200||fenceLength([...draft,point])>MAX_FENCE_LENGTH)return notify('Finish this fence before starting another.');
      polygonDraft.current=[...draft,point];setStroke([...polygonDraft.current]);return;
    }
    if(mode==='build'&&tool==='polygon'&&buildable){
      const point=snapPoint(p),draft=polygonDraft.current;
      if(draft.length>=3&&Math.hypot(point.x-draft[0].x,point.y-draft[0].y)<22){commitCanvasChange(e,h=>addFloorSection(h,[...draft],'polygon',draftFloor));polygonDraft.current=[];setStroke([]);return;}
      polygonDraft.current=[...draft,point];setStroke([...polygonDraft.current]);return;
    }
    if (mode === 'build' && ['rectangle', 'ellipse', 'balcony', 'wall', 'freeform', 'boundary'].includes(tool) && buildable) {
      const point = ['wall','freeform','rectangle','ellipse','balcony'].includes(tool) ? snapPoint(p) : p;
      drawing.current = [point]; setStroke([point]); e.currentTarget.setPointerCapture(e.pointerId); setSelected(null); return;
    }
    if (mode === 'build' && ['door', 'window'].includes(tool) && buildable) {
      const nearest = nearestWall(p);
      if (nearest.dist > 65) return notify('Place your ' + tool + ' a little closer to a wall.');
      if (nearest.length < 42 || nearest.along < 21 || nearest.length - nearest.along < 21) return notify('Leave a little space at the end of the wall so the whole ' + tool + ' stays inside your home.');
      const candidate={type:tool,...nearest.point,angle:nearest.angle,level:floorAtPoint(home,nearest.point)?.level};
      if(tool==='door'){
        if(home.openings.some(o=>{const distance=doorSpacing(o,candidate);return distance!==null&&distance<DOOR_WIDTH-DOOR_PAIR_GAP;}))return notify('That door is already occupied. Move it a little farther away.');
        const neighbors=home.openings.filter(o=>adjacentDoors(o,candidate));
        if(neighbors.some(o=>home.openings.some(other=>other.id!==o.id&&adjacentDoors(o,other))))return notify('A doorway can have at most two doors side by side.');
      }
      commitCanvasChange(e,h => ({ ...h, openings: [...h.openings, { id: makeId(), ...candidate, open: false }] })); return;
    }
    if (mode === 'build' && tool.startsWith('stairs') && buildable) {
      const floor=floorAtPoint(home,p);
      if (!floor) return notify('Place the stairs inside a floor plan.');
      const kind=tool==='stairs'?'straight':tool.slice(7);
      const stair={id:makeId(),kind,x:p.x,y:p.y,rotation:0,scale:1,level:floor.level,toLevel:floorLayers.floors.find(f=>f.level>floor.level)?.level||nextFloorLevel(home)};
      commitCanvasChange(e,h=>appendTopObjects(h,{stairs:[stair]}));
      return;
    }
    if(tool==='select'&&editable){
      const raw=pointFromEvent(e,true);
      marqueeRef.current={start:raw,end:raw,base:e.shiftKey?selection:emptySelection()};setMarquee(marqueeRef.current);
      e.currentTarget.setPointerCapture(e.pointerId);
      if(!e.shiftKey){setSelection(emptySelection());setSelected(null);setSelectedWall(null);}
    }
  };
  const onSceneMove = e => {
    if(doorPress.current&&Math.hypot(e.clientX-doorPress.current.x,e.clientY-doorPress.current.y)>8)doorPress.current=null;
    if(e.pointerType==='touch'&&updateCanvasTouch(e,'move').suppressEdit)return;
    if(cameraDrag.current){
      const d=cameraDrag.current,p=cameraPoint(e);
      if(e.pointerId!==d.pointerId)return;
      if(Math.hypot(e.clientX-d.screen.x,e.clientY-d.screen.y)>4)d.moved=true;
      setCamera({x:d.camera.x+p.x-d.start.x,y:d.camera.y+p.y-d.start.y});return;
    }
    const p = pointFromEvent(e);
    if(mode==='decorate'&&tool==='fence'&&polygonDraft.current.length){setStroke([...polygonDraft.current,{x:Math.round(p.x/10)*10,y:Math.round(p.y/10)*10}]);return;}
    if(marqueeRef.current){marqueeRef.current={...marqueeRef.current,end:pointFromEvent(e,true)};setMarquee(marqueeRef.current);return;}
    if(mode==='build'&&tool==='polygon'&&polygonDraft.current.length)setStroke([...polygonDraft.current,snapPoint(p)]);
    if (dragging.current) {
      const d = dragging.current;
      if(d.screenStart&&!d.moved){
        if(Math.hypot(e.clientX-d.screenStart.x,e.clientY-d.screenStart.y)<4)return;
        d.moved=true;
      }
      if(d.blueprintId){
        d.result={home:{...d.home,blueprints:d.home.blueprints.map(b=>b.id===d.blueprintId?{...b,x:b.x+p.x-d.start.x,y:b.y+p.y-d.start.y}:b)}};
        setPreview(d.result);
      }else if(d.outlineResize!==undefined){
        const target={x:p.x-d.handleOffset.x,y:p.y-d.handleOffset.y};
        if(e.ctrlKey)Object.assign(target,snapPlanPoint(target));
        d.result={home:resizeOutline(d.home,d.outlineResize,target,{proportional:d.proportional||e.shiftKey,sectionId:d.sectionId,sectionIds:d.sectionIds,control:d.control})};setPreview(d.result);
      }else if(d.group){
        const delta={x:p.x-d.start.x,y:p.y-d.start.y};
        if(mode==='build'&&!e.altKey&&d.selection.walls.length&&!d.selection.boundary&&!d.selection.sections?.length&&!d.selection.items.length&&!d.selection.stairs?.length&&!d.selection.openings.length){
          const anchor=d.home.walls.find(w=>d.selection.walls.includes(w.id))?.points[0];
          if(anchor){const target=snapPlanPoint({x:anchor.x+delta.x,y:anchor.y+delta.y},{guides:planAlignmentGuides(d.home,d.selection.walls),tolerance:3/zoom});delta.x=target.x-anchor.x;delta.y=target.y-anchor.y;}
        }
        d.result={home:moveSelection(d.home,d.selection,delta)};
        setPreview(d.result);
      }else if (d.wallId) {
        const rawTarget=d.vertexOffset?{x:p.x-d.vertexOffset.x,y:p.y-d.vertexOffset.y}:p;
        const target=d.vertexOffset||d.curveMiddle?rawTarget:snapPoint(p);
        d.result={home:moveVertex(d.home,d.wallId,d.handle,target,{snap:!e.altKey,straighten:e.shiftKey,tolerance:7/zoom})};setPreview(d.result);
      } else if (d.resize) {
        d.result={ id: d.id, scale: Math.max(.2,Math.min(3, Math.hypot(p.x-d.center.x,p.y-d.center.y)/d.distance*d.scale)) };setPreview(d.result);
      } else {d.result={ id: d.id, x: p.x-d.offset.x, y:p.y-d.offset.y };setPreview(d.result);}
    }
    if (drawing.current) {
      if (['wall','freeform','rectangle','ellipse','balcony'].includes(tool)) {
        const a=drawing.current[0],b={...snapPoint(p)};
        if(tool==='wall'||tool==='freeform'){
          const dx=Math.abs(a.x-p.x),dy=Math.abs(a.y-p.y);
          if(e.shiftKey||Math.min(dx,dy)<7/zoom){if(dx<=dy)b.x=a.x;else b.y=a.y;}
        }
        drawing.current = [a,b];
      }
      else drawing.current.push({ x:p.x, y:p.y });
      setStroke([...drawing.current]);
    }
  };
  const onSceneUp = e => {
    if(e.pointerType==='touch'){
      if(updateCanvasTouch(e,'up').suppressEdit)return;
      touchEditSnapshot.current=null;
    }
    const pressed=doorPress.current;doorPress.current=null;
    if(pressed&&e.pointerId===pressed.pointerId&&Math.hypot(e.clientX-pressed.x,e.clientY-pressed.y)<=8){
      workspace.toggleDoor(pressed.opening.doorIds||pressed.opening.id);return;
    }
    if(cameraDrag.current){
      if(e.pointerId!==cameraDrag.current.pointerId)return;
      const d=cameraDrag.current;cameraDrag.current=null;setPanning(false);suppressContextUntil.current=performance.now()+400;
      if(svgRef.current.hasPointerCapture(d.pointerId))svgRef.current.releasePointerCapture(d.pointerId);
      if(!d.moved)onFloorContext(e);return;
    }
    if(marqueeRef.current){
      const m=marqueeRef.current,rect=boxFromPoints(m.start,m.end);
      const next=rect.width>3||rect.height>3?mergeSelection(m.base,selectInBox(mode==='build'?visibleHome:activeHome,rect,mode)):m.base;
      setSelection(next);setSelected(next.items.length===1&&!next.boundary&&!next.walls.length&&!next.sections.length?next.items[0]:null);setSelectedWall(next.sections.length===1?`section:${next.sections[0]}`:next.boundary&&!next.walls.length?'boundary':next.walls.length===1&&selectionCount(next)===1?next.walls[0]:null);
      marqueeRef.current=null;setMarquee(null);return;
    }
    if((tool==='polygon'||tool==='fence')&&polygonDraft.current.length)return;
    const result=dragging.current?.result;
    if (dragging.current && result) {
      if(result.home){
        commit(result.home);
        const sectionIds=dragging.current.selection?.sections||dragging.current.sectionIds||(dragging.current.sectionId?[dragging.current.sectionId]:[]);
        const level=sectionIds.length===1?result.home.sections?.find(section=>section.id===sectionIds[0])?.level:null;
        if(level!=null)setActiveLevel(level);
      }
      else { const {id,...values}=result; modifyItem(id,values); }
    }
    if (drawing.current?.length > 1) {
      const points = cleanPoints(drawing.current, tool === 'wall'||tool==='freeform');
      if(['rectangle','ellipse','balcony'].includes(tool)){
        let boundary=rectangleFromPoints(points[0],points.at(-1));
        if(tool==='ellipse'){const a=boundary[0],b=boundary[2],cx=(a.x+b.x)/2,cy=(a.y+b.y)/2;boundary=Array.from({length:64},(_,i)=>({x:cx+(b.x-a.x)/2*Math.cos(i/64*Math.PI*2),y:cy+(b.y-a.y)/2*Math.sin(i/64*Math.PI*2)}));}
        if(planArea(boundary)>=1){commit(h=>addFloorSection(h,boundary,tool==='balcony'?'rectangle':tool,draftFloor,{open:tool==='balcony'}));}
      } else if (tool === 'boundary') {
        if (points.length > 3 && Math.abs(points.reduce((sum,p,i)=>{const n=points[(i+1)%points.length];return sum+p.x*n.y-n.x*p.y;},0)) > 5000) {
          commit(h=>addFloorSection(h,points,'freeform',draftFloor)); notify('A little place, in a shape all your own.');
        } else notify('Draw a larger, closed shape for your home.');
      } else if (Math.hypot(points[0].x-points.at(-1).x,points[0].y-points.at(-1).y)>12 || points.length>4) {
        const id=makeId(),curved=tool==='freeform',a=points[0],b=points.at(-1);
        const controls=curved?[a,{x:(a.x+b.x)/2,y:(a.y+b.y)/2},b]:points;
        commit(h=>addDivider(h,{id,points:controls,curved,...(curved?{curveMode:'three-point'}:{})}));
        if(curved){setTool('select');setSelectedWall(id);setSelection({...emptySelection(),walls:[id]});}
      }
    }
    dragging.current=null; drawing.current=null; setPreview(null); setStroke([]);setDraggedObjects([]);
  };
  const startGroupDrag=(e,next=selection)=>{
    if(e.button!==0||tool!=='select'||mode==='explore'||!editable)return;
    next=withFloorContents(home,next);
    e.stopPropagation();setSelection(next);setPreview(null);
    setDraggedObjects([...next.items,...(next.stairs||[])]);
    if(mode==='build'){const floor=floorAtPoint(home,pointFromEvent(e));if(floor)setActiveLevel(floor.level);}
    dragging.current={group:true,home,selection:next,start:pointFromEvent(e),screenStart:{x:e.clientX,y:e.clientY},moved:false};
    svgRef.current.setPointerCapture(e.pointerId);
  };
  const startBlueprintDrag=(e,blueprint)=>{
    if(e.button!==0||mode!=='build'||tool!=='select'||!buildable)return;
    e.preventDefault();e.stopPropagation();setTool('select');setSelectedBlueprint(blueprint.id);setSelected(null);setSelectedWall(null);setSelection(emptySelection());
    drawing.current=null;polygonDraft.current=[];marqueeRef.current=null;setMarquee(null);setStroke([]);
    dragging.current={blueprintId:blueprint.id,home,start:pointFromEvent(e)};
    svgRef.current.setPointerCapture(e.pointerId);
  };
  const toggleSelected=(kind,id)=>{
    if(tool!=='select')return;
    const list=selection[kind]||[];
    const next={...selection,[kind]:list.includes(id)?list.filter(v=>v!==id):[...list,id]};
    setSelection(next);setSelected(null);setSelectedWall(null);
  };
  const onItemDown = (e,item) => {
    if(e.button!==0||mode==='explore'||!editable||tool!=='select')return;
    e.stopPropagation();
    setSelectedWall(null);
    if(e.shiftKey){toggleSelected('items',item.id);return;}
    setSelected(item.id);
    if (item.locked&&!(selection.items.includes(item.id)&&(selection.boundary||selection.sections?.length))) {setSelection({...emptySelection(),items:[item.id]});return;}
    startGroupDrag(e,selection.items.includes(item.id)?selection:{...emptySelection(),items:[item.id]});
  };
  const onDoorDown=(e,opening)=>{
    if(e.button!==0||mode!=='decorate'||tool!=='select'&&editable)return;
    e.preventDefault();e.stopPropagation();setFloorContext(null);
    doorPress.current={opening,pointerId:e.pointerId,x:e.clientX,y:e.clientY};
    svgRef.current.setPointerCapture(e.pointerId);
  };
  const onStairDown=(e,stair)=>{
    if(e.button!==0||mode==='explore'||tool!=='select'||!buildable)return;
    e.stopPropagation();setSelected(null);setSelectedWall(null);
    if(e.shiftKey){toggleSelected('stairs',stair.id);return;}
    startGroupDrag(e,selection.stairs?.includes(stair.id)?selection:{...emptySelection(),stairs:[stair.id]});
  };
  const onPlanOpeningDown=(e,o)=>{
    if(tool!=='select')return;
    e.stopPropagation();
    if(e.shiftKey){toggleSelected('openings',o.id);return;}
    if(selection.openings.includes(o.id)&&selectionCount(selection)>1){setSelectedWall(null);setSelected(null);startGroupDrag(e,selection);return;}
    setSelectedWall(null);setSelected(null);setSelection({...emptySelection(),openings:[o.id]});
  };
  const startWallDrag = (e,wall,handle) => {
    if (e.button!==0 || mode!=='build' || !buildable) return;
    if (tool==='eraser') {e.stopPropagation();commitCanvasChange(e,h=>({...h,walls:h.walls.filter(w=>w.id!==wall.id)}));return;}
    if(tool!=='select')return;
    if(handle===undefined&&!e.shiftKey&&selection.walls.includes(wall.id)&&selectionCount(selection)>1){
      e.stopPropagation();setSelected(null);setSelectedWall(null);startGroupDrag(e,selection);return;
    }
    if(handle===undefined){
      const p=pointFromEvent(e),distance=w=>Math.min(...dividerPolylines(w).flatMap(path=>path.slice(1).map((q,i)=>distanceToSegment(p,path[i],q))));
      const candidates=home.walls.map(w=>({wall:w,distance:distance(w)})).filter(hit=>hit.distance<12).sort((a,b)=>a.distance-b.distance);
      if(candidates.length){const nearest=candidates[0].distance,tied=candidates.filter(hit=>hit.distance<=nearest+.5),current=tied.findIndex(hit=>hit.wall.id===selectedWall);wall=tied.length>1&&current>=0?tied[(current+1)%tied.length].wall:candidates[0].wall;}
    }
    const floor=floorAtPoint(home,pointFromEvent(e));if(floor)setActiveLevel(floor.level);
    e.stopPropagation();setSelected(null);
    drawing.current=null;polygonDraft.current=[];setStroke([]);
    if(e.shiftKey&&handle===undefined){toggleSelected('walls',wall.id);return;}
    setSelectedWall(wall.id);
    if(handle===undefined){startGroupDrag(e,selection.walls.includes(wall.id)&&!selection.boundary&&!selection.sections?.length?selection:{...emptySelection(),walls:[wall.id]});return;}
    setSelection({...emptySelection(),walls:[wall.id]});
    const p=pointFromEvent(e),control=wall.curved?dividerControls(wall)[handle]:wall.points[handle];
    setPreview(null);
    dragging.current={wallId:wall.id,home,handle,curveMiddle:wall.curved&&handle===1,wallVertex:true,vertexOffset:{x:p.x-control.x,y:p.y-control.y},screenStart:{x:e.clientX,y:e.clientY},moved:false};
    svgRef.current.setPointerCapture(e.pointerId);
  };
  const startBoundaryDrag=(e,handle)=>{
    if(e.button!==0||mode!=='build'||tool!=='select'||!buildable)return;
    const picked=home.sections?.find(s=>s.id===handle?.sectionId);if(picked?.level)setActiveLevel(picked.level);
    const isHandle=handle?.kind==='vertex'||handle?.kind==='resize'||typeof handle==='number';
    const sectionId=handle?.sectionId,wallId=sectionId?`section:${sectionId}`:'boundary';
    e.stopPropagation();setSelectedWall(wallId);setSelected(null);
    drawing.current=null;polygonDraft.current=[];setStroke([]);
    if(isHandle){setTool('select');setSelection({...emptySelection(),...(sectionId?{sections:[sectionId]}:{boundary:true})});}
    if(handle?.kind==='resize'){
      const p=pointFromEvent(e),control=handle.control;
      dragging.current={outlineResize:handle.index,home,sectionId,control,handleOffset:{x:p.x-control.x,y:p.y-control.y},proportional:outlineEditMode==='proportional'};
      svgRef.current.setPointerCapture(e.pointerId);return;
    }
    if(handle?.kind==='vertex')handle=handle.index;
    if(typeof handle!=='number'){
      if(sectionId){
        if(e.shiftKey){toggleSelected('sections',sectionId);return;}
        startGroupDrag(e,selection.sections?.includes(sectionId)||selection.boundary?selection:{...emptySelection(),sections:[sectionId]});return;
      }
      const next=e.shiftKey?{...selection,boundary:!selection.boundary}:selection.boundary?selection:{...emptySelection(),boundary:true};
      if(e.shiftKey){setSelection(next);return;}
      startGroupDrag(e,next);return;
    }
    const p=pointFromEvent(e),vertex=(picked?.points||home.boundary)[handle];
    dragging.current={wallId,home,handle,vertexOffset:{x:p.x-vertex.x,y:p.y-vertex.y}};
    svgRef.current.setPointerCapture(e.pointerId);
  };
  const startOutlineBoxResize=(e,corner)=>{
    if(e.button!==0||mode!=='build'||tool!=='select'||!buildable)return;
    const sections=getSections(home).filter(s=>selection.boundary||selection.sections?.includes(s.id));
    const corners=outlineCorners(sections.flatMap(s=>s.points));if(corners.length!==4)return;
    e.preventDefault();e.stopPropagation();
    drawing.current=null;polygonDraft.current=[];marqueeRef.current=null;setMarquee(null);setStroke([]);
    // The box is padded outside the shape. Measure from the real shape corner,
    // preserving the pointer offset so padding never changes the resize scale.
    const p=pointFromEvent(e),control={...corners[corner],anchor:corners[(corner+2)%4],axis:'both'};
    dragging.current={outlineResize:corner,home,sectionIds:sections.map(s=>s.id),control,handleOffset:{x:p.x-control.x,y:p.y-control.y},proportional:outlineEditMode==='proportional'};
    svgRef.current.setPointerCapture(e.pointerId);
  };
  const startFloorEdgeResize=(e,{sectionIds,control,index,level})=>{
    if(e.button!==0||mode!=='build'||tool!=='select'||!buildable)return;
    e.preventDefault();e.stopPropagation();setSelected(null);setSelectedBlueprint(null);setActiveLevel(level);setMeasurementEdit(null);
    setSelectedWall(sectionIds.length===1?`section:${sectionIds[0]}`:null);setSelection({...emptySelection(),sections:sectionIds});
    drawing.current=null;polygonDraft.current=[];marqueeRef.current=null;setMarquee(null);setStroke([]);
    const p=pointFromEvent(e);
    dragging.current={outlineResize:index,home,sectionIds,control,handleOffset:{x:p.x-control.x,y:p.y-control.y},proportional:outlineEditMode==='proportional'};
    svgRef.current.setPointerCapture(e.pointerId);
  };
  const editMeasurement=tool==='select'&&buildable?(e,measurement)=>{
    if(mode!=='build'||tool!=='select'||!buildable)return;
    const label=e.currentTarget.getBoundingClientRect(),workspace=workspaceRef.current.getBoundingClientRect();
    const position={left:Math.max(12,Math.min(workspace.width-252,label.left+label.width/2-workspace.left-120)),top:Math.max(12,Math.min(workspace.height-240,label.bottom-workspace.top+8))};
    drawing.current=null;polygonDraft.current=[];dragging.current=null;setPreview(null);setStroke([]);setSelected(null);setSelectedBlueprint(null);
    if(measurement.kind==='wall'){
      setSelectedWall(measurement.wallId);setSelection({...emptySelection(),walls:[measurement.wallId]});
    }else{
      setSelection({...emptySelection(),sections:measurement.sectionIds});setSelectedWall(measurement.sectionIds.length===1?`section:${measurement.sectionIds[0]}`:null);
    }
    setMeasurementEdit({measurement,position,value:Math.hypot(measurement.b.x-measurement.a.x,measurement.b.y-measurement.a.y)/PLAN_UNIT});
  }:undefined;
  const saveMeasurement=value=>{
    if(!buildable||!measurementEdit)return 'Building permission is required.';
    const result=setPlanMeasurement(home,measurementEdit.measurement,value);
    if(result.error)return result.error;
    commit(result.home);setMeasurementEdit(null);return null;
  };
  const onFloorContext=e=>{
    if(mode!=='build'||tool!=='select'||!buildable)return;
    e.preventDefault();
    const p=pointFromEvent(e),sections=getSections(home);
    const section=[...sections].reverse().find(s=>pointInPolygon(p,s.points)||s.points.some((a,i)=>distanceToSegment(p,a,s.points[(i+1)%s.points.length])<12));
    if(!section)return;
    setSelection(withFloorContents(home,{...emptySelection(),sections:[section.id]}));setSelectedWall(`section:${section.id}`);setSelected(null);
    setFloorContext({sectionId:section.id,x:Math.max(8,Math.min(e.clientX,window.innerWidth-235)),y:Math.max(8,Math.min(e.clientY,window.innerHeight-160))});
  };
  const interact = useCallback(() => {
    const h=latest.current.home, p=latestPoint.current;
    const travel=stairTravel(latest.current.fullHome,latest.current.activeLevel,p);
    if(travel){setActiveLevel(travel.level);setPosition(travel.position);latestPoint.current=travel.position;setSitting(false);return;}
    const opening=h.openings.find(o=>o.type==='door'&&Math.hypot(o.x-p.x,o.y-p.y)<70);
    if(opening) {
      workspace.toggleDoor(opening.id);return;
    }
    const near=h.items.find(i=>['sofa','chair','bed','art','cat','kettle'].includes(i.type)&&Math.hypot(i.x-p.x,i.y-p.y)<110);
    if(near) {
      if(near.type==='cat') notify('A quiet little purr. You’ve been chosen.');
      else if(near.type==='kettle') notify('A warm cup of tea. Take your time.');
      else if(near.type==='art') notify('“A sunny little day” — a reminder to notice the little things.');
      else {setSitting(s=>!s);notify(near.type==='bed'?'Just five more minutes…':'Settle in. You’re home.');}
    } else notify('Walk closer to a chair, bed, or one of your little treasures.');
  },[role,commit,notify,workspace.toggleDoor]);
  const holdExploreDirection = direction => {
    if(mode!=='explore'||page!=='home') return;
    keys.current.add(direction);
    setSitting(false);
  };
  const releaseExploreDirection = direction => keys.current.delete(direction);
  useEffect(()=>{
    let wheelDelta=0,lastWheelTime=0;
    const onZoomKey=e=>{
      if(!(e.ctrlKey||e.metaKey)||e.altKey)return;
      const out=['-','_'].includes(e.key)||['Minus','NumpadSubtract'].includes(e.code);
      const into=['+','='].includes(e.key)||['Equal','NumpadAdd'].includes(e.code);
      const reset=e.key==='0'||e.code==='Digit0'||e.code==='Numpad0';
      if(!out&&!into&&!reset)return;
      // Zoom belongs to the canvas, never the page or its floating controls.
      // Suppress native page zoom on every app screen, even inside a dialog.
      e.preventDefault();e.stopPropagation();
      if(page!=='home')return;
      if(reset){setZoom(1);setCamera({x:0,y:0});}else adjustZoom(out?-1:1);
    };
    const onZoomWheel=e=>{
      // Chromium also emits Ctrl+wheel for trackpad pinch. This must be a
      // non-passive native listener; React/root wheel listeners may be passive.
      if(!e.ctrlKey&&!e.metaKey)return;
      e.preventDefault();e.stopPropagation();
      if(page!=='home')return;
      const time=performance.now();
      if(time-lastWheelTime>200)wheelDelta=0;
      lastWheelTime=time;
      wheelDelta+=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?120:1);
      const steps=Math.trunc(wheelDelta/40);
      if(!steps)return;
      wheelDelta-=steps*40;
      adjustZoom(-Math.max(-3,Math.min(3,steps)));
    };
    window.addEventListener('keydown',onZoomKey,{capture:true});
    window.addEventListener('wheel',onZoomWheel,{capture:true,passive:false});
    return()=>{
      window.removeEventListener('keydown',onZoomKey,{capture:true});
      window.removeEventListener('wheel',onZoomWheel,{capture:true});
    };
  },[page,adjustZoom]);
  useEffect(()=>{
    const keydown=e=>{
      if(['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName)||e.target.isContentEditable) return;
      if(modal||editingStickerId||measurementEdit) return;
      if(mode==='decorate'&&tool==='fence'&&e.key==='Enter'){e.preventDefault();finishFence();return;}
      if(mode==='decorate'&&tool==='fence'&&e.key==='Backspace'){e.preventDefault();polygonDraft.current=polygonDraft.current.slice(0,-1);setStroke([...polygonDraft.current]);return;}
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&editable){e.preventDefault();e.shiftKey?redo():undo();return;}
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'&&editable){e.preventDefault();redo();return;}
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='d'&&mode==='decorate'&&tool==='select'){e.preventDefault();duplicate();return;}
      if((e.key==='Delete'||e.key==='Backspace')&&mode!=='explore'&&page==='home'&&tool==='select'){e.preventDefault();removeSelected();}
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='a'&&page==='home'&&mode!=='explore'){
        e.preventDefault();if(tool!=='select')return;
        const scope=mode==='build'?visibleHome:activeHome;
        e.preventDefault();setTool('select');setSelectedWall(null);setSelected(null);setSelection(withFloorContents(scope,{boundary:false,sections:mode==='build'?scope.sections.map(s=>s.id):[],walls:mode==='build'?scope.walls.map(w=>w.id):[],items:scope.items.filter(i=>!i.locked).map(i=>i.id),openings:mode==='build'?scope.openings.map(o=>o.id):[],stairs:(scope.stairs||[]).map(s=>s.id)}));
      }
      if(e.key.toLowerCase()==='v'&&!e.ctrlKey&&!e.metaKey&&mode!=='explore')setTool('select');
      if(e.key==='Escape'){setFloorContext(null);setSelected(null);setSelectedBlueprint(null);setSelectedWall(null);setSelection(emptySelection());setTool('select');polygonDraft.current=[];setStroke([]);marqueeRef.current=null;setMarquee(null);dragging.current=null;setPreview(null);setDraggedObjects([]);}
      if(mode==='explore'&&page==='home'){
        if(['w','a','s','d','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();keys.current.add(e.key.toLowerCase());setSitting(false);}
        if(e.key.toLowerCase()==='e'&&!e.repeat) interact();
      }
    };
    const keyup=e=>keys.current.delete(e.key.toLowerCase());
    const clear=()=>keys.current.clear();
    window.addEventListener('keydown',keydown);window.addEventListener('keyup',keyup);window.addEventListener('blur',clear);
    return()=>{window.removeEventListener('keydown',keydown);window.removeEventListener('keyup',keyup);window.removeEventListener('blur',clear);keys.current.clear();};
  },[mode,tool,page,modal,editingStickerId,measurementEdit,editable,undo,redo,duplicate,removeSelected,interact,home,activeHome]);
  useEffect(()=>{
    let frame,lastTime=performance.now();
    const tick=time=>{
      const dt=Math.min((time-lastTime)/1000,.04);lastTime=time;
      if(latest.current.mode==='explore'&&latest.current.page==='home'&&keys.current.size){
        const pressed=keys.current;
        let dx=Number(pressed.has('d')||pressed.has('arrowright'))-Number(pressed.has('a')||pressed.has('arrowleft'));
        let dy=Number(pressed.has('s')||pressed.has('arrowdown'))-Number(pressed.has('w')||pressed.has('arrowup'));
        const norm=Math.hypot(dx,dy)||1;dx=dx/norm*dt*125;dy=dy/norm*dt*125;
        const p=latestPoint.current,h=latest.current.home;
        const nx={x:p.x+dx,y:p.y},ny={x:p.x,y:p.y+dy};
        const slide={x:canTravel(p,nx,h)?nx.x:p.x,y:p.y};
        const next={x:slide.x,y:canTravel(slide,{x:slide.x,y:ny.y},h)?ny.y:p.y};
        latestPoint.current=next;setPosition(next);
      }
      frame=requestAnimationFrame(tick);
    };
    frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame);
  },[]);
  const returnHome=()=>{setPage('home');setMenuOpen(false);setPanelOpen(false);setMode(role==='viewer'?'decorate':'build');setTool('select');setZoom(1);setCamera({x:0,y:0});};
  const openInvite=()=>{setModal('invite');setInviteLink('');setShareError('');setShareProgress('');setShareCopied('');};
  const createInvite=async(kind='link')=>{
    if(shareRequest.current)return;
    const controller=new AbortController();shareRequest.current=controller;
    setBusy(true);setShareError('');setShareCopied('');
    try{
      const link=inviteLink||await createProjectLink(home,inviteRole,location.href,{signal:controller.signal,onProgress:value=>{if(!controller.signal.aborted)setShareProgress(value);}});
      if(controller.signal.aborted)return;
      const code=new URLSearchParams(new URL(link).hash.slice(1)).get('s');
      setInviteLink(link);setShareProgress('');
      try{await navigator.clipboard.writeText(kind==='code'?code:link);if(!controller.signal.aborted){setShareCopied(kind);notify(kind==='code'?'Project code copied.':'Project link copied.');}}
      catch{if(!controller.signal.aborted)setShareError('Your snapshot is ready, but automatic copying was blocked. Use the clipboard icon beside the '+(kind==='code'?'code':'link')+' to copy it, or select it manually.');}
    }catch(error){
      if(!controller.signal.aborted){setShareError(error.message);if(error.code==='SHARE_NOT_CONFIGURED')setShareHosting({configured:false});}
    }finally{if(shareRequest.current===controller){shareRequest.current=null;setBusy(false);setShareProgress('');}}
  };
  const handleUpload = async e => {
    const file=e.target.files?.[0];e.target.value='';if(!file)return;
    if(!['image/png','image/jpeg','image/webp'].includes(file.type))return notify('Choose a PNG, JPG, or WebP image.');
    if(file.size>15*1024*1024)return notify('Choose an image smaller than 15 MB.');
    setBusy(true);setModal('upload');setUpload(null);setRemoveBg(true);setCutoutStrength(45);setCutoutMethod('ai');setCutoutError('');setCutoutStatus('');openPanel('furnish');setPage('home');setMode('decorate');
    const provider=requestCutout().then(r=>r.provider==='local'?null:r.provider).catch(()=>null);
    try{
      const source=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file);});
      const img=await new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=reject;i.src=source;});
      const scale=Math.min(1,1280/Math.max(img.width,img.height));
      const canvas=document.createElement('canvas');canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);
      const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0,canvas.width,canvas.height);
      const original=canvas.toDataURL('image/png');
      setCloudProvider(await provider);
      setUpload({name:'',original,processed:original});
    }catch{notify('That image couldn’t be opened. Try another one.');setModal(null);}finally{setBusy(false);}
  };
  const cloudCutout=()=>chooseCutoutMethod('ai');
  const saveUpload=async()=>{
    if(removeBg&&(cutoutBusy||!cutoutReady))return notify('Wait for the cutout to finish, or keep the original image.');
    if(!upload||!upload.name.trim())return notify('Give your sticker a name before adding it.');
    if(home.custom.length>=50&&!upload.stickerId)return notify('Your sticker book is full. Remove a custom sticker to add another.');
    setBusy(true);
    try{
      const src=await exportStickerImage(removeBg?upload.processed:upload.original),original=await exportStickerImage(upload.original,{mime:'image/webp'});
      const sticker={id:upload.stickerId||makeId(),name:upload.name.trim().slice(0,40),src,original};
      commit(h=>({...h,custom:upload.stickerId?h.custom.map(s=>s.id===upload.stickerId?sticker:s):[...h.custom,sticker]}));setCustomTab(true);setShelf('stickers');setModal(null);setUpload(null);setPage('home');notify('Your sticker is ready.');
    }catch(e){notify(e.message);}finally{setBusy(false);}
  };
  const chooseCutoutMethod=method=>{setCutoutMethod(method);setCutoutError('');setUpload(u=>({...u,cloud:false,manual:false,retry:(u.retry||0)+1}));};
  const stopCutout=()=>{setUpload(u=>({...u,manual:true}));setCutoutBusy(false);setCutoutStatus('Processing stopped. Use Erase and Restore, or try again.');};
  const refineSticker=sticker=>{if(!editable)return;setUpload({name:sticker.name,original:sticker.original||sticker.src,processed:sticker.src,stickerId:sticker.id,manual:true});setRemoveBg(true);setCutoutMethod('ai');setCutoutError('');setCutoutStatus('Choose Remove background to start again, or use Erase and Restore.');setModal('upload');};
  const openRenameSticker=sticker=>{if(!editable)return;setEditingStickerId(sticker.id);setEditingStickerName(sticker.name);openPanel('furnish');setMode('decorate');setPage('home');};
  const saveStickerRename=()=>{
    if(!editingStickerId||!editingStickerName.trim())return;
    commit(h=>({...h,custom:h.custom.map(s=>s.id===editingStickerId?{...s,name:editingStickerName.trim().slice(0,40)}:s)}));
    setEditingStickerId(null);setEditingStickerName('');notify('Sticker name updated.');
  };
  const deleteSticker=sticker=>{
    if(!editable)return;
    commit(h=>({...h,custom:h.custom.filter(s=>s.id!==sticker.id),items:h.items.filter(i=>i.type!==sticker.id)}));
    if(editingStickerId===sticker.id){setEditingStickerId(null);setEditingStickerName('');}
    if(selectedItem?.type===sticker.id)setSelected(null);
    notify(`${sticker.name} was removed from your sticker book.`);
  };
  const moveLayer=direction=>{
    if(!selectedItem)return;
    commit(h=>reorderObjects(h,[selectedItem.id],direction>0?'forward':'backward',orderedObjects(activeHome).map(e=>e.object.id),{includeWalls:!!activeHome.walls.length}));
  };
  const exportHome=()=>{
    const blob=new Blob([JSON.stringify({name:home.name,exportedAt:new Date().toISOString(),home},null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='my-home-made.json';a.click();URL.revokeObjectURL(url);notify('Your little home, packed up as a backup.');
  };
  const startFreshPlan=async()=>{try{await workspace.createProject();notify('A new project, ready for your ideas.');}catch(error){notify(error.message);}};
  const openProfile=()=>{setMenuOpen(false);setFormName(profile?.name||'Little dreamer');setProfileColor(profile?.color||'#a2ad83');setProfileFace(profile?.face||'smile');setProfileAccessory(profile?.accessory||'none');setModal('profile');};
  const nearItem=mode==='explore'&&activeHome.items.find(i=>['sofa','chair','bed','art','cat','kettle'].includes(i.type)&&Math.hypot(i.x-position.x,i.y-position.y)<110);
  const nearTravel=mode==='explore'&&stairTravel(home,activeLevel,position);
  const sceneHome=mode==='build'?visibleHome:activeHome;
  const sceneItems=sceneHome.items.map(i=>preview?.id===i.id?{...i,...preview}:i);
  const sceneObjects=orderedObjects({...sceneHome,items:sceneItems},{useLayers:mode!=='build',includeWalls:mode==='decorate'}).sort((a,b)=>Number(draggedObjects.includes(a.object.id))-Number(draggedObjects.includes(b.object.id)));
  const selectedStair=selectionCount(selection)===1?(visibleHome.stairs||[]).find(s=>selection.stairs?.length===1&&selection.stairs[0]===s.id):null;
  const blueprint=(visibleHome.blueprints||[]).find(b=>b.id===selectedBlueprint);
  const groupCount=selectionCount(selection);
  const selectionGap=mode==='build'&&(selection.boundary||selection.sections?.length)?22:12;
  const rawGroupBounds=selectionBounds(visibleHome,selection,mode),extraPadding=selectionGap/zoom-12;
  const groupBounds=rawGroupBounds?{x:rawGroupBounds.x-extraPadding,y:rawGroupBounds.y-extraPadding,width:rawGroupBounds.width+extraPadding*2,height:rawGroupBounds.height+extraPadding*2}:null;
  const canResizeOutline=mode==='build'&&buildable&&(selection.boundary||selection.sections?.length>0);
  const openingSelectionOnly=selection.openings.length>0&&!selection.items.length&&!selection.stairs?.length&&!selection.walls.length&&!selection.boundary&&!selection.sections.length;
  const singleFurnitureSelection=mode==='decorate'&&selectedItem&&groupCount===1&&selection.items.includes(selectedItem.id);
  const furnitureBounds=selectedItem?selectionBounds(visibleHome,{...emptySelection(),items:[selectedItem.id]},'decorate'):null;
  const selectedWallData=selectedWall&&!selectedWall.startsWith('section:')?visibleHome.walls.find(w=>w.id===selectedWall):null;
  const selectedFloorSections=getSections(home).filter(s=>selection.sections?.includes(s.id));
  const changeFloor=level=>{
    setActiveLevel(level);setDraftFloor(null);setFloorOverview(false);setSelection(emptySelection());setSelected(null);setSelectedWall(null);setPreview(null);setStroke([]);setTool('select');setSitting(false);
    dragging.current=null;drawing.current=null;polygonDraft.current=[];
    const data=floorHome(home,floorLayers.floors.find(f=>f.level===level));setPosition(homeSpawn(data));
    const floor=floorLayers.floors.find(f=>f.level===level);
    if(mode==='build'&&floor)setCamera({x:(540-floor.x-floor.width/2)*zoom,y:(385-floor.y-floor.height/2)*zoom});
  };
  const drawNewFloor=()=>{
    if(floorLayers.floors.length>=50)return notify('You can add up to 50 floors.');
    const floors=floorLayers.floors,level=nextFloorLevel(home);
    const origin={x:Math.max(0,...floors.map(f=>f.x+f.width))+400,y:floors[0]?.y||200},previous=floors.at(-1);
    setDraftFloor(origin);setActiveLevel(level);setMode('build');setFloorOverview(false);setPanelOpen(false);setSelection(emptySelection());setSelected(null);setSelectedWall(null);setTool('rectangle');
    setCamera({x:(540-origin.x-(previous?.width||400)/2)*zoom,y:(385-origin.y-(previous?.height||300)/2)*zoom});
  };
  const addBlueprint=()=>{
    if(!buildable||!floorLayers.floors.length||(home.blueprints||[]).length>=50)return;
    const source=floorLayers.floors[0],rect=svgRef.current.getBoundingClientRect();
    const center=pointFromEvent({clientX:rect.left+rect.width/2,clientY:rect.top+rect.height/2});
    const reference=makeBlueprint(home,source.level,{x:center.x-source.width/2,y:center.y-source.height/2});if(!reference)return;
    commit(h=>({...h,blueprints:[...(h.blueprints||[]),reference]}));
    drawing.current=null;polygonDraft.current=[];setStroke([]);setPreview(null);setDraftFloor(null);setTool('select');setSelected(null);setSelectedWall(null);setSelection(emptySelection());setSelectedBlueprint(reference.id);
  };
  const chooseTool=id=>{setSelectedBlueprint(null);setFloorContext(null);setMeasurementEdit(null);setTool(id);polygonDraft.current=[];drawing.current=null;dragging.current=null;marqueeRef.current=null;setMarquee(null);setPreview(null);setDraggedObjects([]);setStroke([]);if(id!=='select'){setSelection(emptySelection());setSelected(null);setSelectedWall(null);}};
  const selectWholeFloor=sectionId=>{
    const sections=getSections(home),section=sections.find(s=>s.id===sectionId);if(!section)return;
    const level=section.level??objectFloorLevel(home,section.points[0]);
    const ids=sections.filter(s=>(s.level??objectFloorLevel(home,s.points[0]))===level).map(s=>s.id);
    chooseTool('select');setSelected(null);setSelectedWall(null);
    if(level!=null)setActiveLevel(level);
    setSelection(withFloorContents(home,{...emptySelection(),sections:ids}));
  };
  const toolAction=action=>{
    if(!editable)return;
    if(action==='delete'){removeSelected();return;}
    const ids=selection.items.length?selection.items:selected?[selected]:[];
    if(action==='above-walls'||action==='below-walls'){
      if(mode!=='decorate')return;
      const chosen=new Set([...ids,...(buildable?selection.stairs||[]:[])]),aboveInteriorWalls=action==='above-walls';
      const change=object=>chosen.has(object.id)&&!object.locked?{...object,aboveInteriorWalls}:object;
      commit(h=>({...h,items:h.items.map(change),stairs:(h.stairs||[]).map(change)}));return;
    }
    if(action==='forward'||action==='backward'){
      if(mode!=='decorate')return;
      const stairs=buildable?(selection.stairs||[]):[];
      commit(h=>reorderObjects(h,[...ids,...stairs],action,orderedObjects(activeHome).map(e=>e.object.id),{includeWalls:!!activeHome.walls.length}));return;
    }
    if(action==='duplicate'){
      duplicate();return;
    }
    commit(h=>transformFurniture(h,ids,action));
  };
  const selectLayer=entry=>{
    setSelected(entry.kind==='item'?entry.object.id:null);
    setSelection({...emptySelection(),[entry.kind==='stair'?'stairs':'items']:[entry.object.id]});
    setSelectedWall(null);setSelectedBlueprint(null);setTool('select');setMeasurementEdit(null);
  };
  const moveDrawerLayer=(id,targetId,placement)=>{
    if(!editable||mode!=='decorate')return;
    const entry=orderedObjects(activeHome).find(e=>e.object.id===id);
    if(!entry||entry.kind==='stair'&&!buildable)return;
    commit(h=>moveObjectLayer(h,id,targetId,placement,orderedObjects(activeHome).map(e=>e.object.id),{includeWalls:!!activeHome.walls.length}));
  };
  return <div className={`app ${panelOpen?'drawer-open':''} ${modal==='upload'||editingStickerId?'is-uploading':''}`} style={cursorStyles}>
    <ControlTooltips/>
    <div className="game-hud" inert={modal==='upload'||!!editingStickerId}>
      <div className="hud-left">
        <button className="game-menu-trigger" onClick={()=>setMenuOpen(v=>!v)} aria-expanded={menuOpen} aria-label="Game menu"><SketchFrame/><Menu size={24}/><span>Menu</span></button>
        <div className="project-save-status"><button className="project-title-button" disabled={!editable} title={editable?'Rename project':'View-only project'} onClick={()=>{setFormName(home.name);setModal('rename');}}>{home.name}</button><span className="game-save-status" role="status"><span className={`save-dot ${status==='Saved'?'is-saved':''}`}/>{role==='viewer'?'View only':status==='Saved'?'Saved on this device':status}</span></div>
        {menuOpen&&<nav className="game-menu" aria-label="Game menu"><SketchFrame/><span className="menu-username">@{profile.username}</span><button onClick={()=>workspace.closeProject().catch(e=>notify(e.message))}><BookOpen size={17}/>My projects</button><button onClick={openProfile}><Users size={17}/>Customize player</button><button onClick={()=>{setPage('stickers');setCategory('All pieces');setQuery('');setMenuOpen(false);}}><BookOpen size={17}/>Sticker book</button><button onClick={()=>{setModal('help');setMenuOpen(false);}}><CircleHelp size={17}/>How to play</button><button onClick={()=>{setZoom(1);setCamera({x:0,y:0});setMenuOpen(false);}}><Eye size={17}/>Reset view</button><button onClick={exportHome}><Download size={17}/>Download project</button>{!editable&&<button onClick={()=>workspace.createProject(home).catch(e=>notify(e.message))}><Copy size={17}/>Make editable copy</button>}<button onClick={startFreshPlan}><Plus size={17}/>New project</button><button onClick={()=>workspace.logout()}><ArrowLeft size={17}/>Sign out</button></nav>}
      </div>
      <div className="hud-right">
        {page==='home'?<div className="mode-switch" aria-label="Editor mode"><SketchFrame/>{[{id:'build',name:'Build'},{id:'decorate',name:'Decorate'}].filter(m=>editable||m.id==='decorate').map(({id,name})=><button key={id} aria-pressed={mode===id} className={mode===id?'active':''} onClick={()=>changeMode(id)}><GameIcon kind={id}/><span>{name}</span></button>)}</div>:<button className="back-home-button" onClick={returnHome}><House size={23}/><span>Back to project<small>{home.name}</small></span><ArrowRight size={17}/></button>}
        {page==='home'&&mode==='decorate'&&<div className={`hud-utilities ${panelOpen?'is-away':''}`} inert={panelOpen}><SketchFrame/><button className="hud-button" aria-label="Furniture collection" aria-expanded={furnishOpen} aria-controls="furnish-drawer" onClick={()=>openPanel('furnish')}><GameIcon kind="furnish"/><span>Furnish</span></button></div>}
      </div>
    </div>

    {page==='home'&&<main className={`editor-layout ${panelOpen?'panel-is-open':''}`}>
      <section className={`workspace ${mode==='build'?'building':''} tool-${tool} ${panning?'camera-panning':''}`} ref={workspaceRef} aria-label="Your home editor">
        {!floorOverview&&<Toolbox mode={mode} tool={tool} onChoose={chooseTool} canEdit={editable} hasSelection={groupCount>0||!!selectedItem} hasRotationToolbar={!!selectedStair&&buildable&&!preview||mode==='decorate'&&!!selectedItem&&!!furnitureBounds&&groupCount<=1&&!preview&&!panning} locked={selectedItem?.locked} onAction={toolAction} outlineEditMode={outlineEditMode} onOutlineEditMode={setOutlineEditMode} onAddBlueprint={addBlueprint} canAddBlueprint={buildable&&floorLayers.floors.length>0&&(home.blueprints||[]).length<50} onOpenLayers={()=>openPanel('layers')} layersOpen={layersOpen}/>}

        {(mode==='build'||mode==='decorate'&&tool==='fence')&&tool!=='select'&&<div className={`drawing-hint ${['fence','balcony'].includes(tool)?'outdoor-drawing-hint':''}`}><Pencil size={14}/>{({rectangle:'Click and drag to draw your home outline',balcony:'Drag to add an open floor area. Add railings with Wooden fence in Furnish.',fence:'Click each corner. Double-click or Enter to finish. Backspace removes a point; Escape cancels.',polygon:'Click each corner. Click the first point to close your outline.',wall:'Click and drag to divide a room',freeform:'Drag a line, then use its three points to bend the divider.',boundary:'Draw a closed outline to reshape your home',door:'Click near a wall to add a door',window:'Click near a wall to add a window',eraser:'Click a wall or opening to remove it'})[tool]}</div>}
        {!floorOverview&&<svg ref={svgRef} className="room-scene" viewBox="0 0 1080 760" role="img" aria-label={mode==='build'?'Top-down floor plan editor':'Your top-down home'}
          onContextMenu={e=>{e.preventDefault();if(!cameraDrag.current&&!touchGesture.current.pointers.length&&!suppressTouchClick.current&&performance.now()>suppressContextUntil.current)onFloorContext(e);}}
          onPointerDownCapture={onCanvasDownCapture} onPointerDown={onSceneDown} onPointerMove={onSceneMove} onPointerUp={onSceneUp} onPointerCancel={onSceneCancel}
          onLostPointerCapture={e=>{if(e.target===e.currentTarget&&touchGesture.current.pointers.some(p=>p.pointerId===e.pointerId))onSceneCancel(e);}}
          onClickCapture={suppressCanvasClick} onDoubleClickCapture={suppressCanvasClick}
          onDoubleClick={e=>{if(mode==='decorate'&&tool==='fence'){e.preventDefault();e.stopPropagation();finishFence();}}}
          onDragOver={e=>{e.preventDefault();e.dataTransfer.dropEffect='copy';}} onDrop={e=>{e.preventDefault();const type=e.dataTransfer.getData('application/home-made');if(type)addItem(type,pointFromEvent(e));}}>
          <g ref={groupRef} transform={`translate(${camera.x+540*(1-zoom)} ${camera.y+385*(1-zoom)}) scale(${zoom}) translate(${floorShift.x} ${floorShift.y})`}>
            {mode==='build'?<BuildPlans home={visibleHome} showArchitecture={false} onBoundaryDown={startBoundaryDrag} onDimensionEdit={buildable?editMeasurement:undefined} showGrid={home.grid}/>:<FloorStack home={visibleHome} level={activeLevel} externalObjects showLabels={false}/>}
            {mode==='build'&&<CanvasBlueprints home={visibleHome} selected={selectedBlueprint} interactive={tool==='select'&&buildable} onPointerDown={startBlueprintDrag}/>}
            {mode==='build'&&tool==='select'&&buildable&&!selectedBlueprint&&!selection.boundary&&selection.sections.length<2&&<FloorEdgeTargets home={visibleHome} onResize={startFloorEdgeResize}/>}
            <g className="decoration-layer">{sceneObjects.map(({kind,object:item},itemIndex)=>kind==='walls'?<TopDownInteriorWalls key={item.id} home={activeHome}/>:kind==='stair'?(mode!=='build'&&<StairObject key={item.id} stair={item} decorated stepsOnly={mode==='decorate'&&sceneObjects.some(({kind:otherKind,object:other},otherIndex)=>otherIndex>itemIndex&&otherKind==='stair'&&Math.hypot((other.x||0)-(item.x||0),(other.y||0)-(item.y||0))<3)} onPointerDown={onStairDown} destinationLevel={floorLayers.floors.find(f=>f.level===item.toLevel&&f.level>activeLevel)?.level||floorLayers.floors.find(f=>f.level>activeLevel)?.level}/>):mode==='build'?<PlanFurniture key={item.id} item={item} home={home} onPointerDown={e=>onItemDown(e,item)}/>:<g key={item.id} transform={`translate(${item.x} ${item.y}) rotate(${furnitureAngle(item)}) scale(${item.scale||1})`} className={`furniture ${mode==='decorate'?'can-drag':''} ${selection.items.includes(item.id)?'is-selected':''}`} onPointerDown={e=>onItemDown(e,item)} style={{opacity:item.opacity??1}}>
                <g transform={`scale(${item.flipped?-1:1} 1)`}><TopDownFurniture item={item} type={item.type} finish={item.finish} custom={home.custom.find(c=>c.id===item.type)}/></g>
                {tool==='select'&&mode==='decorate'&&selected===item.id&&groupCount<=1&&<FurnitureSelection item={item} onResize={(e,i)=>{if(tool!=='select'||i.locked)return;e.stopPropagation();setDraggedObjects([i.id]);const p=pointFromEvent(e);dragging.current={id:i.id,resize:true,scale:i.scale,center:{x:i.x,y:i.y},distance:Math.max(1,Math.hypot(p.x-i.x,p.y-i.y))};svgRef.current.setPointerCapture(e.pointerId);}}/>}
              </g>)}</g>

            {mode==='build'&&<BuildPlans home={visibleHome} architectureOnly dividerEditable={tool==='select'&&buildable} selectedWall={selectedWall} onWallDown={startWallDrag} onOpeningDown={onPlanOpeningDown} onDimensionEdit={buildable?editMeasurement:undefined}/>}
            {!!stroke.length&&<g pointerEvents="none">{tool==='fence'?<g opacity=".65"><Fence item={{points:stroke}}/>{stroke.map((p,i)=><circle key={i} cx={p.x} cy={p.y} r="4" fill="#fffdf1" stroke="#5d7e48"/>)}{stroke.length>1&&<Dimension a={stroke.at(-2)} b={stroke.at(-1)} live/>}</g>:['rectangle','ellipse','balcony'].includes(tool)&&stroke.length>1?<><path d={tool==='ellipse'?ellipsePath(stroke[0],stroke.at(-1)):'M'+rectangleFromPoints(stroke[0],stroke.at(-1)).map(p=>p.x+','+p.y).join(' L')+' Z'} fill="#f9fbef88" stroke="#7c9965" strokeWidth="3" strokeDasharray="7 4"/><Dimension a={rectangleFromPoints(stroke[0],stroke.at(-1))[0]} b={rectangleFromPoints(stroke[0],stroke.at(-1))[1]} live/><Dimension a={rectangleFromPoints(stroke[0],stroke.at(-1))[1]} b={rectangleFromPoints(stroke[0],stroke.at(-1))[2]} live/></>:<><path d={['wall','freeform','polygon'].includes(tool)?'M'+stroke.map(p=>p.x+','+p.y).join(' L'):smoothPath(stroke,tool==='boundary')} fill={['polygon','boundary'].includes(tool)?'#c1cda329':'none'} stroke="#7c9965" strokeWidth="3" strokeDasharray="7 4" strokeLinecap="round"/>{['wall','freeform'].includes(tool)&&stroke.length>1&&<Dimension a={stroke[0]} b={stroke.at(-1)} live/>}{tool==='polygon'&&stroke.map((p,i)=><circle key={i} cx={p.x} cy={p.y} r={i===0?6:3} fill="#f9fbef" stroke="#7c9965" strokeWidth="1.5"/>)}</>}</g>}
            {mode==='build'&&<><BlueprintStairReferences home={visibleHome} selected={selectedBlueprint}/><BuildStairs home={visibleHome} stairs={sceneObjects.filter(({kind})=>kind==='stair').map(({object})=>object)} onPointerDown={onStairDown}/></>}
            {mode==='decorate'&&<TopDownWallOverlay home={activeHome} onDoor={tool==='select'||!editable?o=>workspace.toggleDoor(o.doorIds||o.id):undefined} onDoorPointerDown={onDoorDown}/>}
            {tool==='select'&&groupBounds&&groupCount>0&&!singleFurnitureSelection&&!(mode==='build'&&groupCount===1&&selection.walls.length===1)&&<g className="group-selection"><rect {...groupBounds} rx="3" fill="none" stroke="#fffdf1" strokeWidth="5" strokeDasharray="6 4" vectorEffect="non-scaling-stroke" pointerEvents="none"/><rect {...groupBounds} rx="3" fill="none" stroke="#5d7e48" strokeWidth="2.2" strokeDasharray="6 4" vectorEffect="non-scaling-stroke" pointerEvents={openingSelectionOnly?'none':'stroke'} onPointerDown={openingSelectionOnly?undefined:e=>startGroupDrag(e)}/>
              {[[groupBounds.x,groupBounds.y],[groupBounds.x+groupBounds.width,groupBounds.y],[groupBounds.x+groupBounds.width,groupBounds.y+groupBounds.height],[groupBounds.x,groupBounds.y+groupBounds.height]].map(([x,y],i)=><g key={i} className={canResizeOutline?'selection-box-resize-handle':undefined} aria-label={canResizeOutline?`Resize outline width and height ${i+1}`:undefined} pointerEvents={canResizeOutline?'all':'none'} style={canResizeOutline?{cursor:gameCursor(i%2===0?'nwse-resize':'nesw-resize')}:undefined} onPointerDown={canResizeOutline?e=>startOutlineBoxResize(e,i):undefined}>
                {canResizeOutline&&<rect x={x-10/zoom} y={y-10/zoom} width={20/zoom} height={20/zoom} fill="transparent"/>}
                <rect x={x-4/zoom} y={y-4/zoom} width={8/zoom} height={8/zoom} rx={1/zoom} fill="#fffdf1" stroke="#5d7e48" strokeWidth="1.6" vectorEffect="non-scaling-stroke" pointerEvents="none"/>
              </g>)}
            </g>}
            {marquee&&<rect {...boxFromPoints(marquee.start,marquee.end)} className="selection-marquee" fill="#9ab47a25" stroke="#5d7e48" strokeWidth="1.8" vectorEffect="non-scaling-stroke" pointerEvents="none"/>}
            <LevelLabels home={mode==='build'?visibleHome:activeHome} raised={mode!=='build'}/>
          </g>
        </svg>}
        {measurementEdit&&mode==='build'&&<DimensionEditor key={`${measurementEdit.measurement.kind}-${measurementEdit.measurement.a.x}-${measurementEdit.measurement.a.y}-${measurementEdit.measurement.b.x}-${measurementEdit.measurement.b.y}`} value={measurementEdit.value} position={measurementEdit.position} kind={measurementEdit.measurement.kind} onSave={saveMeasurement} onCancel={()=>setMeasurementEdit(null)}/>}
        {floorOverview&&<FloorOverview home={home} activeLevel={activeLevel} onChoose={changeFloor} onClose={()=>setFloorOverview(false)}/>}
        {mode!=='build'&&!floorOverview&&floorLayers.floors.length>0&&<FloorSwitcher floors={floorLayers.floors} level={activeLevel} onLevel={changeFloor} onNew={buildable?drawNewFloor:undefined} overview={floorOverview} onOverview={()=>{setFloorOverview(true);setPanelOpen(false);}} bounds={floorLayers.active} groupRef={groupRef} workspaceRef={workspaceRef} viewKey={`${camera.x},${camera.y},${zoom},${activeLevel}`}/>}
        {mode==='build'&&!floorOverview&&blueprint&&buildable&&!preview&&!panning&&<BlueprintToolbar home={home} blueprint={blueprint} groupRef={groupRef} workspaceRef={workspaceRef} viewKey={`${camera.x},${camera.y},${zoom}`} onSource={level=>commit(h=>changeBlueprintSource(h,blueprint.id,level))} onDelete={removeSelected}/>}
        {!floorOverview&&selectedStair&&buildable&&!preview&&<StairInspector stair={selectedStair} onChange={values=>commit(h=>({...h,stairs:(h.stairs||[]).map(s=>s.id===selectedStair.id?{...s,...values}:s)}))} onLayer={mode==='decorate'?toolAction:undefined} onOpenLayers={()=>openPanel('layers')} layersOpen={layersOpen} onDelete={removeSelected}/>}
        {draftFloor&&<div className="new-floor-prompt">Draw Level {activeLevel}<button onClick={()=>changeFloor(floorLayers.floors[0]?.level||1)}>Cancel</button></div>}
        {mode==='decorate'&&selectedItem&&furnitureBounds&&groupCount<=1&&!preview&&!panning&&<FurnitureToolbar key={selectedItem.id} item={selectedItem} bounds={furnitureBounds} groupRef={groupRef} workspaceRef={workspaceRef} viewKey={`${camera.x},${camera.y},${zoom}`} canEdit={editable} onOpenLayers={()=>openPanel('layers')} layersOpen={layersOpen} onAction={toolAction} onLock={()=>modifyItem(selectedItem.id,{locked:!selectedItem.locked})} onChange={CATALOG.some(c=>c.type===selectedItem.type)?values=>modifyItem(selectedItem.id,values):undefined}/>}
        {mode==='explore'&&nearItem&&<button className="interaction-prompt" onClick={interact}><kbd>E</kbd>{sitting?'Get comfortable':nearItem.type==='bed'?'Rest a little':nearItem.type==='cat'?'Say hello':nearItem.type==='art'?'Take a closer look':nearItem.type==='kettle'?'A cup of tea':'Take a seat'}</button>}
        {mode==='explore'&&nearTravel&&<button className="interaction-prompt stair-travel-prompt" onClick={interact}><kbd>E</kbd>Go to Level {nearTravel.level}</button>}
        {mode==='explore'&&<div className="explore-touch-pad" aria-label="Touch movement controls">
          <button aria-label="Walk up" onPointerDown={()=>holdExploreDirection('w')} onPointerUp={()=>releaseExploreDirection('w')} onPointerCancel={()=>releaseExploreDirection('w')} onPointerLeave={()=>releaseExploreDirection('w')}><ArrowUp size={19}/></button>
          <button aria-label="Walk left" onPointerDown={()=>holdExploreDirection('a')} onPointerUp={()=>releaseExploreDirection('a')} onPointerCancel={()=>releaseExploreDirection('a')} onPointerLeave={()=>releaseExploreDirection('a')}><ArrowLeft size={19}/></button>
          <button aria-label="Walk down" onPointerDown={()=>holdExploreDirection('s')} onPointerUp={()=>releaseExploreDirection('s')} onPointerCancel={()=>releaseExploreDirection('s')} onPointerLeave={()=>releaseExploreDirection('s')}><ArrowDown size={19}/></button>
          <button aria-label="Walk right" onPointerDown={()=>holdExploreDirection('d')} onPointerUp={()=>releaseExploreDirection('d')} onPointerCancel={()=>releaseExploreDirection('d')} onPointerLeave={()=>releaseExploreDirection('d')}><ArrowRight size={19}/></button>
        </div>}
        {!home.boundary.length&&!stroke.length&&<div className="empty-game-prompt"><div className="empty-plan-mark"><Square size={42} strokeWidth={1}/><Pencil size={24} strokeWidth={1.4}/></div><h1>Your home starts here.</h1><p>Draw your first room. Make the rest your own.</p><span>Drag to draw a rectangle, or choose a custom outline</span></div>}
<div className="game-canvas-controls"><SketchFrame/><RulerMarks/><IconButton title="Undo (Ctrl+Z)" icon={Undo2} disabled={!history.past.length||!editable} onClick={undo}/><IconButton title="Redo (Ctrl+Y or Ctrl+Shift+Z)" icon={Redo2} disabled={!history.future.length||!editable} onClick={redo}/><span className="control-divider"/><IconButton title="Show placement grid" icon={Grid2X2} active={home.grid} disabled={!buildable} onClick={()=>commit(h=>({...h,grid:!h.grid}))}/><span className="control-divider"/><IconButton title="Zoom out" icon={Minus} disabled={zoom<=.2} onClick={()=>adjustZoom(-1)}/><button className="zoom-value" title="Reset view" onClick={()=>{setZoom(1);setCamera({x:0,y:0});}}>{Math.round(zoom*100)}%</button><IconButton title="Zoom in" icon={Plus} disabled={zoom>=3} onClick={()=>adjustZoom(1)}/><span className="control-divider"/><IconButton title="Full screen" icon={Expand} onClick={()=>{if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen?.().catch(()=>notify('Full screen is unavailable in this browser.'));}}/></div>
        {mode==='build'&&<div className="plan-scale"><span/><small>1 m</small><span>TOP VIEW / LEVEL {activeLevel}</span></div>}
        {!floorOverview&&<p className="canvas-touch-hint" aria-label="Canvas touch controls">Pinch to zoom · two fingers to move</p>}
        {mode==='build'&&tool==='select'&&selectedFloorSections.length>0&&<div className="wall-inspector floor-area-inspector" role="region" aria-label="Floor area settings"><strong>Floor area</strong><label><input type="checkbox" checked={selectedFloorSections.every(s=>s.open)} onChange={e=>{const open=e.target.checked;commit(h=>({...h,sections:h.sections.map(s=>selectedFloorSections.some(t=>t.id===s.id)?{...s,open}:s)}));}}/>Open area (no outside walls)</label><small>Keep the floor. Add wooden fences in Furnish.</small></div>}
        {mode==='build'&&selectedWallData&&tool==='select'&&<div className="wall-inspector" role="region" aria-label="Wall settings"><strong>Wall settings</strong><label>Width <input type="range" min="3" max="20" step="1" value={selectedWallData.thickness||7} onChange={e=>commit(h=>setWallThickness(h,selectedWallData.id,e.target.value))}/><span>{selectedWallData.thickness||7}</span></label><button onClick={()=>commit(h=>setWallThickness(h,selectedWallData.id,7))}>Reset default</button></div>}
        {mode==='build'&&(selectedWall||groupCount>0)&&tool==='select'&&<div className="wall-edit-panel"><Move size={15}/><span>{canResizeOutline?'Drag selected contents to move; box corners resize; Shift keeps proportions':groupCount>1?groupCount+' selected - drag to move':selectedWallData?'Align ends with walls or the fine grid; Shift straightens; Alt moves freely':'Drag to move; Shift-click to add'}</span><span className="delete-key-hint"><kbd>Backspace</kbd> delete</span></div>}
      </section>

      {mode!=='build'&&<LayersPanel home={activeHome} level={activeLevel} open={layersOpen} onClose={()=>setPanelOpen(false)} onPanelChange={openPanel} selectedIds={[...new Set([...selection.items,...(selection.stairs||[]),...(selected?[selected]:[])])]} onSelect={selectLayer} onMove={moveDrawerLayer} canEdit={editable} canBuild={buildable}/>}
      {mode!=='build'&&<aside id="furnish-drawer" className={`library-panel furnish-panel ${furnishOpen?'is-open':''}`} aria-label={mode==='decorate'?'Furnish your home':'At home'} aria-hidden={!furnishOpen} inert={!furnishOpen}><SketchFrame/><DrawerSwitcher current="furnish" onChange={openPanel}/><IconButton className="close-library" title="Close panel" icon={X} onClick={()=>setPanelOpen(false)}/><div className="library-scroll">
        {mode==='explore'?<>
          <div className="panel-heading"><span className="panel-illustration"><Coffee size={26} strokeWidth={1.5}/></span><div><span className="eyebrow">TAKE YOUR TIME</span><h2>You’re home.</h2></div></div><p className="panel-description">Nothing to do. Nowhere to be.<br/>Just a little place to call your own.</p><div className="explore-card"><svg viewBox="0 0 150 140"><Character x={75} y={120} color={profile?.color}/><g fill="none" stroke="#a2b08b" strokeWidth="1.5"><path d="M31 69q-10-8-10 1 0 5 10 11 10-6 10-11 0-9-10-1M117 41v12m-6-6h12M31 32v8m-4-4h8"/></g></svg><h3>Make yourself at home</h3><p>Use <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or the arrow keys to wander. You can also click a spot to walk there.</p><span className="small-separator"/><p>Get close to something lovely, then press <kbd>E</kbd> to interact.</p></div>
        </>:<>
          <div className="panel-heading"><span className="panel-illustration">{shelf==='finishes'?<Wallpaper size={27} strokeWidth={1.5}/>:<Armchair size={27} strokeWidth={1.5}/>}</span><div><span className="eyebrow">MAKE YOURSELF AT HOME</span><h2>{shelf==='finishes'?'Floors & walls':'Your collection'}</h2></div></div>
          <div className="shelf-tabs" role="tablist" aria-label="Furnish categories" onKeyDown={e=>{const tabs=[...e.currentTarget.querySelectorAll('[role="tab"]')],at=tabs.indexOf(e.target),next=e.key==='ArrowRight'?(at+1)%tabs.length:e.key==='ArrowLeft'?(at+tabs.length-1)%tabs.length:e.key==='Home'?0:e.key==='End'?tabs.length-1:null;if(next!==null){e.preventDefault();tabs[next].focus();tabs[next].click();}}}>{[{id:'collection',name:'Collection'},{id:'stickers',name:'My stickers'},{id:'finishes',name:'Floors & walls'}].map(t=><button key={t.id} role="tab" id={`shelf-${t.id}`} aria-controls="shelf-content" aria-selected={shelf===t.id} tabIndex={shelf===t.id?0:-1} className={shelf===t.id?'active':''} onClick={()=>setShelf(t.id)}>{t.name}</button>)}</div>
          <div id="shelf-content" role="tabpanel" aria-labelledby={`shelf-${shelf}`}>
          {shelf==='finishes'?<Finishes home={activeHome} level={activeLevel} commit={updater=>commit(h=>{const applied=updater({...h,...h.levelDecor?.[activeLevel]});return {...h,levelDecor:{...h.levelDecor,[activeLevel]:{...h.levelDecor?.[activeLevel],floor:applied.floor,wallColor:applied.wallColor,floorColor:applied.floorColor}}};})} canEdit={editable}/>:<>
            <p className="panel-description">Pick a piece to place in your home.</p>
            <label className="search-field"><Search size={16}/><input aria-label="Find something lovely" placeholder="Find something lovely…" value={query} onChange={e=>setQuery(e.target.value)}/>{query&&<button aria-label="Clear search" onClick={()=>setQuery('')}><X size={14}/></button>}</label>
            {shelf==='collection'&&<div className="category-chips">{CATEGORIES.map(({name,icon:Icon})=><button key={name} className={category===name?'active':''} onClick={()=>setCategory(name)}><Icon size={13} strokeWidth={1.7}/>{name}</button>)}</div>}
            <div className="catalog-section-label"><span>{shelf==='stickers'?'YOUR UPLOADS':category==='All pieces'?'ALL FURNITURE':category.toUpperCase()}</span><span>{libraryItems.length} pieces</span></div>
            <div className="furniture-catalog">
              {libraryItems.map(item=><FurnitureCard key={item.type} item={item} selected={selectedItem?.type===item.type} editable={editable} onPlace={()=>addItem(item.type)} onRename={()=>openRenameSticker(item)} onRefine={()=>refineSticker(item)} onDelete={()=>deleteSticker(item)}/>)}
              {!libraryItems.length&&<div className="catalog-empty"><Leaf/><h3>{shelf==='stickers'?'A little room for you':'Nothing here just yet'}</h3><p>{shelf==='stickers'?'Turn your favorite pictures into one-of-a-kind stickers.':'Try another search or category.'}</p>{shelf==='stickers'&&<button className="text-button" onClick={()=>fileRef.current.click()}>Add your first sticker<Plus size={14}/></button>}</div>}
            </div>
            <button className="upload-card" onClick={()=>editable?fileRef.current.click():notify('Open an editable project to add stickers.')}><span className="upload-icon"><ImagePlus size={24} strokeWidth={1.5}/></span><span><strong>From your photos</strong><small>Upload a photo. Make it a sticker.</small></span><Plus size={17}/></button>
            <div className="shelf-footnote"><LeafIcon size={13}/>Collected for your home.</div>
          </>}
          </div>
        </>}
        {selectedItem&&mode==='decorate'&&<div className="selection-inspector"><div className="inspector-heading"><span><span className="selection-dot"/>{selectedMeta?.name||'Your little treasure'}</span><IconButton title="Deselect piece" icon={X} onClick={()=>setSelected(null)}/></div><div className="inspector-actions"><IconButton title="Bring forward" icon={ArrowUp} disabled={selectedItem.locked} onClick={()=>moveLayer(1)}/><IconButton title="Send backward" icon={ArrowDown} disabled={selectedItem.locked} onClick={()=>moveLayer(-1)}/><IconButton title={selectedItem.locked?'Unlock piece':'Lock piece'} icon={LockKeyhole} active={selectedItem.locked} onClick={()=>modifyItem(selected,{locked:!selectedItem.locked})}/><label>Size<input type="range" aria-label="Furniture size" min=".2" max="3" step=".05" disabled={selectedItem.locked} value={selectedItem.scale} onChange={e=>modifyItem(selected,{scale:Number(e.target.value)})}/><span>{Math.round(selectedItem.scale*100)}%</span></label></div></div>}
      </div></aside>}
    </main>}



    {page==='stickers'&&<main className="stickerbook-page"><div className="stickerbook-header"><div><span className="eyebrow">SAVED FOR A RAINY DAY, OR ANY DAY</span><h2>A book full of possibilities.</h2><p>Pick a piece, give it a home. There’s no wrong way to make it yours.</p></div><button className="button primary" onClick={()=>fileRef.current.click()}><Upload size={17}/>Add a personal sticker</button></div><div className="stickerbook-filters"><label className="search-field"><Search size={17}/><input placeholder="A plant, a cozy chair, a favorite thing…" aria-label="Search sticker book" value={query} onChange={e=>setQuery(e.target.value)}/></label><div className="category-chips">{[{name:'All pieces',icon:Grid2X2},...CATEGORIES.slice(1),{name:'My stickers',icon:Heart}].map(({name,icon:Icon})=><button key={name} className={(name==='My stickers'?customTab:!customTab&&category===name)?'active':''} onClick={()=>{setCategory(name==='My stickers'?'All pieces':name);setCustomTab(name==='My stickers');}}><Icon size={14}/>{name}</button>)}</div></div><div className="stickerbook-grid">{displayItems.map(item=><article className="book-piece" key={item.type}><div className="book-piece-art"><TopDownPreview type={item.type} custom={item.src?item:null}/><span className="piece-category">{item.category}</span></div><h3>{item.name}</h3><p>{item.tag}</p><div className="book-piece-actions"><button className="text-button" disabled={!editable} onClick={()=>addItem(item.type)}>Find a little spot<Plus size={15}/></button>{item.src&&editable&&<IconButton title={`Remove ${item.name} from sticker book`} icon={Trash2} onClick={()=>{commit(h=>({...h,custom:h.custom.filter(c=>c.id!==item.type),items:h.items.filter(i=>i.type!==item.type)}));notify('That sticker has been removed from your book and room.');}}/>}</div></article>)}{!displayItems.length&&<div className="catalog-empty"><Leaf/><h3>A little room for something special</h3><p>Upload a favorite photo or try another search.</p></div>}</div></main>}

    <div className="game-social" role="group" aria-label="Project sharing"><SketchFrame/><button title="Share project" aria-label="Share project" onClick={openInvite}><GameIcon kind="invite"/><span>Invite</span></button></div>

    <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={handleUpload}/>
    {floorContext&&<div className="floor-context-menu" role="menu" aria-label="Floor-plan section" style={{left:floorContext.x,top:floorContext.y}}><SketchFrame/><span>Floor-plan section</span><button role="menuitem" onClick={()=>{chooseTool('select');setFloorContext(null);}}>Select & resize<span>V</span></button><button role="menuitem" onClick={()=>selectWholeFloor(floorContext.sectionId)}>Select whole floor</button><button role="menuitem" onClick={()=>{commit(h=>deleteSelection(h,{...emptySelection(),sections:[floorContext.sectionId]}));setFloorContext(null);setSelection(emptySelection());setSelectedWall(null);}}>Delete floor-plan section<kbd>⌫</kbd></button></div>}
    {toast&&<div className="toast" role="status"><LeafIcon size={17}/><span>{toast}</span><button aria-label="Dismiss notification" onClick={()=>setToast('')}><X size={14}/></button></div>}

    {modal==='rename'&&<Modal title="Name your project" eyebrow="A PLACE OF YOUR OWN" onClose={closeModal}><form onSubmit={e=>{e.preventDefault();if(!formName.trim())return;commit(h=>({...h,name:formName.trim().slice(0,80)}));setModal(null);}}><label className="form-label">Project name<input autoFocus maxLength={80} required value={formName} onChange={e=>setFormName(e.target.value)}/></label><button className="button primary full-width" disabled={!formName.trim()}><Check size={17}/>Save name</button></form></Modal>}
    {modal==='profile'&&<Modal title="Hello, little dreamer." eyebrow="A LITTLE INTRODUCTION" onClose={closeModal}><p>Make your character feel a little more like you.</p><div className="profile-preview"><svg viewBox="0 0 130 120"><Character x={65} y={75} color={profileColor} name={formName} face={profileFace} accessory={profileAccessory}/></svg></div><form onSubmit={async e=>{e.preventDefault();setBusy(true);try{await workspace.updateProfile({name:formName.trim(),color:profileColor,face:profileFace,accessory:profileAccessory});setModal(null);notify('Looking lovely. Make yourself at home.');}catch(err){notify(err.message);}finally{setBusy(false);}}}><label className="form-label">Your display name<input autoFocus required maxLength={24} value={formName} onChange={e=>setFormName(e.target.value)}/></label><label className="form-label">A favorite color</label><div className="profile-colors">{['#a2ad83','#bda080','#a0b6b1','#c29d9b','#b1a2bb','#cfb676'].map(c=><button type="button" key={c} title={`Outfit color ${c}`} aria-label={`Outfit color ${c}`} className={profileColor===c?'active':''} style={{background:c}} onClick={()=>setProfileColor(c)}>{profileColor===c&&<Check size={19}/>}</button>)}</div><label className="form-label">Custom color<input type="color" value={profileColor} onChange={e=>setProfileColor(e.target.value)}/></label><label className="form-label">Expression<select value={profileFace} onChange={e=>setProfileFace(e.target.value)}>{["smile","sleepy","surprised","plain"].map(v=><option key={v} value={v}>{v}</option>)}</select></label><label className="form-label">Accessory<select value={profileAccessory} onChange={e=>setProfileAccessory(e.target.value)}>{["none","sprout","bow","hat"].map(v=><option key={v} value={v}>{v}</option>)}</select></label><button className="button primary full-width" disabled={busy||!formName.trim()}>{busy?<LoaderCircle size={17} className="spin"/>:<Check size={17}/>}That’s a little more me</button></form></Modal>}
    {modal==='invite'&&<Modal title="Share your project" eyebrow="A LITTLE INSPIRATION TO PASS ALONG" onClose={closeModal}>
      <div className="project-share-content">
      <p className="project-share-intro">Send a project code or link to share a snapshot.</p>
      <label className="form-label">Open this snapshot as<select value={inviteRole} disabled={busy} onChange={e=>{setInviteRole(e.target.value);setInviteLink('');setShareError('');setShareProgress('');setShareCopied('');}}><option value="view">View only - look around and explore</option><option value="edit">Editable copy - build and decorate</option></select></label>
      <p className="project-share-note">Anyone with the code or link can open this snapshot, including its images. An editable snapshot gives each person their own copy. Later changes stay in your project.</p>
      {!inviteLink&&shareHosting&&!shareHosting.configured&&<p className="project-share-setup">{shareHosting.unavailable?'Shared storage could not be reached. Try again shortly, or download a project file.':<>Short project links need <a href="https://vercel.com/docs/vercel-blob/client-upload" target="_blank" rel="noreferrer">shared storage setup</a> on this site first. You can still download a project file.</>}</p>}
      {!inviteLink&&<button type="button" className="button primary full-width" onClick={()=>createInvite('link')} disabled={busy}>{busy?<LoaderCircle className="spin" size={17}/>:<Link size={17}/>} {busy?'Generating link...':'Generate link'}</button>}
      {shareProgress&&<p className="project-share-progress" role="status">{shareProgress}</p>}
      {inviteLink&&<div className="project-share-result">
        <ShareCodeField value={inviteCode} readOnly action={<button type="button" className="icon-button project-share-copy" aria-label="Copy project code" title={shareCopied==='code'?'Copied!':'Copy project code'} disabled={busy} onClick={()=>createInvite('code')}>{shareCopied==='code'?<Check size={17} aria-hidden="true"/>:<Copy size={17} aria-hidden="true"/>}</button>}/>
        <div className="project-share-link"><span>Project link</span><div className="project-share-link-control"><a href={inviteLink} target="_blank" rel="noreferrer" tabIndex={0}>{inviteLink}</a><button type="button" className="icon-button project-share-copy" aria-label="Copy project link" title={shareCopied==='link'?'Copied!':'Copy project link'} disabled={busy} onClick={()=>createInvite('link')}>{shareCopied==='link'?<Check size={17} aria-hidden="true"/>:<Copy size={17} aria-hidden="true"/>}</button></div></div>
      </div>}
      {shareError&&<p className="share-error" role="alert">{shareError}</p>}
      <div className="project-share-download"><button type="button" className="button secondary full-width" onClick={exportHome}><Download size={17}/>Download project file</button></div>
      </div>
    </Modal>}
    {modal==='upload'&&<StickerDialog busy={busy} processing={removeBg&&cutoutBusy} original={upload?.original} status={cutoutStatus} error={cutoutError} method={cutoutMethod} onMethod={chooseCutoutMethod} onStop={stopCutout} onEdit={processed=>setUpload(u=>({...u,processed,manual:true}))} strength={cutoutStrength} onStrength={value=>{setCutoutStrength(value);setUpload(u=>({...u,cloud:false,manual:false}));}} onCloud={cloudProvider?cloudCutout:undefined} cloud={!!upload?.cloud} src={removeBg?upload?.processed:upload?.original} name={upload?.name||''} removeBg={removeBg} onRemoveBg={setRemoveBg} onName={name=>setUpload(u=>({...u,name}))} cancel={closeModal} save={saveUpload}/>}
    {editingStickerId&&home.custom.some(s=>s.id===editingStickerId)&&<StickerDialog renaming src={home.custom.find(s=>s.id===editingStickerId).src} name={editingStickerName} onName={setEditingStickerName} cancel={()=>setEditingStickerId(null)} save={saveStickerRename}/>}
    {modal==='help'&&<Modal title="A little guide to feeling at home." eyebrow="THERE’S NO WRONG WAY TO MAKE IT YOURS" wide onClose={closeModal}><div className="help-grid"><div><Hammer/><h3>Dream it. Draw it.</h3><p>Build a straight divider, or place a curved divider as a line and bend it with three points. Select a divider to move it independently. Use Home outline for the floor shape.</p></div><div><Armchair/><h3>A few favorite things.</h3><p>Click or drag a piece from the collection. Select it to resize, rotate, flip, layer, or lock it. Your changes save as you go.</p></div><div><DoorOpen/><h3>Settle right in.</h3><p>Switch between Build and Decorate. Place furniture, adjust your rooms, and use the floor controls to move between levels.</p></div><div><Users/><h3>Pass it along.</h3><p>Share a project link for viewing or as an editable copy. Open saved projects from My projects, or import a downloaded project file.</p></div></div><div className="help-note"><ShieldCheck size={19}/><p>Your projects save on this browser under your username. Download a project file to keep a backup or open it on another device.</p></div><button className="button secondary full-width" onClick={exportHome}><Download size={17}/>Keep a backup of my home</button></Modal>}
    {modal==='room'&&<Modal title={home.name} eyebrow="A LITTLE PLACE TO JUST BE" onClose={closeModal}><p>{home.description}</p><div className="room-stats"><span><strong>{home.items.length}</strong>favorite things</span><span><strong>{home.walls.length}</strong>little walls</span></div><button className="button secondary full-width" onClick={openInvite}><Link size={17}/>Share project</button></Modal>}
  </div>;
}


