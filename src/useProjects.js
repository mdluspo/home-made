import {useCallback,useEffect,useRef,useState} from 'react';
import {initialHome,normalizePlan} from './model.js';
import {linkFloorBlueprints} from './floors.js';
import {recordHistory,travelHistory} from './history.js';
import {projectStorage as storage} from './projectStorage.js';
import {makeProject,normalizeProjectHome,readProjectCode,readProjectLink,usernameId} from './projectFiles.js';
import {toggleDoors} from './doors.js';

export function useProjects(notify){
  const [profile,setProfile]=useState(null),[projects,setProjects]=useState([]),[project,setProject]=useState(null);
  const [home,setHome]=useState(initialHome),[history,setHistory]=useState({past:[],future:[]});
  const [loggingIn,setLoggingIn]=useState(false),[loginError,setLoginError]=useState(''),[status,setStatus]=useState('Saved');
  const current=useRef(null),historyRef=useRef(history),profileRef=useRef(null),queue=useRef(Promise.resolve()),pending=useRef(0),notifyRef=useRef(notify),saveFailed=useRef(false);
  notifyRef.current=notify;
  const updateHistory=value=>{historyRef.current=value;setHistory(value);};
  const display=value=>{current.current=value;setProject(value);setHome(value?.home||initialHome());updateHistory({past:[],future:[]});};
  const list=async id=>(await storage.all('projects')).filter(p=>p.owner===id).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));
  const persist=useCallback(value=>{
    current.current=value;setProject(value);setHome(value.home);setProjects(ps=>[value,...ps.filter(p=>p.id!==value.id)]);setStatus('Saving');pending.current++;
    queue.current=queue.current.then(()=>storage.put('projects',value)).then(()=>{saveFailed.current=false;}).catch(error=>{saveFailed.current=true;notifyRef.current(error.message);}).finally(()=>{pending.current--;if(!pending.current)setStatus(saveFailed.current?'Not saved':'Saved');});
    return queue.current;
  },[]);
  useEffect(()=>{
    if(!profile)return;
    const acceptLink=async()=>{
      try{
        await queue.current;if(saveFailed.current)throw new Error('Download your current project before opening another.');
        const shared=await readProjectLink(location.hash);if(!shared)return;
        const imported=makeProject(profile.id,shared.home,shared.access);await storage.put('projects',imported);
        setProjects(ps=>[imported,...ps]);display(imported);const url=new URL(location.href);url.hash='';window.history.replaceState({},'',url);
      }catch(error){notifyRef.current(error.message);}
    };
    window.addEventListener('hashchange',acceptLink);return()=>window.removeEventListener('hashchange',acceptLink);
  },[profile?.id]);
  useEffect(()=>{const warn=e=>{if(pending.current||saveFailed.current){e.preventDefault();e.returnValue='';}};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);},[]);
  const login=async username=>{
    setLoggingIn(true);setLoginError('');
    try{
      const id=usernameId(username),saved=await storage.get('profiles',id);
      const next=saved||{id,username:username.trim(),name:username.trim(),color:'#a2ad83',face:'smile',accessory:'none'};
      await storage.put('profiles',next);profileRef.current=next;
      try{localStorage.setItem('homemade-username',next.username);}catch{/* IndexedDB remains the project store. */}
      let owned=await list(id);
      // Import the previous local server's homes once, without requiring a server in production.
      if(import.meta.env.DEV&&!saved){
        try{
          const response=await fetch('/api/legacy-projects?username='+encodeURIComponent(next.username),{signal:AbortSignal.timeout(2000)});
          if(response.ok){const legacy=await response.json();for(const h of legacy.homes||[])await storage.put('projects',makeProject(id,h));
            if(legacy.profileId){const draft=JSON.parse(localStorage.getItem('homemade-draft:'+legacy.profileId)||'null');if(draft)await storage.put('projects',makeProject(id,draft));}
            owned=await list(id);
          }
        }catch{/* Existing project files can also be opened manually. */}
      }
      let shared;
      try{shared=await readProjectLink(location.hash);}catch(error){notifyRef.current(error.message);}
      if(shared){const imported=makeProject(id,shared.home,shared.access);await storage.put('projects',imported);owned=[imported,...owned];display(imported);const url=new URL(location.href);url.hash='';window.history.replaceState({},'',url);}
      else display(null);
      setProjects(owned);setProfile(next);setStatus('Saved');
    }catch(error){setLoginError(error.message);profileRef.current=null;}
    finally{setLoggingIn(false);}
  };
  const commit=useCallback(updater=>{
    const old=current.current;if(!old||old.access==='view')return;
    const changed=typeof updater==='function'?updater(old.home):updater;
    const structural=['boundary','walls','sections','openings'].some(key=>changed[key]!==old.home[key]);
    const next=structural?linkFloorBlueprints(normalizePlan(changed)):changed.blueprints!==old.home.blueprints?linkFloorBlueprints(changed):changed;
    if(JSON.stringify(next)===JSON.stringify(old.home))return;
    updateHistory(recordHistory(historyRef.current,old.home));persist({...old,home:next,updatedAt:new Date().toISOString()});
  },[persist]);
  const toggleDoor=useCallback(id=>{
    const old=current.current;if(!old)return;
    const home=toggleDoors(old.home,id);if(home===old.home)return;
    if(old.access==='view'){current.current={...old,home};setHome(home);return;}
    commit(home);
  },[commit]);
  const travel=direction=>{const old=current.current;if(!old||old.access==='view')return;const entry=travelHistory(historyRef.current,old.home,direction);if(entry){updateHistory(entry.history);persist({...old,home:entry.state,updatedAt:new Date().toISOString()});}};
  const undo=useCallback(()=>travel('undo'),[persist]),redo=useCallback(()=>travel('redo'),[persist]);
  const waitForSave=async()=>{await queue.current;if(saveFailed.current)throw new Error('Download this project before leaving. Your last changes could not be saved on this device.');};
  const createProject=async home=>{await waitForSave();const next=makeProject(profileRef.current.id,home);await storage.put('projects',next);setProjects(ps=>[next,...ps]);display(next);setStatus('Saved');return next;};
  const openProjectCode=async(code,{onProgress=()=>{}}={})=>{
    await waitForSave();
    const owner=profileRef.current?.id;if(!owner)throw new Error('Choose your local username before opening a project code.');
    const shared=await readProjectCode(code,{onProgress});
    if(profileRef.current?.id!==owner)throw new Error('Choose your local username again to open this project.');
    onProgress('Saving project on this device...');
    const next=makeProject(owner,shared.home,shared.access);await storage.put('projects',next);
    if(profileRef.current?.id!==owner)return;
    setProjects(ps=>[next,...ps]);display(next);setStatus('Saved');return next;
  };
  const openProject=async(id,access)=>{await waitForSave();const next=await storage.get('projects',id);if(!next||next.owner!==profileRef.current.id)throw new Error('This project could not be found.');display({...next,home:normalizeProjectHome(next.home),access:next.access==='view'?'view':access==='view'?'view':'edit'});};
  const closeProject=async()=>{await waitForSave();display(null);setProjects(await list(profileRef.current.id));};
  const updateProfile=async details=>{const old=profileRef.current;const next={...old,name:String(details.name||old.name).trim().slice(0,24),color:/^#[0-9a-f]{6}$/i.test(details.color)?details.color:old.color,face:['smile','sleepy','surprised','plain'].includes(details.face)?details.face:old.face,accessory:['none','sprout','bow','hat'].includes(details.accessory)?details.accessory:old.accessory};await storage.put('profiles',next);profileRef.current=next;setProfile(next);return next;};
  const logout=async()=>{try{await waitForSave();display(null);setProfile(null);profileRef.current=null;setProjects([]);setLoginError('');}catch(error){notifyRef.current(error.message);}};
  return {profile,projects,project,home,projectId:project?.id,role:project?.access==='view'?'viewer':'owner',history,commit,undo,redo,toggleDoor,login,logout,loggingIn,loginError,needsLogin:!profile,status,createProject,openProjectCode,openProject,closeProject,updateProfile};
}
