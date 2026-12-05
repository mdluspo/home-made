// Shared limits and URL validation; this module must never contain credentials.
export const MAX_PROJECT_BYTES=24*1024*1024;
const uuid='[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}';
export const PROJECT_SHARE_CODE=/^[A-Za-z0-9]{8}$/;
export function projectCodeFromInput(value){
  const input=String(value||'').replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g,'').trim();
  if(PROJECT_SHARE_CODE.test(input))return input;
  let hash=input;
  if(!/^#?s=/.test(input)){
    try{const url=new URL(input);if(!['http:','https:'].includes(url.protocol))return '';hash=url.hash;}
    catch{return '';}
  }
  const code=new URLSearchParams(hash.replace(/^#/, '')).get('s');
  return PROJECT_SHARE_CODE.test(code||'')?code:'';
}
export const PROJECT_UPLOAD_PATH=new RegExp('^projects/(?:[A-Za-z0-9]{8}|'+uuid+')\\.json$');
const shareId=new RegExp('^([a-z0-9-]{1,64})/((?:[A-Za-z0-9]{8}|'+uuid+'(?:-[A-Za-z0-9]{1,64})?)\\.json)$');

export function newProjectShareCode(){
  const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';let code='';
  // Reject the uneven tail instead of biasing the random choice with modulo.
  while(code.length<8)for(const byte of crypto.getRandomValues(new Uint8Array(12))){
    if(byte<248)code+=alphabet[byte%62];
    if(code.length===8)break;
  }
  return code;
}
// UUID encoding is retained only for older short links. New shares use 8 chars.
export function projectShareCode(pathname){
  if(typeof pathname!=='string'||!PROJECT_UPLOAD_PATH.test(pathname))throw new Error('This project link is invalid.');
  const name=pathname.slice(9,-5);if(PROJECT_SHARE_CODE.test(name))return name;
  const hex=pathname.slice(9,-5).replaceAll('-','');
  return btoa(String.fromCharCode(...hex.match(/../g).map(pair=>parseInt(pair,16)))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
}
export function projectSharePath(code){
  if(typeof code==='string'&&PROJECT_SHARE_CODE.test(code))return `projects/${code}.json`;
  if(typeof code!=='string'||!/^[A-Za-z0-9_-]{22}$/.test(code))throw new Error('This project link is invalid.');
  const binary=atob(code.replaceAll('-','+').replaceAll('_','/')+'==');
  const hex=Array.from(binary,c=>c.charCodeAt(0).toString(16).padStart(2,'0')).join('');
  const pathname=`projects/${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}.json`;
  if(projectShareCode(pathname)!==code)throw new Error('This project link is invalid.');
  return pathname;
}
export function projectBlobUrl(id){
  const match=typeof id==='string'&&id.length<256&&shareId.exec(id);
  if(!match)throw new Error('This project link is invalid.');
  return `https://${match[1]}.public.blob.vercel-storage.com/projects/${match[2]}`;
}
export function projectBlobId(value){
  const url=new URL(value),suffix='.public.blob.vercel-storage.com';
  if(!url.hostname.endsWith(suffix))throw new Error('The shared project address is invalid.');
  const id=url.hostname.slice(0,-suffix.length)+'/'+url.pathname.replace(/^\/projects\//,'');
  if(projectBlobUrl(id)!==url.href)throw new Error('The shared project address is invalid.');
  return id;
}
