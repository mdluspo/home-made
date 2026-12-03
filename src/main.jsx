import React, {lazy, Suspense, useCallback, useEffect, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {LoginScreen} from './LoginScreen.jsx';
import {useProjects} from './useProjects.js';
import {ProjectsScreen} from './ProjectsScreen.jsx';
import {cursorStyles} from './cursors.js';
import './styles.css';
import './cursors.css';

const App = lazy(() => import('./App.jsx'));
function Start() {
  const [toast,setToast] = useState('');
  const toastTimer = useRef();
  const notify = useCallback(message => {setToast(message);clearTimeout(toastTimer.current);toastTimer.current=setTimeout(()=>setToast(''),4800);},[]);
  useEffect(()=>()=>clearTimeout(toastTimer.current),[]);
  const workspace = useProjects(notify);
  if(workspace.needsLogin) return <div className="app" style={cursorStyles}><LoginScreen login={workspace.login} loading={workspace.loggingIn} error={workspace.loginError}/></div>;
  if(!workspace.project)return <div className="app" style={cursorStyles}><ProjectsScreen workspace={workspace} notify={notify}/>{toast&&<div className="toast" role="status" onClick={()=>setToast('')}>{toast}</div>}</div>;
  return <Suspense fallback={<div className="app" style={cursorStyles}><LoginScreen login={workspace.login} loading error=""/></div>}><App key={workspace.projectId} workspace={workspace} notify={notify} toast={toast} setToast={setToast}/></Suspense>;
}
createRoot(document.getElementById('root')).render(<Start/>);
