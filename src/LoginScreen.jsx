import React,{useState} from 'react';
import {ArrowRight,House,LoaderCircle,Sprout,Users} from 'lucide-react';
import {SketchFrame} from './SketchFrame.jsx';
import './login.css';

export function LoginScreen({login,loading,error}){
  const [username,setUsername]=useState(()=>{try{return localStorage.getItem('homemade-username')||'';}catch{return '';}});
  return <main className="login-screen">
    <section className="login-card" aria-labelledby="login-title">
      <SketchFrame/>
      <div className="login-illustration" aria-hidden="true"><Sprout size={24}/><House size={72} strokeWidth={1.2}/><Sprout size={34}/></div>
      <span className="eyebrow">A LITTLE PLACE TO CALL YOUR OWN</span>
      <h1 id="login-title">home, made</h1>
      <p>Build a home. Meet your neighbors.<br/>Make a little world together.</p>
      <form onSubmit={e=>{e.preventDefault();if(!loading)login(username);}}>
        <label className="form-label" htmlFor="login-username">Your username</label>
        <input id="login-username" autoFocus autoComplete="username" autoCapitalize="none" spellCheck={false} required minLength={2} maxLength={24} pattern="[a-zA-Z0-9_][a-zA-Z0-9_\-]{1,23}" placeholder="e.g. little_builder" value={username} onChange={e=>setUsername(e.target.value)} disabled={loading} aria-describedby="login-hint login-error"/>
        <small id="login-hint">Just a username to join. Use the same name to return to your home.</small>
        <p id="login-error" className="login-error" role="alert">{error}</p>
        <button className="button primary full-width" disabled={loading||username.trim().length<2}>{loading?<LoaderCircle size={18} className="spin"/>:<Users size={18}/>}<span>{loading?'Joining the neighborhood…':'Join the neighborhood'}</span>{!loading&&<ArrowRight size={17}/>}</button>
      </form>
      <small className="login-footnote">Open another tab with a different username to play together.</small>
    </section>
  </main>;
}
