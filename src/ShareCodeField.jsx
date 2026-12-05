import React,{useId} from 'react';
import {projectCodeFromInput} from '../projectSharing.js';
import './shareCodes.css';

export function ShareCodeField({label='Project code',value,onChange,disabled=false,required=false,readOnly=false,action}){
  const id=useId();
  return <div className="share-code-field">
    <label htmlFor={id}>{label}</label>
    <div className={`share-code-control${action?' has-action':''}`}>
      <input id={id} className="project-code-input" type="text" value={value} disabled={disabled} required={required} readOnly={readOnly} maxLength={512} placeholder="Ab3x7Kp9" inputMode="text" enterKeyHint={readOnly?undefined:'go'} autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} onFocus={e=>{if(readOnly)e.target.select();}} onChange={e=>onChange?.(projectCodeFromInput(e.target.value)||e.target.value)} onPaste={e=>{
        if(readOnly)return;
        const code=projectCodeFromInput(e.clipboardData.getData('text'));
        if(code){e.preventDefault();onChange?.(code);}
      }}/>
      {action}
    </div>
  </div>;
}
