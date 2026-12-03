import {removeBackground} from '@imgly/background-removal';

self.onmessage=async({data:{id,src}})=>{
  try{
    let gpu=false;
    try{gpu=!!(await navigator.gpu?.requestAdapter());}catch{/* Use the smaller CPU model when acceleration is unavailable. */}
    const config={
      model:gpu?'isnet_fp16':'isnet_quint8',device:gpu?'gpu':'cpu',output:{format:'image/png'},
      progress:(key,current,total)=>self.postMessage({id,progress:key.startsWith('fetch:')?`Preparing remover ${total?Math.round(current/total*100):0}%`:'Finding the subject…'}),
    };
    let blob;
    try{blob=await removeBackground(src,config);}
    catch(error){
      if(!gpu)throw error;
      self.postMessage({id,progress:'Preparing a compatible remover…'});
      blob=await removeBackground(src,{...config,model:'isnet_quint8',device:'cpu'});
    }
    self.postMessage({id,blob});
  }catch(error){self.postMessage({id,error:error.message||'Background removal could not start.'});}
};
