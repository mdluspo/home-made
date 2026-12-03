import { useCallback, useEffect, useRef, useState } from 'react';
import { initialHome, migrateHome, normalizePlan,validateHome } from './model.js';
import {linkFloorBlueprints} from './floors.js';
import { recordHistory, travelHistory } from './history.js';
import {liveURL,requestJSON,worldURL} from './worldConnection.js';

const receivedHome=state=>linkFloorBlueprints(normalizePlan(migrateHome(state)));

export function useWorld(notify) {
  const [home, setHome] = useState(initialHome);
  const [profile, setProfile] = useState(null);
  const [sessionRequest,setSessionRequest]=useState(null);
  const [needsLogin,setNeedsLogin]=useState(true),[loggingIn,setLoggingIn]=useState(false),[loginError,setLoginError]=useState('');
  const [homeId, setHomeId] = useState(null);
  const [role, setRole] = useState(null);
  const [isPublic, setPublic] = useState(true);
  const [players, setPlayers] = useState([]);
  const [streetPlayers,setStreetPlayers]=useState([]);
  const [messages, setMessages] = useState([]);
  const [status, setStatus] = useState('Sign in');
  const [onStreet,setOnStreet]=useState(false);
  const [history, setHistory] = useState({ past: [], future: [] });
  const socket = useRef(null), token = useRef(''), version = useRef(0), currentHome = useRef(home), historyRef = useRef(history);
  const pending = useRef(null), inFlight = useRef(null), targetHome = useRef(null), profileRef = useRef(null), notifyRef = useRef(notify);
  notifyRef.current = notify;
  const clientId = useRef(crypto.randomUUID());
  const isReady = useRef(false);
  const joinedHome=useRef(null);
  const draft=useRef(null);
  const draftKey=()=>`homemade-draft:${profileRef.current?.id}`;
  const rememberDraft=state=>{
    draft.current=state;
    try{localStorage.setItem(draftKey(),JSON.stringify(state));}
    catch{notifyRef.current('This draft could not be saved on this device. Export a backup before closing.');}
  };
  const updateHistory = h => { historyRef.current = h; setHistory(h); };
  const applyHome = state => { currentHome.current = state; setHome(state); };
  const flush = () => {
    if (pending.current && !inFlight.current && socket.current?.readyState === WebSocket.OPEN && isReady.current) {
      const next = pending.current;
      pending.current = null;
      inFlight.current = next;
      socket.current.send(JSON.stringify({ type: 'update', version: version.current, state: next, clientId: clientId.current }));
      setStatus('Saving');
    }
  };
  const api = useCallback(async (path, options = {}) => {
    return requestJSON(worldURL('/api' + path), {
      ...options,
      timeout:path==='/background-removal'?90000:15000,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token.current}`, ...options.headers },
      ...(options.body ? { body: JSON.stringify(options.body) } : {}),
    });
  }, []);

  useEffect(() => {
    let cancelled = false, reconnectTimer, connectionTimer, activeSocket, attempts = 0, established = false;
    const controller = new AbortController();
    if(!sessionRequest?.username)return;
    const connect = async () => {
      try {
        let savedToken = '';
        try { savedToken = sessionStorage.getItem('homemade-session') || (sessionRequest?.username?localStorage.getItem('homemade-token'):'') || ''; } catch { /* private browser */ }
        const data = await requestJSON(worldURL('/api/session'), { signal:controller.signal, method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: savedToken, username:sessionRequest.username }) });
        if (cancelled) return;
        if(!data.token||!data.profile?.username)throw new Error('The neighborhood could not start. Please try again.');
        token.current = data.token;
        try { sessionStorage.setItem('homemade-session', data.token);localStorage.setItem('homemade-username',data.profile.username); } catch { notifyRef.current('Allow browser storage to remember your player in this tab.'); }
        setStatus('Connecting');
        profileRef.current = data.profile;
        const params = new URLSearchParams(location.search);
        if(!targetHome.current&&!params.has('home'))try{
          const saved=JSON.parse(localStorage.getItem(draftKey())||'null');
          if(saved&&validateHome(saved)){draft.current=receivedHome(saved);applyHome(draft.current);}
        }catch{/* A missing or invalid draft starts with an empty plan. */}
        targetHome.current ||= { id: params.get('home') || (draft.current?null:data.profile.homeId), invite: params.get('invite') || '' };
        const ws = new WebSocket(liveURL(data.token));
        activeSocket = ws; socket.current = ws;
        connectionTimer=setTimeout(()=>ws.close(),12000);
        const ready=()=>{
          clearTimeout(connectionTimer);
          if(!established){established=true;setProfile(data.profile);setNeedsLogin(false);setLoggingIn(false);setLoginError('');}
        };
        ws.onopen = () => {
          attempts = 0; isReady.current = false;
          if(targetHome.current.id)ws.send(JSON.stringify({ type: 'join', homeId: targetHome.current.id, invite: targetHome.current.invite }));
          else {ws.send(JSON.stringify({type:'street'}));joinedHome.current=null;setOnStreet(!draft.current);setHomeId(null);setRole('owner');setStatus('Saved');}
        };
        ws.onmessage = e => {
          if(cancelled)return;
          const msg = JSON.parse(e.data);
          if (msg.type === 'home') {
            ready();
            const recovering = pending.current || inFlight.current;
            const received=receivedHome(msg.state);
            if(joinedHome.current!==msg.homeId||(!recovering&&JSON.stringify(received)!==JSON.stringify(currentHome.current)))updateHistory({past:[],future:[]});
            joinedHome.current=msg.homeId;
            version.current = msg.version; inFlight.current = null;
            applyHome(received); setHomeId(msg.homeId); setRole(msg.role); setPublic(msg.public); setStatus('Saved');setOnStreet(false);
            setMessages([]); isReady.current = true;
            if (recovering) { pending.current = recovering; applyHome(recovering); flush(); }
          }
          if (msg.type === 'updated') {
            version.current = msg.version;
            if (msg.clientId === clientId.current) {
              inFlight.current = null;
              if (!pending.current) { applyHome(receivedHome(msg.state)); setStatus('Saved'); }
              flush();
            } else {
              applyHome(receivedHome(msg.state)); setStatus('Saved');
              if (pending.current || inFlight.current) { pending.current = null; inFlight.current = null; notifyRef.current('Your friend made a change at the same moment. Their latest room is now synced.'); }
              updateHistory({ past: [], future: [] });
            }
          }
          if (msg.type === 'conflict') {
            version.current = msg.version; pending.current = null; inFlight.current = null;
            applyHome(receivedHome(msg.state)); setStatus('Saved'); updateHistory({ past: [], future: [] });
            notifyRef.current('The room changed while you were editing. You’re all caught up — try that change again.');
          }
          if (msg.type === 'presence') setPlayers(msg.players);
          if(msg.type==='position')window.dispatchEvent(new CustomEvent('world-position',{detail:msg}));
          if(msg.type==='streetpresence'){ready();setStreetPlayers(msg.players);}
          if(msg.type==='streetmove')setStreetPlayers(ps=>ps.map(p=>p.connectionId===msg.connectionId?{...p,position:msg.position}:p));
          if (msg.type === 'move') setPlayers(p => p.map(player => player.connectionId === msg.connectionId ? { ...player, position: msg.position,level:msg.level } : player));
          if (msg.type === 'chat') setMessages(m => [...m.slice(-49), msg]);
          if (msg.type === 'role') { setRole(msg.role); setPublic(msg.public); }
          if (msg.type === 'error') {
            pending.current = null; inFlight.current = null; setStatus('Not saved');
            notifyRef.current(msg.message);
            if (!isReady.current && targetHome.current.id !== data.profile.homeId) {
              targetHome.current = { id: data.profile.homeId };
              if(data.profile.homeId)ws.send(JSON.stringify({ type: 'join', homeId: data.profile.homeId }));
              else {ws.send(JSON.stringify({type:'street'}));setOnStreet(true);setStatus('Saved');}
            }
          }
        };
        ws.onclose = () => {
          clearTimeout(connectionTimer);
          isReady.current = false;
          if(!cancelled&&!established){profileRef.current=null;setNeedsLogin(true);setLoggingIn(false);setLoginError('The neighborhood could not connect. Please try joining again.');setStatus('Sign in');return;}
          if (!cancelled) { setStatus('Reconnecting'); reconnectTimer = setTimeout(connect, Math.min(1000 * 2 ** attempts++, 10000)); }
        };
        ws.onerror = () => ws.close();
      } catch (e) {
        if (!cancelled) {
          if(!established){profileRef.current=null;setNeedsLogin(true);setLoggingIn(false);setLoginError(e.message);setStatus('Sign in');return;}
          setStatus('Reconnecting'); reconnectTimer = setTimeout(connect, Math.min(1500 * 2 ** attempts++, 10000));
        }
      }
    };
    connect();
    const warn = e => { if (pending.current || inFlight.current) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', warn);
    return () => { cancelled = true; controller.abort();clearTimeout(reconnectTimer);clearTimeout(connectionTimer);activeSocket?.close(); window.removeEventListener('beforeunload', warn); };
  }, [sessionRequest]);

  const commit = useCallback(updater => {
    const old = currentHome.current;
    const changed = typeof updater === 'function' ? updater(old) : updater;
    const structural = changed.boundary !== old.boundary || changed.walls !== old.walls || changed.sections !== old.sections || changed.openings !== old.openings;
    const normalized = structural ? normalizePlan(changed) : changed;
    const next=structural||changed.blueprints!==old.blueprints?linkFloorBlueprints(normalized):normalized;
    if (JSON.stringify(old) === JSON.stringify(next)) return;
    updateHistory(recordHistory(historyRef.current,old));
    applyHome(next);
    if(!joinedHome.current){rememberDraft(next);setStatus('Saved');return;}
    pending.current = next; setStatus('Saving'); flush();
  }, []);
  const undo = useCallback(() => {
    const entry=travelHistory(historyRef.current,currentHome.current,'undo');
    if(!entry)return;
    const next=entry.state;updateHistory(entry.history);
    applyHome(next); if(!joinedHome.current){rememberDraft(next);return;} pending.current = next; flush();
  }, []);
  const redo = useCallback(() => {
    const entry=travelHistory(historyRef.current,currentHome.current,'redo');
    if(!entry)return;
    const next=entry.state;updateHistory(entry.history);
    applyHome(next); if(!joinedHome.current){rememberDraft(next);return;} pending.current = next; flush();
  }, []);
  const send = useCallback(payload => {
    if (socket.current?.readyState === WebSocket.OPEN) socket.current.send(JSON.stringify(payload));
  }, []);
  const visit = useCallback(id => {
    if (pending.current || inFlight.current) { notifyRef.current('Give your home a moment to finish saving.'); return false; }
    if(!id){notifyRef.current('Claim a lot outside to give your plan a home.');return false;}
    if(socket.current?.readyState!==WebSocket.OPEN){notifyRef.current('Waiting to reconnect to the neighborhood.');return false;}
    targetHome.current = { id }; isReady.current = false;
    send({ type: 'join', homeId: id });
    const url = new URL(location.href); url.search = id === profileRef.current?.homeId ? '' : `?home=${id}`;
    window.history.replaceState({}, '', url);
    return true;
  }, [send]);
  const updateProfile = async details => {
    const result = await api('/profile', { method: 'PATCH', body: details });
    setProfile(result); profileRef.current = result; return result;
  };
  const enterStreet=useCallback(()=>{
    if(pending.current||inFlight.current)return false;
    targetHome.current={id:null};isReady.current=false;setOnStreet(true);send({type:'street'});return true;
  },[send]);
  const startDraft=()=>{
    if(pending.current||inFlight.current){notifyRef.current('Wait for your last change to save.');return false;}
    send({type:'street'});targetHome.current={id:null};joinedHome.current=null;isReady.current=false;
    const next={...initialHome(),custom:currentHome.current.custom};rememberDraft(next);applyHome(next);setHomeId(null);setRole('owner');setOnStreet(false);setStatus('Saved');updateHistory({past:[],future:[]});return true;
  };
  const claimLot=async lotIndex=>{
    const result=await api('/lots/claim',{method:'POST',body:{lotIndex,state:draft.current||initialHome()}});
    draft.current=null;try{localStorage.removeItem(draftKey());}catch{/* Storage may be disabled. */}
    setProfile(result.profile);profileRef.current=result.profile;visit(result.homeId);return result;
  };
  const login=username=>{
    targetHome.current=null;joinedHome.current=null;draft.current=null;profileRef.current=null;
    setLoggingIn(true);setLoginError('');setSessionRequest({username:username.trim(),attempt:crypto.randomUUID()});
  };
  const logout=()=>{
    if(pending.current||inFlight.current){notifyRef.current('Wait for your home to finish saving before switching players.');return;}
    try{sessionStorage.removeItem('homemade-session');localStorage.removeItem('homemade-token');}catch{/* Private browser. */}
    socket.current?.close();socket.current=null;token.current='';profileRef.current=null;targetHome.current=null;joinedHome.current=null;draft.current=null;isReady.current=false;
    setProfile(null);setHomeId(null);setRole(null);setPlayers([]);setStreetPlayers([]);setMessages([]);setOnStreet(false);applyHome(initialHome());updateHistory({past:[],future:[]});
    setNeedsLogin(true);setLoginError('');setLoggingIn(false);setStatus('Sign in');setSessionRequest({attempt:crypto.randomUUID()});
    const url=new URL(location.href);url.search='';window.history.replaceState({},'',url);
  };
  return { home, homeId, profile, role, isPublic, players, streetPlayers, messages, status, history, commit, undo, redo, send, api, visit, enterStreet, updateProfile,onStreet,startDraft,claimLot,needsLogin,loggingIn,loginError,login,logout };
}
