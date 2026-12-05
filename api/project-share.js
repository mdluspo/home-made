import {createHash,timingSafeEqual} from 'node:crypto';
import {generateClientTokenFromReadWriteToken} from '@vercel/blob/client';
import {MAX_PROJECT_BYTES,PROJECT_UPLOAD_PATH} from '../projectSharing.js';

const attempts=new Map(),windowMs=10*60*1000;
const digest=value=>createHash('sha256').update(value).digest();
export default async function projectShare(req,res){
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  const token=process.env.BLOB_READ_WRITE_TOKEN,password=process.env.PROJECT_SHARING_PASSWORD||'';
  const configured=!!token&&password.length>=16&&password.length<=128;
  if(req.method==='GET')return res.status(200).json({configured});
  if(req.method!=='POST'){res.setHeader('Allow','GET, POST');return res.status(405).json({error:'This action is not available.'});}
  if(!configured)return res.status(503).json({code:'SHARE_NOT_CONFIGURED',error:'Image sharing is not set up on this site yet. Connect a public Vercel Blob store and set a publishing password, then redeploy.'});

  // Local profiles are not authenticated accounts. Require the site owner's
  // publishing password before issuing a narrowly scoped, short-lived token.
  const now=Date.now(),ip=String(req.headers['x-forwarded-for']||req.socket?.remoteAddress||'local').split(',')[0].trim();
  for(const [key,value] of attempts)if(now-value.start>=windowMs)attempts.delete(key);
  let entry=attempts.get(ip);
  if(!entry){if(attempts.size>=4096)return res.status(429).json({error:'Sharing is busy. Try again later.'});entry={start:now,count:0};attempts.set(ip,entry);}
  if(++entry.count>12){res.setHeader('Retry-After',String(Math.ceil((entry.start+windowMs-now)/1000)));return res.status(429).json({error:'Too many sharing attempts. Wait ten minutes before trying again.'});}
  const match=/^Bearer ([A-Za-z0-9+/]{1,1024}={0,2})$/.exec(String(req.headers.authorization||''));
  if(!match||!timingSafeEqual(digest(Buffer.from(match[1],'base64')),digest(password)))return res.status(401).json({code:'SHARE_PASSWORD_INVALID',error:'The publishing password is incorrect.'});

  let body=req.body;
  if(typeof body==='string')try{if(body.length>2048)throw new Error();body=JSON.parse(body);}catch{return res.status(400).json({error:'The sharing request is invalid.'});}
  if(!PROJECT_UPLOAD_PATH.test(body?.pathname||''))return res.status(400).json({error:'The sharing request is invalid.'});
  try{
    const clientToken=await generateClientTokenFromReadWriteToken({
      token,pathname:body.pathname,allowedContentTypes:['application/json'],
      maximumSizeInBytes:MAX_PROJECT_BYTES,validUntil:now+windowMs,
      addRandomSuffix:true,allowOverwrite:false,cacheControlMaxAge:60,
    });
    return res.status(200).json({clientToken});
  }catch{return res.status(502).json({error:'Shared storage could not be reached. Check the Blob connection and try again.'});}
}
