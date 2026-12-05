import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {SketchFrame} from './SketchFrame.jsx';

// One paper-style tooltip for named controls, without clipping inside drawers
// or canvas toolbars. Touch interactions keep their normal tap behavior.
export function ControlTooltips(){
  const [hint,setHint]=useState(null),[position,setPosition]=useState(null),ref=useRef(null);
  useEffect(()=>{
    let control=null,timer=null,originalTitle=null,originalDescription=null;
    const hide=()=>{
      clearTimeout(timer);
      if(control){
        if(originalTitle!==null&&!control.hasAttribute('title'))control.setAttribute('title',originalTitle);
        if(originalDescription===null)control.removeAttribute('aria-describedby');
        else control.setAttribute('aria-describedby',originalDescription);
      }
      control=null;setHint(null);setPosition(null);
    };
    const show=element=>{
      const next=element instanceof Element?element.closest('button[aria-label],button[title],[data-tooltip]'):null;
      // The tool rail already uses this same paper treatment beside its groups.
      if(next===control)return;
      hide();
      if(!next||next.closest('.tool-rail,[inert],[aria-hidden="true"]'))return;
      const label=next.getAttribute('data-tooltip')||next.getAttribute('title')||next.getAttribute('aria-label');
      if(!label)return;
      control=next;originalTitle=next.getAttribute('title');originalDescription=next.getAttribute('aria-describedby');
      next.removeAttribute('title');
      timer=setTimeout(()=>{
        if(!next.isConnected||next.closest('[inert],[aria-hidden="true"]'))return hide();
        next.setAttribute('aria-describedby',[originalDescription,'editor-control-tooltip'].filter(Boolean).join(' '));
        setHint({label,rect:next.getBoundingClientRect()});
      },220);
    };
    const over=e=>{if(e.pointerType!=='touch')show(e.target);};
    const out=e=>{if(control&&!control.contains(e.relatedTarget))hide();};
    const focus=e=>{if(e.target.matches?.(':focus-visible'))show(e.target);};
    const blur=e=>{if(control?.contains(e.target))hide();};
    const key=e=>{if(e.key==='Escape')hide();};
    document.addEventListener('pointerover',over);document.addEventListener('pointerout',out);
    document.addEventListener('pointerdown',hide,true);document.addEventListener('focusin',focus);document.addEventListener('focusout',blur);
    document.addEventListener('keydown',key);document.addEventListener('scroll',hide,true);window.addEventListener('resize',hide);window.addEventListener('blur',hide);
    return()=>{
      hide();document.removeEventListener('pointerover',over);document.removeEventListener('pointerout',out);
      document.removeEventListener('pointerdown',hide,true);document.removeEventListener('focusin',focus);document.removeEventListener('focusout',blur);
      document.removeEventListener('keydown',key);document.removeEventListener('scroll',hide,true);window.removeEventListener('resize',hide);window.removeEventListener('blur',hide);
    };
  },[]);
  useLayoutEffect(()=>{
    if(!hint||!ref.current)return;
    const viewport=window.visualViewport,left=viewport?.offsetLeft||0,top=viewport?.offsetTop||0;
    const width=viewport?.width||window.innerWidth,height=viewport?.height||window.innerHeight;
    const box=ref.current.getBoundingClientRect(),rect=hint.rect;
    setPosition({left:Math.max(left+8,Math.min(left+width-box.width-8,rect.left+(rect.width-box.width)/2)),top:Math.max(top+8,Math.min(top+height-box.height-8,rect.top-box.height-9>=top+8?rect.top-box.height-9:rect.bottom+9))});
  },[hint]);
  return hint?createPortal(<div ref={ref} id="editor-control-tooltip" className="control-tooltip" role="tooltip" style={{...position,visibility:position?'visible':'hidden'}}><SketchFrame/><span>{hint.label}</span></div>,document.body):null;
}
