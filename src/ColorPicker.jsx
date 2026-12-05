import React,{useEffect,useId,useRef,useState} from 'react';

const clamp=(value,min=0,max=1)=>Math.max(min,Math.min(max,value));
const normalizeHex=value=>{
  const hex=value.trim().replace(/^#/,'');
  if(/^[a-f\d]{3}$/i.test(hex))return '#'+[...hex].map(c=>c+c).join('').toLowerCase();
  return /^[a-f\d]{6}$/i.test(hex)?'#'+hex.toLowerCase():null;
};
function hexToHsv(hex){
  const [r,g,b]=hex.slice(1).match(/../g).map(c=>parseInt(c,16)/255),max=Math.max(r,g,b),min=Math.min(r,g,b),delta=max-min;
  const h=!delta?0:max===r?((g-b)/delta+6)%6:max===g?(b-r)/delta+2:(r-g)/delta+4;
  return {h:h*60,s:max?delta/max:0,v:max};
}
function hsvToHex({h,s,v}){
  const channel=n=>{const k=(n+h/60)%6;return Math.round((v-v*s*Math.max(0,Math.min(k,4-k,1)))*255).toString(16).padStart(2,'0');};
  return '#'+channel(5)+channel(3)+channel(1);
}

// Keep a drag local until release so one gesture creates one undo step.
export function ColorPicker({label='Custom color',color='#c8a577',disabled=false,onChange}){
  const id=useId(),current=normalizeHex(color)||'#c8a577';
  const [hsv,setHsv]=useState(()=>hexToHsv(current)),[hex,setHex]=useState(current),[invalid,setInvalid]=useState(false);
  const draft=useRef(hsv),pending=useRef(false),drag=useRef(null);
  useEffect(()=>{
    const next=hexToHsv(current);draft.current=next;pending.current=false;drag.current=null;setHsv(next);setHex(current);setInvalid(false);
  },[current]);
  const preview=next=>{
    draft.current=next;pending.current=true;setHsv(next);setHex(hsvToHex(next));setInvalid(false);
  };
  const apply=()=>{
    if(disabled||!pending.current)return;
    pending.current=false;
    const next=hsvToHex(draft.current);if(next!==current)onChange(next);
  };
  const pick=(event,kind)=>{
    const box=event.currentTarget.getBoundingClientRect();
    if(kind==='hue'){
      const angle=(Math.atan2(event.clientY-box.top-box.height/2,event.clientX-box.left-box.width/2)*180/Math.PI+450)%360;
      preview({...draft.current,h:angle});
    }else preview({...draft.current,s:clamp((event.clientX-box.left)/box.width),v:1-clamp((event.clientY-box.top)/box.height)});
  };
  const pointer=(kind)=>({
    onPointerDown:event=>{
      if(disabled||event.button!==0)return;
      event.preventDefault();event.currentTarget.focus();drag.current=event.pointerId;event.currentTarget.setPointerCapture(event.pointerId);pick(event,kind);
    },
    onPointerMove:event=>{if(!disabled&&drag.current===event.pointerId)pick(event,kind);},
    onPointerUp:event=>{
      if(drag.current!==event.pointerId)return;
      pick(event,kind);drag.current=null;apply();event.currentTarget.releasePointerCapture(event.pointerId);
    },
    onPointerCancel:()=>{drag.current=null;pending.current=false;const next=hexToHsv(current);draft.current=next;setHsv(next);setHex(current);},
    onLostPointerCapture:()=>{if(drag.current!==null){drag.current=null;apply();}},
  });
  const hueKey=event=>{
    if(disabled)return;
    const step=event.shiftKey?10:1;
    const next=event.key==='Home'?0:event.key==='End'?359:['ArrowRight','ArrowUp'].includes(event.key)?(draft.current.h+step)%360:['ArrowLeft','ArrowDown'].includes(event.key)?(draft.current.h-step+360)%360:null;
    if(next!==null){event.preventDefault();preview({...draft.current,h:next});apply();}
  };
  const enterHex=()=>{
    if(disabled)return;
    const next=normalizeHex(hex);
    if(!next){setInvalid(true);return;}
    preview(hexToHsv(next));apply();
  };
  const range=(key,name)=><label className="color-picker-range" htmlFor={`${id}-${key}`}><span>{name}</span><input id={`${id}-${key}`} type="range" min="0" max="100" step="1" aria-label={`${label} ${name.toLowerCase()}`} disabled={disabled} value={Math.round(hsv[key]*100)} onChange={event=>preview({...draft.current,[key]:Number(event.target.value)/100})} onPointerUp={apply} onKeyUp={apply} onBlur={apply}/><output htmlFor={`${id}-${key}`}>{Math.round(hsv[key]*100)}%</output></label>;
  return <details className={`color-picker${disabled?' is-disabled':''}`} onKeyDown={event=>{if(event.key!=='Escape')event.stopPropagation();}}>
    <summary><span className="color-picker-preview" style={{backgroundColor:hsvToHex(hsv)}} aria-hidden="true"/>{label}</summary>
    <div className="color-picker-body">
      <div className="color-picker-wheel">
        <div className="color-picker-hue" role="slider" tabIndex={disabled?-1:0} aria-label={`${label} hue`} aria-valuemin="0" aria-valuemax="359" aria-valuenow={Math.min(359,Math.round(hsv.h))} aria-valuetext={`${Math.round(hsv.h)} degrees`} aria-disabled={disabled} onKeyDown={hueKey} {...pointer('hue')}>
          <span className="color-picker-hue-thumb" style={{left:`${50+43*Math.sin(hsv.h*Math.PI/180)}%`,top:`${50-43*Math.cos(hsv.h*Math.PI/180)}%`}}/>
        </div>
        <div className="color-picker-sv" aria-hidden="true" style={{backgroundColor:`hsl(${hsv.h} 100% 50%)`}} {...pointer('sv')}><span className="color-picker-sv-thumb" style={{left:`${hsv.s*100}%`,top:`${(1-hsv.v)*100}%`}}/></div>
      </div>
      <div className="color-picker-ranges">{range('s','Saturation')}{range('v','Brightness')}</div>
      <div className="color-picker-entry">
        <label htmlFor={`${id}-hex`}>Hex<input id={`${id}-hex`} type="text" spellCheck="false" autoComplete="off" autoCapitalize="none" maxLength="7" value={hex} disabled={disabled} aria-invalid={invalid} aria-describedby={invalid?`${id}-error`:undefined} onChange={event=>{setHex(event.target.value);setInvalid(false);}} onBlur={enterHex} onKeyDown={event=>{if(event.key==='Enter'){event.preventDefault();enterHex();}if(event.key==='Escape'){setHex(current);setInvalid(false);}}}/></label>
        <label htmlFor={`${id}-native`}>Device picker<input id={`${id}-native`} type="color" value={hsvToHex(hsv)} disabled={disabled} aria-label={`${label} device color picker`} onChange={event=>preview(hexToHsv(event.target.value))} onBlur={apply}/></label>
        <button className="color-picker-apply" type="button" disabled={disabled||invalid} onClick={()=>{if(pending.current)apply();else enterHex();}}>Apply</button>
      </div>
      {invalid&&<p id={`${id}-error`} className="color-picker-error" role="alert">Enter a hex color, such as #7aa4cf.</p>}
    </div>
  </details>;
}
