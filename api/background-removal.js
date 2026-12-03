import {backgroundProvider,cloudBackgroundRemoval} from '../backgroundRemoval.js';

const requests=new Map();
export default async function backgroundRemoval(req,res){
  res.setHeader('Cache-Control','no-store');
  if(req.method==='GET')return res.status(200).json({provider:backgroundProvider()});
  if(req.method!=='POST'){res.setHeader('Allow','GET, POST');return res.status(405).json({error:'This action is not available.'});}
  if(backgroundProvider()==='local')return res.status(503).json({error:'Detailed cleanup is not available.'});
  const key=String(req.headers['x-forwarded-for']||req.socket?.remoteAddress||'local');
  const now=Date.now();for(const [ip,time] of requests)if(now-time>60000)requests.delete(ip);
  if(now-(requests.get(key)||0)<3000)return res.status(429).json({error:'Wait a moment before trying again.'});
  let body=req.body;
  if(typeof body==='string')try{body=JSON.parse(body);}catch{return res.status(400).json({error:'Choose a PNG, JPG, or WebP image.'});}
  const match=/^data:image\/(?:png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(body?.image||'');
  if(!match||match[1].length>4*1024*1024)return res.status(400).json({error:'Choose a smaller PNG, JPG, or WebP image.'});
  requests.set(key,now);
  try{return res.status(200).json(await cloudBackgroundRemoval(match[1]));}
  catch(error){return res.status(502).json({error:error.name==='TimeoutError'?'Background removal timed out. Try Quick cleanup.':error.message});}
}
