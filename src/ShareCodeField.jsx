import React,{useId} from 'react';
import {PROJECT_SHARE_CODE} from '../projectSharing.js';
import './shareCodes.css';

export function ShareCodeField({label='Project code',value,onChange,disabled=false,required=false,readOnly=false,action}){
  const id=useId();
  return <div className="share-code-field">
    <label htmlFor={id}>{label}</label>
    <div className={`share-code-control${action?' has-action':''}`}>
      <input id={id} className="project-code-input" type="text" value={value} disabled={disabled} required={required} readOnly={readOnly} minLength={8} maxLength={8} pattern="[A-Za-z0-9]{8}" placeholder="Ab3x7Kp9" autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} onFocus={e=>{if(readOnly)e.target.select();}} onChange={e=>onChange?.(e.target.value)} onPaste={e=>{
        if(readOnly)return;
        const code=e.clipboardData.getData('text').trim();
        if(PROJECT_SHARE_CODE.test(code)){e.preventDefault();onChange?.(code);}
      }}/>
      {action}
    </div>
  </div>;
}
