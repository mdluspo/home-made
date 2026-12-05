import {initialHome,migrateHome,normalizePlan,validateHome} from './model.js';
import {linkFloorBlueprints} from './floors.js';
import {MAX_PROJECT_BYTES,newProjectShareCode,projectBlobId,projectBlobUrl,projectCodeFromInput,projectShareCode,projectSharePath} from '../projectSharing.js';

export {MAX_PROJECT_BYTES};
export const MAX_SHARE_LENGTH=64000;
const sharingError=(message,code)=>Object.assign(new Error(message),{code});
let browserProtection;
async function prepareSharingProtection(signal){
  browserProtection ||= import('botid/client/core').then(({initBotId})=>{
    initBotId({protect:[{path:'/api/project-share',method:'POST',advancedOptions:{checkLevel:'basic'}}]});
  }).catch(error=>{browserProtection=null;throw error;});
  await browserProtection;signal?.throwIfAborted();
}
async function abortableFetch(url,options){
  const {signal}=options;signal.throwIfAborted();
  // BotID may still be preparing its invisible challenge before native fetch
  // begins. Keep closing the dialog and timeouts effective during that wait.
  let abort;
  const aborted=new Promise((_,reject)=>{abort=()=>reject(signal.reason);signal.addEventListener('abort',abort,{once:true});});
  try{return await Promise.race([fetch(url,options),aborted]);}
  finally{signal.removeEventListener('abort',abort);}
}
export const normalizeProjectHome=home=>linkFloorBlueprints(normalizePlan(migrateHome(home)));
export function readProjectFile(value){
  const home=value?.home||value;
  let valid=false;try{valid=validateHome(home);}catch{/* Malformed imported objects are rejected before normalization. */}
  if(!valid)throw new Error('This file does not contain a valid Home, Made project.');
  return normalizeProjectHome(home);
}
export function makeProject(owner,home=initialHome(),access='edit'){
  const now=new Date().toISOString();
  return {id:crypto.randomUUID(),owner,home:readProjectFile(home),access:access==='view'?'view':'edit',createdAt:now,updatedAt:now};
}
export function usernameId(username){
  const name=String(username).trim();
  if(!/^[a-zA-Z0-9_][a-zA-Z0-9_-]{1,23}$/.test(name))throw new Error('Use 2–24 letters, numbers, underscores or hyphens.');
  return name.toLowerCase();
}
export async function getProjectSharingStatus({signal}={}){
  try{
    const response=await fetch('/api/project-share',{signal:signal?AbortSignal.any([signal,AbortSignal.timeout(10000)]):AbortSignal.timeout(10000),cache:'no-store'});
    if(!response.ok||!response.headers.get('content-type')?.includes('application/json'))return {configured:false,unavailable:true};
    const value=await response.json();
    return {configured:value.configured===true,protection:value.protection};
  }catch(error){if(signal?.aborted)throw error;return {configured:false,unavailable:true};}
}
export async function createProjectLink(home,access='view',base=location.href,{signal,onProgress=()=>{}}={}){
  signal?.throwIfAborted();onProgress('Preparing snapshot...');
  const source=JSON.stringify({version:1,access:access==='edit'?'edit':'view',home:readProjectFile(home)});
  const snapshot=new Blob([source],{type:'application/json'});
  if(snapshot.size>MAX_PROJECT_BYTES)throw new Error('This project exceeds the 24 MB sharing limit. Download a project file to keep the full project.');
  const url=new URL(base);url.search='';url.hash='';
  const sharing=await getProjectSharingStatus({signal});
  if(sharing.unavailable)throw new Error('The sharing service could not be reached. Check your connection and that the latest site deployment includes shared storage support. You can still download a project file.');
  if(!sharing.configured)throw sharingError('Short project links need shared storage. Connect a public Vercel Blob store with BLOB_READ_WRITE_TOKEN, then redeploy. You can still download a project file.','SHARE_NOT_CONFIGURED');
  if(sharing.protection==='botid'){onProgress('Preparing secure sharing...');await prepareSharingProtection(signal);}
  onProgress('Connecting to shared storage...');
  const pathname=projectSharePath(newProjectShareCode());
  let response;
  try{
    response=await abortableFetch('/api/project-share',{
      method:'POST',signal:signal?AbortSignal.any([signal,AbortSignal.timeout(30000)]):AbortSignal.timeout(30000),
      headers:{'Content-Type':'application/json','X-Home-Made-Share':'1'},
      body:JSON.stringify({pathname,size:snapshot.size}),
    });
  }catch(error){if(signal?.aborted)throw error;throw new Error('Could not connect to shared storage. Check your connection and try again.');}
  let result;try{result=await response.json();}catch{throw new Error('Shared storage returned an unexpected response. Try again after redeploying the site.');}
  if(!response.ok)throw sharingError(result.error||'The snapshot could not be uploaded.',result.code);
  if(typeof result.clientToken!=='string')throw new Error('Shared storage did not authorize the upload. Please try again.');
  signal?.throwIfAborted();
  try{
    const {put}=await import('@vercel/blob/client');
    const blob=await put(pathname,snapshot,{
      access:'public',token:result.clientToken,contentType:'application/json',multipart:true,abortSignal:signal,
      onUploadProgress:({percentage})=>onProgress(`Uploading snapshot... ${Math.round(percentage)}%`),
    });
    projectBlobId(blob.url);
    if(blob.pathname!==pathname)throw new Error('The uploaded snapshot path does not match.');
    url.hash='s='+projectShareCode(pathname);
  }catch(error){if(signal?.aborted)throw error;throw new Error('The snapshot upload could not finish. Check your connection and Public Blob access, then try again to create a fresh code.');}
  return url.href;
}
async function readLimitedJSON(stream,onBytes=()=>{}){
  if(!stream)throw new Error('The project is empty.');
  const reader=stream.getReader(),chunks=[];let size=0;
  try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>MAX_PROJECT_BYTES)throw new Error('The project is too large.');chunks.push(value);onBytes(size);}}
  finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
  return JSON.parse(await new Blob(chunks).text());
}
async function resolveShortProject(code,signal){
  const pathname=projectSharePath(code);
  const response=await fetch('/api/project-share?id='+encodeURIComponent(code),{signal,cache:'no-store'});
  if(response.status===404)throw sharingError('This shared project has been removed. Ask its owner for a new link.','SHARE_REMOVED');
  const result=await response.json().catch(()=>null);
  if(!response.ok)throw sharingError(result?.error||'The shared project could not be resolved.','SHARE_RESOLVE_FAILED');
  projectBlobId(result?.url);
  if(new URL(result.url).pathname!=='/'+pathname)throw new Error('The shared project address does not match.');
  return result.url;
}
export async function readProjectLink(hash,{onProgress=()=>{}}={}){
  const params=new URLSearchParams(hash.replace(/^#/, ''));
  const encoded=params.get('project'),short=params.has('s');
  if(!short&&!params.has('shared')&&!encoded)return null;
  let value;
  if(short||params.has('shared')){
    if(short)projectSharePath(params.get('s'));
    // Image-heavy snapshots need time on a slow mobile connection. Progress
    // remains visible instead of an unexplained spinner until a short timeout.
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),180000);
    try{
      onProgress('Finding shared project...');
      const url=short?await resolveShortProject(params.get('s'),controller.signal):projectBlobUrl(params.get('shared'));
      const response=await fetch(url,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:'no-store'});
      if(response.status===404)throw sharingError('This shared project has been removed. Ask its owner for a new link.','SHARE_REMOVED');
      if(!response.ok||!response.headers.get('content-type')?.includes('application/json')||Number(response.headers.get('content-length'))>MAX_PROJECT_BYTES)throw new Error('Invalid project response.');
      let lastProgress=-1;
      onProgress('Downloading project...');
      value=await readLimitedJSON(response.body,bytes=>{const step=Math.floor(bytes/(256*1024));if(step!==lastProgress){lastProgress=step;onProgress(`Downloading project... ${(bytes/1024/1024).toFixed(1)} MB`);}});
    }catch(error){if(['SHARE_REMOVED','SHARE_RESOLVE_FAILED'].includes(error.code))throw error;if(controller.signal.aborted)throw new Error('This project took too long to download. Try again on a more stable connection.');throw new Error('This shared project could not be downloaded. Check your connection or ask its owner for a new link.');}
    finally{clearTimeout(timer);}
  }else{
    if(encoded.length>MAX_SHARE_LENGTH||!/^[A-Za-z0-9_-]+$/.test(encoded))throw new Error('This project link is invalid or too large.');
    try{
      const binary=atob(encoded.replaceAll('-','+').replaceAll('_','/'));
      value=await readLimitedJSON(new Blob([Uint8Array.from(binary,c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('deflate')));
    }catch{throw new Error('This project link could not be opened. Ask for a new link or a project file.');}
  }
  if(value?.version!==1||!['edit','view'].includes(value.access))throw new Error('This project link uses an unsupported format.');
  onProgress('Checking project...');
  return {home:readProjectFile(value.home),access:value.access};
}
export async function readProjectCode(value,options){
  const code=projectCodeFromInput(value);
  if(!code)throw new Error('Enter a valid project code or paste its sharing link. Capitalization matters.');
  return readProjectLink('#s='+code,options);
}
