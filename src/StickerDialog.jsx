import React,{useEffect,useRef} from 'react';
import {Feather,LoaderCircle,Plus,Scissors,Trash2} from 'lucide-react';
import {TopDownPreview} from './TopDown.jsx';
import {CutoutEditor} from './CutoutEditor.jsx';

export function StickerDialog({busy=false,processing=false,src,original,name,onName,cancel,save,removeBg,onRemoveBg,strength=45,onStrength,onCloud,cloud=false,renaming=false,method='ai',onMethod,onStop,onEdit,status,error}){
  const dialog=useRef(null),input=useRef(null);
  useEffect(()=>{
    const previous=document.activeElement;
    (input.current||dialog.current)?.focus();
    return ()=>previous?.isConnected&&previous.focus();
  },[busy]);
  return <div className="sticker-upload-overlay"><form ref={dialog} className="sticker-upload-card" role="dialog" aria-modal="true" aria-label={renaming?'Rename sticker':'Name your sticker'} tabIndex={-1} onSubmit={e=>{e.preventDefault();if(!busy&&!processing&&name.trim())save();}} onKeyDown={e=>{
    e.stopPropagation();
    if(e.key==='Escape'){e.preventDefault();cancel();}
    if(e.key==='Tab'){
      const controls=[...e.currentTarget.querySelectorAll('button:not(:disabled),input:not(:disabled)')],first=controls[0],last=controls.at(-1);
      if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}
      else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}
    }
  }}>
    {original&&src&&!busy&&removeBg?<CutoutEditor src={src} original={original} onChange={onEdit} disabled={processing}/>:<div className="sticker-floating-preview" aria-busy={busy||processing}>{busy?<LoaderCircle className="spin" aria-label="Preparing sticker"/>:<img src={src} alt="Sticker preview"/>}</div>}
    {status&&<p className="cutout-status" role="status">{processing&&<LoaderCircle className="spin" size={13}/>} {status} {processing&&onStop&&<button type="button" className="text-button" onClick={onStop}>Stop processing</button>}</p>}
    {error&&<p className="cutout-error" role="alert">{error}</p>}
    <input ref={input} className="sticker-name-input" aria-label="Sticker name" placeholder="Name your sticker" required maxLength={40} value={name} disabled={busy} onChange={e=>onName(e.target.value)}/>
    {onRemoveBg&&<label className="sticker-upload-options"><input type="checkbox" checked={removeBg} onChange={e=>onRemoveBg(e.target.checked)}/><span>Remove background</span></label>}
    {onMethod&&removeBg&&<div className="cutout-methods"><button type="button" className="button secondary" disabled={busy||processing} onClick={()=>onMethod('ai')}><Scissors size={13}/>Remove background</button><button type="button" className="button secondary" disabled={busy||processing} onClick={()=>onMethod('quick')}>Quick cleanup</button>{onCloud&&<button type="button" className="button secondary" disabled={busy||processing||cloud} onClick={onCloud}>{cloud?'Cleanup complete':'Detailed cleanup'}</button>}</div>}
    {onStrength&&removeBg&&!cloud&&method==='quick'&&<label className="sticker-cleanup-strength"><span>Background strength</span><input type="range" aria-label="Background removal strength" min="0" max="100" step="1" value={strength} disabled={busy} onChange={e=>onStrength(Number(e.target.value))}/><small>Gentle keeps more detail. Strong removes more background.</small></label>}
    <div className="sticker-upload-actions"><button type="button" className="button secondary" onClick={cancel}>Cancel</button><button type="submit" className="button primary" disabled={busy||processing||!name.trim()}>OK</button></div>
  </form></div>;
}

// The rename action is a sibling of the placement button, never nested inside
// it. Its fixed width is reserved before the name is ellipsized.
export function FurnitureCard({item,selected,editable,onPlace,onRename,onRefine,onDelete}){
  return <article className={`furniture-card ${selected?'selected':''}`}>
    <button type="button" className="furniture-place-button" disabled={!editable} draggable={editable&&item.type!=='fence'} onDragStart={e=>{e.dataTransfer.setData('application/home-made',item.type);e.dataTransfer.effectAllowed='copy';}} onClick={onPlace} title={item.type==='fence'?'Wooden fence — click to draw connected segments':`${item.name} — click to place, or drag into your room`}>
      <span className="furniture-card-art"><TopDownPreview type={item.type} custom={item.src?item:null}/><span className="add-piece"><Plus size={13}/></span></span>
    </button>
    <div className="furniture-name-row"><button type="button" className="furniture-name" title={item.name} disabled={!editable} onClick={onPlace}>{item.name}</button>{item.src&&<><button className="sticker-delete-button" type="button" title={`Delete ${item.name}`} aria-label={`Delete ${item.name}`} disabled={!editable} onClick={onDelete}><Trash2 size={14}/></button><button className="sticker-rename-button" type="button" title={`Rename ${item.name}`} aria-label={`Rename ${item.name}`} disabled={!editable} onClick={onRename}><Feather size={14}/></button></>}</div>
    <span className="furniture-subtitle">{item.tag}</span>
    {item.src&&onRefine&&<button type="button" className="text-button" disabled={!editable} onClick={onRefine} title={`Refine cutout of ${item.name}`}><Scissors size={12}/>Refine cutout</button>}
  </article>;
}
