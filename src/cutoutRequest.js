export async function requestCutout(options={}){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),options.method==='POST'?60000:3000);
  try{
    const response=await fetch('/api/background-removal',{...options,signal:options.signal?AbortSignal.any([options.signal,controller.signal]):controller.signal,headers:{'Content-Type':'application/json'},...(options.body?{body:JSON.stringify(options.body)}:{})});
    if(!response.headers.get('content-type')?.includes('application/json'))throw new Error('Detailed cleanup is not available.');
    const data=await response.json();if(!response.ok)throw new Error(data.error||'Background removal could not finish.');return data;
  }finally{clearTimeout(timer);}
}
