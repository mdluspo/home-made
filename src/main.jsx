import React, {lazy, Suspense, useCallback, useEffect, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {LoginScreen} from './LoginScreen.jsx';
import {useWorld} from './useWorld.js';
import {cursorStyles} from './cursors.js';
import './styles.css';
import './cursors.css';

const App = lazy(() => import('./App.jsx'));
function Start() {
  const [toast,setToast] = useState('');
  const toastTimer = useRef();
  const notify = useCallback(message => {setToast(message);clearTimeout(toastTimer.current);toastTimer.current=setTimeout(()=>setToast(''),4800);},[]);
  useEffect(()=>()=>clearTimeout(toastTimer.current),[]);
  const world = useWorld(notify);
  const login = <div className="app" style={cursorStyles}><LoginScreen login={world.login} loading={world.loggingIn} error={world.loginError}/></div>;
  if(world.needsLogin || !world.profile) return login;
  return <Suspense fallback={<div className="app" style={cursorStyles}><LoginScreen login={world.login} loading error=""/></div>}><App world={world} notify={notify} toast={toast} setToast={setToast}/></Suspense>;
}
createRoot(document.getElementById('root')).render(<Start/>);
