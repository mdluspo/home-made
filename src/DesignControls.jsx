import React from 'react';
import {RotateCcw} from 'lucide-react';
import {finishColor,MATERIAL_FINISHES} from './design.js';
import {furnitureFinishMaterials} from './furnitureGeometry.js';
import {ColorPicker} from './ColorPicker.jsx';

export function FinishPicker({item,disabled,onChange}){
  if(item.type==='fence')return <div className="finish-picker" role="group" aria-label="Fence color"><strong>Wooden fence</strong><ColorPicker key={item.id} label="Custom wood color" color={item.fenceColor||'#bb966d'} disabled={disabled} onChange={color=>onChange({fenceColor:color})}/><button className="text-button" type="button" disabled={disabled} onClick={()=>onChange({fenceColor:'#bb966d'})}><RotateCcw size={13}/>Natural wood</button></div>;
  const names={wood:'Wood finish',fabric:'Fabric / accent',metal:'Metal / paint',ceramic:'Ceramic / stone',glass:'Glass tint'};
  const groups=furnitureFinishMaterials(item.type);
  if(!groups.length)return <div className="finish-picker"><p className="finish-note">Uploaded stickers keep their original colors.</p></div>;
  const preset=(material,value)=>{
    const finish={...item.finish,[material]:value};delete finish[`${material}Color`];
    onChange({finish});
  };
  return <div className="finish-picker" role="group" aria-label="Furniture finishes"><strong>Make it yours</strong>{groups.map(({material,color})=><div className="finish-material" key={material}><span>{names[material]}</span><div className="finish-swatches" role="group" aria-label={`${names[material]} presets`}>{MATERIAL_FINISHES[material].map(f=>{
    const active=!item.finish?.[`${material}Color`]&&item.finish?.[material]===f.id;
    return <button key={f.id} type="button" title={f.name} aria-label={`${names[material]}: ${f.name}`} aria-pressed={active} disabled={disabled} className={active?'active':''} style={{backgroundColor:f.color}} onClick={()=>preset(material,f.id)}/>;
  })}</div><ColorPicker key={`${item.id}-${material}`} label={`Custom ${material} color`} color={finishColor(item.finish,material,item.type)||color} disabled={disabled} onChange={value=>onChange({finish:{...item.finish,[`${material}Color`]:value}})}/></div>)}<button className="text-button" type="button" disabled={disabled} onClick={()=>onChange({finish:{}})}><RotateCcw size={13}/>Original colors</button></div>;
}

