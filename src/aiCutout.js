let worker,sequence=0;
const waiting=new Map();
function resetWorker(){worker?.terminate();worker=null;for(const job of waiting.values()){job.cleanup();job.reject(new DOMException('Cancelled','AbortError'));}waiting.clear();}
export function makeAICutout(src,{onProgress=()=>{},signal}={}){
  if(signal?.aborted)return Promise.reject(new DOMException('Cancelled','AbortError'));
  if(!worker){
    worker=new Worker(new URL('./cutout.worker.js',import.meta.url),{type:'module'});
    worker.onmessage=async({data})=>{
      const job=waiting.get(data.id);if(!job)return;
      if(data.progress){job.onProgress(data.progress);return;}
      waiting.delete(data.id);job.cleanup();
      if(data.error){job.reject(new Error(data.error));return;}
      const reader=new FileReader();reader.onload=()=>job.resolve(reader.result);reader.onerror=()=>job.reject(new Error('The cutout could not be opened.'));reader.readAsDataURL(data.blob);
    };
    worker.onerror=()=>{for(const job of waiting.values()){job.cleanup();job.reject(new Error('Background removal could not load. Try again or use the erase brush.'));}waiting.clear();worker?.terminate();worker=null;};
  }
  return new Promise((resolve,reject)=>{
    const id=++sequence,abort=()=>resetWorker();
    const timer=setTimeout(()=>{
      const job=waiting.get(id);if(!job)return;
      waiting.delete(id);job.cleanup();job.reject(new Error('Background removal took too long. Try Quick cleanup or use the erase brush.'));
      resetWorker();
    },120000);
    const cleanup=()=>{clearTimeout(timer);signal?.removeEventListener('abort',abort);};
    waiting.set(id,{resolve,reject,onProgress,cleanup});signal?.addEventListener('abort',abort,{once:true});
    onProgress('Preparing background removal…');worker.postMessage({id,src});
  });
}
