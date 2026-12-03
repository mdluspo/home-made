import {initialHome,migrateHome,normalizePlan,validateHome} from './model.js';
import {linkFloorBlueprints} from './floors.js';

export const MAX_PROJECT_BYTES=24*1024*1024;
export const MAX_SHARE_LENGTH=64000;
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
export async function createProjectLink(home,access='view',base=location.href){
  const source=JSON.stringify({version:1,access:access==='edit'?'edit':'view',home:readProjectFile(home)});
  if(new TextEncoder().encode(source).length>MAX_PROJECT_BYTES)throw new Error('This project is too large for a link. Download a project file to share it instead.');
  const bytes=new Uint8Array(await new Response(new Blob([source]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
  let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
  const encoded=btoa(binary).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
  const url=new URL(base);url.search='';url.hash='project='+encoded;
  if(url.href.length>MAX_SHARE_LENGTH)throw new Error('This project has too much image data for a link. Download a project file to share it instead.');
  return url.href;
}
export async function readProjectLink(hash){
  const encoded=new URLSearchParams(hash.replace(/^#/, '')).get('project');
  if(!encoded)return null;
  if(encoded.length>MAX_SHARE_LENGTH||!/^[A-Za-z0-9_-]+$/.test(encoded))throw new Error('This project link is invalid or too large.');
  let value;
  try{
    const binary=atob(encoded.replaceAll('-','+').replaceAll('_','/'));
    const reader=new Blob([Uint8Array.from(binary,c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
    const chunks=[];let size=0;
    try{while(true){const {value:chunk,done}=await reader.read();if(done)break;size+=chunk.length;if(size>MAX_PROJECT_BYTES)throw new Error('Too large');chunks.push(chunk);}}
    finally{await reader.cancel().catch(()=>{});}
    value=JSON.parse(await new Blob(chunks).text());
  }catch{throw new Error('This project link could not be opened. Ask for a new link or a project file.');}
  if(value.version!==1||!['edit','view'].includes(value.access))throw new Error('This project link uses an unsupported format.');
  return {home:readProjectFile(value.home),access:value.access};
}
