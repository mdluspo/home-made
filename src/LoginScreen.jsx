import React,{useState} from 'react';
import {ArrowRight,House,LoaderCircle,Sprout} from 'lucide-react';
import {SketchFrame} from './SketchFrame.jsx';
import {ShareCodeField} from './ShareCodeField.jsx';
import {PROJECT_SHARE_CODE} from '../projectSharing.js';
import './login.css';

export function LoginScreen({login,loading,error}){
  const [username,setUsername]=useState(()=>{try{return localStorage.getItem('homemade-username')||'';}catch{return '';}});
  const [projectCode,setProjectCode]=useState('');
  return <main className="login-screen">
    <section className="login-card" aria-labelledby="login-title">
      <SketchFrame/>
      <div className="login-illustration" aria-hidden="true"><Sprout size={24}/><House size={72} strokeWidth={1.2}/><Sprout size={34}/></div>
      <span className="eyebrow">A LITTLE PLACE TO CALL YOUR OWN</span>
      <h1 id="login-title">home, made</h1>
      <p>Draw a floor plan. Make it your own.<br/>Step inside and explore.</p>
      <form onSubmit={e=>{e.preventDefault();if(!loading)login(username,projectCode);}}>
        <label className="form-label" htmlFor="login-username">Your username</label>
        <input id="login-username" autoFocus autoComplete="username" autoCapitalize="none" spellCheck={false} required minLength={2} maxLength={24} pattern="[a-zA-Z0-9_][a-zA-Z0-9_\-]{1,23}" placeholder="e.g. little_builder" value={username} onChange={e=>setUsername(e.target.value)} disabled={loading} aria-describedby="login-hint login-error"/>
        <small id="login-hint">Use the same username to find your projects on this browser.</small>
        <div className="login-share-code"><ShareCodeField label="Project code (optional)" value={projectCode} onChange={setProjectCode} disabled={loading}/></div>
        <p id="login-error" className="login-error" role="alert">{error}</p>
        <button className="button primary full-width" disabled={loading||username.trim().length<2||!!projectCode.trim()&&!PROJECT_SHARE_CODE.test(projectCode.trim())}>{loading?<LoaderCircle size={18} className="spin"/>:<House size={18}/>}<span>{loading?(projectCode.trim()?'Opening shared project…':'Opening your projects…'):(projectCode.trim()?'Open shared project':'Open my projects')}</span>{!loading&&<ArrowRight size={17}/>}</button>
      </form>
      <small className="login-footnote">Your projects save on this device. Share a little inspiration with a project code or link.</small>
    </section>
  </main>;
}
