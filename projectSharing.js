// Shared limits and URL validation; this module must never contain credentials.
export const MAX_PROJECT_BYTES=24*1024*1024;
const uuid='[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}';
export const PROJECT_UPLOAD_PATH=new RegExp('^projects/'+uuid+'\\.json$');
const shareId=new RegExp('^([a-z0-9-]{1,64})/('+uuid+'(?:-[A-Za-z0-9]{1,64})?\\.json)$');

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
