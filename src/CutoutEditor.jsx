import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {Eraser,Eye,Paintbrush,Undo2} from 'lucide-react';
import './cutout.css';

export function CutoutEditor({src,original,onChange,disabled=false}){
  const canvas=useRef(null),view=useRef(null),source=useRef(null),stroke=useRef(null),undo=useRef([]),lastExport=useRef(null),restoreLayer=useRef(null);
  const [tool,setTool]=useState('view'),[radius,setRadius]=useState(10),[zoom,setZoom]=useState(1),[compare,setCompare]=useState(false),[revision,setRevision]=useState(0);
  const [imageSize,setImageSize]=useState({width:1,height:1}),[viewSize,setViewSize]=useState({width:300,height:280});
  useLayoutEffect(()=>{
    const element=view.current;
    const update=()=>setViewSize({width:element.clientWidth,height:element.clientHeight});
    update();const observer=new ResizeObserver(update);observer.observe(element);
    return()=>observer.disconnect();
  },[]);
  useEffect(()=>{setZoom(1);setCompare(false);view.current?.scrollTo(0,0);},[original]);
  useEffect(()=>{
    if(!src||src===lastExport.current)return;
    let cancelled=false;
    const image=new Image();image.onload=()=>{
      if(cancelled||!canvas.current)return;
      const el=canvas.current;el.width=image.width;el.height=image.height;el.getContext('2d',{willReadFrequently:true}).drawImage(image,0,0);
      setImageSize({width:image.width,height:image.height});
      undo.current=[];setRevision(r=>r+1);
    };image.src=src;
    return()=>{cancelled=true;};
  },[src]);
  useEffect(()=>{
    let cancelled=false;const image=new Image();image.onload=()=>{if(!cancelled)source.current=image;};image.src=original;
    return()=>{cancelled=true;source.current=null;};
  },[original]);
  const publish=()=>{const value=canvas.current.toDataURL('image/png');lastExport.current=value;onChange(value);setRevision(r=>r+1);};
  const point=e=>{const el=canvas.current,box=el.getBoundingClientRect();return {x:(e.clientX-box.left)*el.width/box.width,y:(e.clientY-box.top)*el.height/box.height,r:radius*el.width/box.width};};
  const stamp=p=>{
    const el=canvas.current,ctx=el.getContext('2d');ctx.save();
    if(tool==='erase'){
      ctx.globalCompositeOperation='destination-out';
      const gradient=ctx.createRadialGradient(p.x,p.y,p.r*.75,p.x,p.y,p.r);gradient.addColorStop(0,'#000');gradient.addColorStop(1,'#0000');ctx.fillStyle=gradient;ctx.fillRect(p.x-p.r,p.y-p.r,p.r*2,p.r*2);
    }else if(source.current){
      const layer=restoreLayer.current||(restoreLayer.current=document.createElement('canvas'));
      layer.width=el.width;layer.height=el.height;
      const layerCtx=layer.getContext('2d');layerCtx.clearRect(0,0,layer.width,layer.height);layerCtx.drawImage(source.current,0,0,el.width,el.height);
      layerCtx.globalCompositeOperation='destination-in';
      const mask=layerCtx.createRadialGradient(p.x,p.y,p.r*.5,p.x,p.y,p.r);
      mask.addColorStop(0,'#fff');mask.addColorStop(.82,'#fff');mask.addColorStop(1,'#0000');
      layerCtx.fillStyle=mask;layerCtx.beginPath();layerCtx.arc(p.x,p.y,p.r,0,Math.PI*2);layerCtx.fill();
      ctx.globalCompositeOperation='source-over';ctx.drawImage(layer,0,0);
    }
    ctx.restore();
  };
  const fit=Math.max(.001,Math.min(Math.max(1,viewSize.width-32)/imageSize.width,Math.max(1,viewSize.height-32)/imageSize.height));
  const displayWidth=imageSize.width*fit*zoom,displayHeight=imageSize.height*fit*zoom;
  return <section className="cutout-editor" aria-label="Refine sticker cutout" data-revision={revision}>
    <div className="cutout-tools" role="group" aria-label="Cutout tools">
      <button type="button" disabled={disabled} aria-pressed={tool==='view'} onClick={()=>setTool('view')}><Eye size={14}/>Preview</button>
      <button type="button" disabled={disabled} aria-pressed={tool==='erase'} onClick={()=>{setTool('erase');setCompare(false);}}><Eraser size={14}/>Erase</button>
      <button type="button" disabled={disabled} aria-pressed={tool==='restore'} onClick={()=>{setTool('restore');setCompare(false);}}><Paintbrush size={14}/>Restore</button>
      <button type="button" aria-label="Undo cutout brush" disabled={disabled||!undo.current.length} onClick={()=>{canvas.current.getContext('2d').putImageData(undo.current.pop(),0,0);publish();}}><Undo2 size={14}/></button>
      <button type="button" disabled={disabled} aria-pressed={compare} onClick={()=>setCompare(v=>!v)}>Original</button>
    </div>
    <div ref={view} className={`cutout-view tool-${tool}`}>
      <div className="cutout-surface" style={{width:displayWidth+32,height:displayHeight+32}}>
      <div className="cutout-stage" style={{width:displayWidth,height:displayHeight}}>
        {tool==='restore'&&<img className="cutout-restore-guide" src={original} alt="Original image guide for restore"/>}
        <canvas ref={canvas} aria-label="Sticker cutout canvas" style={{visibility:compare?'hidden':'visible',touchAction:tool==='view'?'auto':'none'}} onPointerDown={e=>{
          if(disabled||compare||tool==='view')return;e.preventDefault();const el=canvas.current;undo.current.push(el.getContext('2d').getImageData(0,0,el.width,el.height));if(undo.current.length>6)undo.current.shift();el.setPointerCapture(e.pointerId);stroke.current=point(e);stamp(stroke.current);
        }} onPointerMove={e=>{
          if(!stroke.current)return;const next=point(e),last=stroke.current,steps=Math.max(1,Math.ceil(Math.hypot(next.x-last.x,next.y-last.y)/(next.r*.25)));
          for(let i=1;i<=steps;i++)stamp({x:last.x+(next.x-last.x)*i/steps,y:last.y+(next.y-last.y)*i/steps,r:next.r});stroke.current=next;
        }} onPointerUp={()=>{if(stroke.current){stroke.current=null;publish();}}} onPointerCancel={()=>{if(stroke.current){stroke.current=null;publish();}}}/>
        {compare&&<img className="cutout-original" src={original} alt="Original before background removal"/>}
      </div>
      </div>
    </div>
    <div className="cutout-adjustments">
      {tool!=='view'&&<label>Brush<input type="range" aria-label="Cutout brush size" min="2" max="45" value={radius} onChange={e=>setRadius(Number(e.target.value))}/></label>}
      <label>Zoom<input type="range" aria-label="Cutout preview zoom" min=".25" max="3" step=".25" value={zoom} onChange={e=>setZoom(Number(e.target.value))}/><span>{Math.round(zoom*100)}%</span><button type="button" className="cutout-fit" aria-label="Fit entire sticker in preview" onClick={()=>{setZoom(1);view.current?.scrollTo(0,0);}}>Fit</button></label>
    </div>
  </section>;
}
