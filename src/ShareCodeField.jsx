import React,{useId} from 'react';
import {PROJECT_SHARE_CODE} from '../projectSharing.js';
import './shareCodes.css';

export function ShareCodeField({label='Project code',value,onChange,disabled=false,required=false,readOnly=false}){
  const id=useId();
  return <div className="share-code-field">
    <label htmlFor={id}>{label}</label>
    <input id={id} className="project-code-input" type="text" value={value} disabled={disabled} required={required} readOnly={readOnly} minLength={8} maxLength={8} pattern="[A-Za-z0-9]{8}" placeholder="Ab3x7Kp9" autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} aria-describedby={`${id}-hint`} onFocus={e=>{if(readOnly)e.target.select();}} onChange={e=>onChange?.(e.target.value)} onPaste={e=>{
      if(readOnly)return;
      const code=e.clipboardData.getData('text').trim();
      if(PROJECT_SHARE_CODE.test(code)){e.preventDefault();onChange?.(code);}
    }}/>
    <small id={`${id}-hint`}>8 characters. Capitalization matters.</small>
  </div>;
}
