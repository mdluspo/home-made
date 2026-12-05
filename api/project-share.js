import {checkBotId} from 'botid/server';
import {BlobNotFoundError,head} from '@vercel/blob';
import {generateClientTokenFromReadWriteToken} from '@vercel/blob/client';
import {MAX_PROJECT_BYTES,PROJECT_UPLOAD_PATH,projectBlobId,projectSharePath} from '../projectSharing.js';

const attempts=new Map(),resolvedShares=new Map(),windowMs=10*60*1000;
function allowRequest(req,res,kind,limit){
  // Best-effort, per-instance throttling. Reads and uploads have separate limits.
  const now=Date.now(),ip=String(req.headers['x-forwarded-for']||req.socket?.remoteAddress||'local').split(',')[0].trim(),key=kind+':'+ip;
  for(const [stored,value] of attempts)if(now-value.start>=windowMs)attempts.delete(stored);
  let entry=attempts.get(key);
  if(!entry){if(attempts.size>=4096){res.status(429).json({error:'Sharing is busy. Try again later.'});return false;}entry={start:now,count:0};attempts.set(key,entry);}
  if(++entry.count>limit){res.setHeader('Retry-After',String(Math.ceil((entry.start+windowMs-now)/1000)));res.status(429).json({error:'Too many sharing requests. Wait ten minutes before trying again.'});return false;}
  return true;
}
export default async function projectShare(req,res){
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  const token=process.env.BLOB_READ_WRITE_TOKEN,vercel=process.env.VERCEL==='1';
  const host=String(req.headers.host||'');
  const localDevelopment=!vercel&&req.app?.locals?.projectShareDevelopment===true&&/^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host)&&['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket?.remoteAddress);
  const protection=vercel?'botid':localDevelopment?'local':null;
  if(req.method==='GET'){
    const params=new URL(req.url||'/','http://localhost').searchParams;
    if(!params.has('id'))return res.status(200).json({configured:!!token,protection});
    let pathname;try{if(params.getAll('id').length!==1)throw new Error();pathname=projectSharePath(params.get('id'));}
    catch{return res.status(400).json({error:'This project link is invalid.'});}
    if(!token)return res.status(503).json({error:'Shared storage is unavailable. Try opening this project later.'});
    if(!allowRequest(req,res,'read',60))return;
    const cached=resolvedShares.get(pathname);
    if(cached&&cached.expires>Date.now())return res.status(200).json({url:cached.url});
    try{
      // Resolve only a validated snapshot path in this store, never a supplied URL.
      const blob=await head(pathname,{token,abortSignal:AbortSignal.timeout(10000)});
      if(blob.pathname!==pathname||!blob.contentType?.includes('application/json')||blob.size<1||blob.size>MAX_PROJECT_BYTES)throw new Error('Invalid snapshot.');
      projectBlobId(blob.url);
      if(resolvedShares.size>=1024)resolvedShares.delete(resolvedShares.keys().next().value);
      resolvedShares.set(pathname,{url:blob.url,expires:Date.now()+5*60*1000});
      return res.status(200).json({url:blob.url});
    }catch(error){
      if(error instanceof BlobNotFoundError)return res.status(404).json({code:'SHARE_REMOVED',error:'This shared project has been removed. Ask its owner for a new link.'});
      return res.status(502).json({error:'This shared project could not be opened. Please try again shortly.'});
    }
  }
  if(req.method!=='POST'){res.setHeader('Allow','GET, POST');return res.status(405).json({error:'This action is not available.'});}
  if(!token)return res.status(503).json({code:'SHARE_NOT_CONFIGURED',error:'Image sharing is not set up on this site yet. Connect a public Vercel Blob store with BLOB_READ_WRITE_TOKEN, then redeploy.'});
  if(!protection)return res.status(503).json({error:'Open the Vercel website to share this project. Local sharing is available through the localhost development server.'});
  let origin;try{origin=new URL(String(req.headers.origin||''));}catch{/* Missing or malformed origins are rejected below. */}
  if(!origin||origin.host!==host||(vercel&&origin.protocol!=='https:')||!['same-origin',undefined].includes(req.headers['sec-fetch-site'])||req.headers['x-home-made-share']!=='1'||!String(req.headers['content-type']||'').toLowerCase().startsWith('application/json'))return res.status(403).json({error:'Create the link from the sharing dialog on this website.'});

  // Anonymous publishing: do not treat a client-supplied username as an account
  // or expose a site-wide password. BotID verifies the browser on Vercel.
  if(!allowRequest(req,res,'upload',12))return;
  let body=req.body;
  if(typeof body==='string')try{if(body.length>2048)throw new Error();body=JSON.parse(body);}catch{return res.status(400).json({error:'The sharing request is invalid.'});}
  if(typeof body?.pathname!=='string'||!PROJECT_UPLOAD_PATH.test(body.pathname)||!Number.isSafeInteger(body.size)||body.size<1||body.size>MAX_PROJECT_BYTES)return res.status(400).json({error:'The sharing request is invalid. Refresh the website and try again.'});
  if(vercel){
    try{
      const verification=await checkBotId({developmentOptions:{isDevelopment:false},advancedOptions:{headers:req.headers,checkLevel:'basic'}});
      if(!verification.isHuman||verification.isBot||verification.isVerifiedBot)return res.status(403).json({code:'SHARE_VERIFICATION_FAILED',error:'Your browser could not be verified for sharing. Refresh the page and try again. Allow this site\u2019s verification scripts if you use a blocker.'});
    }catch{return res.status(503).json({code:'SHARE_VERIFICATION_UNAVAILABLE',error:'Sharing verification is unavailable. Try again shortly. If this continues, enable OIDC for this Vercel project and redeploy.'});}
  }
  try{
    const clientToken=await generateClientTokenFromReadWriteToken({
      token,pathname:body.pathname,allowedContentTypes:['application/json'],
      maximumSizeInBytes:body.size,validUntil:Date.now()+windowMs,
      addRandomSuffix:false,allowOverwrite:false,cacheControlMaxAge:60,
    });
    return res.status(200).json({clientToken});
  }catch{return res.status(502).json({error:'Shared storage could not be reached. Check the Blob connection and try again.'});}
}
