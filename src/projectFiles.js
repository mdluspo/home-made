import {initialHome,migrateHome,normalizePlan,validateHome} from './model.js';
import {linkFloorBlueprints} from './floors.js';
import {MAX_PROJECT_BYTES,projectBlobId,projectBlobUrl} from '../projectSharing.js';

export {MAX_PROJECT_BYTES};
export const MAX_SHARE_LENGTH=64000;
const INLINE_LINK_LENGTH=8000;
const sharingError=(message,code)=>Object.assign(new Error(message),{code});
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
    return {configured:(await response.json()).configured===true};
  }catch(error){if(signal?.aborted)throw error;return {configured:false,unavailable:true};}
}
export async function createProjectLink(home,access='view',base=location.href,{password='',signal,onProgress=()=>{}}={}){
  signal?.throwIfAborted();onProgress('Preparing snapshot...');
  const source=JSON.stringify({version:1,access:access==='edit'?'edit':'view',home:readProjectFile(home)});
  const snapshot=new Blob([source],{type:'application/json'});
  if(snapshot.size>MAX_PROJECT_BYTES)throw new Error('This project exceeds the 24 MB sharing limit. Download a project file to keep the full project.');
  const bytes=new Uint8Array(await new Response(new Blob([source]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
  let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
  const encoded=btoa(binary).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
  const url=new URL(base);url.search='';url.hash='project='+encoded;
  signal?.throwIfAborted();
  if(url.href.length<=INLINE_LINK_LENGTH)return url.href;

  const sharing=await getProjectSharingStatus({signal});
  // Do not break previously supported inline shares when storage is offline
  // or has not been connected. Only new hosted shares use the shorter cutoff.
  if(!sharing.configured&&url.href.length<=MAX_SHARE_LENGTH)return url.href;
  if(sharing.unavailable)throw new Error('The sharing service could not be reached. Check your connection and that the latest site deployment includes shared storage support. You can still download a project file.');
  if(!sharing.configured)throw sharingError('Image sharing is not set up on this site yet. Connect a public Vercel Blob store, add BLOB_READ_WRITE_TOKEN and PROJECT_SHARING_PASSWORD, then redeploy. You can still download a project file.','SHARE_NOT_CONFIGURED');
  if(!password)throw sharingError('Enter the publishing password to upload this snapshot. People opening the link will not need it.','SHARE_PASSWORD_REQUIRED');
  onProgress('Connecting to shared storage...');
  const pathname='projects/'+crypto.randomUUID()+'.json';
  let response;
  try{
    response=await fetch('/api/project-share',{
      method:'POST',signal:signal?AbortSignal.any([signal,AbortSignal.timeout(15000)]):AbortSignal.timeout(15000),
      headers:{'Content-Type':'application/json',Authorization:'Bearer '+btoa(String.fromCharCode(...new TextEncoder().encode(password)))},
      body:JSON.stringify({pathname}),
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
    url.hash='shared='+projectBlobId(blob.url);
  }catch(error){if(signal?.aborted)throw error;throw new Error('The snapshot upload could not finish. Check your connection and that the Blob store uses Public access, then try again.');}
  return url.href;
}
async function readLimitedJSON(stream){
  if(!stream)throw new Error('The project is empty.');
  const reader=stream.getReader(),chunks=[];let size=0;
  try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>MAX_PROJECT_BYTES)throw new Error('The project is too large.');chunks.push(value);}}
  finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
  return JSON.parse(await new Blob(chunks).text());
}
export async function readProjectLink(hash){
  const params=new URLSearchParams(hash.replace(/^#/, ''));
  const encoded=params.get('project');
  if(!params.has('shared')&&!encoded)return null;
  let value;
  if(params.has('shared')){
    const url=projectBlobUrl(params.get('shared'));
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),60000);
    try{
      const response=await fetch(url,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:'no-store'});
      if(response.status===404)throw sharingError('This shared project has been removed. Ask its owner for a new link.','SHARE_REMOVED');
      if(!response.ok||!response.headers.get('content-type')?.includes('application/json')||Number(response.headers.get('content-length'))>MAX_PROJECT_BYTES)throw new Error('Invalid project response.');
      value=await readLimitedJSON(response.body);
    }catch(error){if(error.code==='SHARE_REMOVED')throw error;throw new Error('This shared project could not be downloaded. Check your connection or ask its owner for a new link.');}
    finally{clearTimeout(timer);}
  }else{
    if(encoded.length>MAX_SHARE_LENGTH||!/^[A-Za-z0-9_-]+$/.test(encoded))throw new Error('This project link is invalid or too large.');
    try{
      const binary=atob(encoded.replaceAll('-','+').replaceAll('_','/'));
      value=await readLimitedJSON(new Blob([Uint8Array.from(binary,c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('deflate')));
    }catch{throw new Error('This project link could not be opened. Ask for a new link or a project file.');}
  }
  if(value?.version!==1||!['edit','view'].includes(value.access))throw new Error('This project link uses an unsupported format.');
  return {home:readProjectFile(value.home),access:value.access};
}
