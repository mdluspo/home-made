import React,{useRef,useState} from 'react';
import {ArrowRight,Eye,FolderOpen,House,LoaderCircle,Plus,Upload} from 'lucide-react';
import {MAX_PROJECT_BYTES,readProjectFile} from './projectFiles.js';
import './projects.css';

function PlanThumbnail({home}){
  const outlines=home.sections?.length?home.sections.map(s=>s.points):[home.boundary];
  const points=outlines.flat(),xs=points.map(p=>p.x),ys=points.map(p=>p.y);
  const x=Math.min(...xs,0),y=Math.min(...ys,0),w=Math.max(...xs,600)-x,h=Math.max(...ys,400)-y;
  return <svg viewBox={`${x-30} ${y-30} ${w+60} ${h+60}`} aria-hidden="true">{outlines.map((ps,i)=><polygon key={i} points={ps.map(p=>`${p.x},${p.y}`).join(' ')} fill="#e8d7b1" stroke="#879575" strokeWidth="7"/>)}{home.walls.map(w=><polyline key={w.id} points={w.points.map(p=>`${p.x},${p.y}`).join(' ')} fill="none" stroke="#879575" strokeWidth="5"/>)}{home.items.map(i=><circle key={i.id} cx={i.x} cy={i.y} r="10" fill="#9dad85"/>)}</svg>;
}
export function ProjectsScreen({workspace,notify}){
  const file=useRef(null),[busy,setBusy]=useState(false);
  const run=async action=>{setBusy(true);try{await action();}catch(error){notify(error.message);}finally{setBusy(false);}};
  const importFile=async e=>{
    const chosen=e.target.files?.[0];e.target.value='';if(!chosen)return;
    if(chosen.size>MAX_PROJECT_BYTES)return notify('Choose a project file smaller than 24 MB.');
    run(async()=>{let value;try{value=JSON.parse(await chosen.text());}catch{throw new Error('Choose a valid Home, Made project file.');}await workspace.createProject(readProjectFile(value));});
  };
  return <main className="projects-screen">
    <header className="projects-header"><a className="projects-brand" href="#" onClick={e=>e.preventDefault()}><House size={28}/>home, made</a><button className="button secondary" onClick={workspace.logout}>@{workspace.profile.username}<span>Sign out</span></button></header>
    <section className="projects-content">
      <div className="projects-welcome"><div><span className="eyebrow">MAKE ROOM FOR YOUR IDEAS</span><h1>Your projects</h1><p>A little collection of places you’ve made.</p></div><div className="projects-actions"><button className="button secondary" disabled={busy} onClick={()=>file.current.click()}><Upload size={16}/>Open project file</button><button className="button primary" disabled={busy} onClick={()=>run(()=>workspace.createProject())}>{busy?<LoaderCircle className="spin" size={16}/>:<Plus size={16}/>}New project</button></div></div>
      <p className="projects-storage-note">Saved on this browser under @{workspace.profile.username}. Download a project file to keep a backup or move to another device.</p>
      {!workspace.projects.length?<section className="projects-empty"><FolderOpen size={55} strokeWidth={1}/><h2>Every home starts with an idea.</h2><p>Create your first project, or open a project file you already have.</p><button className="button primary" disabled={busy} onClick={()=>run(()=>workspace.createProject())}>Start building<ArrowRight size={16}/></button></section>:<div className="project-grid">{workspace.projects.map(p=><article className="project-card" key={p.id}><div className="project-thumbnail"><PlanThumbnail home={p.home}/></div><div className="project-card-content"><span className="eyebrow">{p.access==='view'?'SHARED · VIEW ONLY':'YOUR PROJECT'}</span><h2>{p.home.name}</h2><p>Updated {new Date(p.updatedAt).toLocaleDateString()}</p><div>{p.access!=='view'&&<button className="button primary" disabled={busy} onClick={()=>run(()=>workspace.openProject(p.id,'edit'))}><FolderOpen size={14}/>Open project</button>}<button className="button secondary" disabled={busy} onClick={()=>run(()=>workspace.openProject(p.id,'view'))}><Eye size={14}/>View project</button></div></div></article>)}</div>}
    </section><input ref={file} type="file" accept=".json,application/json" aria-label="Open project file" hidden onChange={importFile}/>
  </main>;
}
