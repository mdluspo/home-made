export const backgroundProvider=(env=process.env)=>env.LEONARDO_API_KEY?'leonardo':env.REMOVE_BG_API_KEY?'remove.bg':'local';

export async function cloudBackgroundRemoval(base64,{env=process.env,fetchImpl=fetch}={}){
  const provider=backgroundProvider(env);
  if(provider==='local')throw new Error('Detailed cleanup is not available.');
  if(provider==='leonardo'){
    const response=await fetchImpl('https://cloud.leonardo.ai/api/rest/v2/generationssync',{
      method:'POST',
      headers:{accept:'application/json',authorization:`Bearer ${env.LEONARDO_API_KEY}`,'Content-Type':'application/json'},
      signal:AbortSignal.timeout(35000),
      body:JSON.stringify({
        model:'remove-bg',public:false,ephemeral:true,base64:true,
        parameters:{size:'auto',type:'auto',format:'png',semitransparency:true,shadow_type:'none',
          guidances:{image_reference:[{image:{type:'BASE64',data:base64}}]}},
      }),
    });
    if(!response.ok)throw new Error('Background removal is unavailable. Try Quick cleanup or try again later.');
    const data=await response.json(),result=data.results?.[0];
    if(!result?.dataB64)throw new Error('No cutout was returned. Try another image or use Quick cleanup.');
    const encoded=result.dataB64.replace(/^data:image\/png;base64,/,'');
    if((result.contentType&&result.contentType!=='image/png')||!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)||encoded.length>12*1024*1024)throw new Error('The cutout could not be opened. Try a smaller image.');
    return {src:`data:image/png;base64,${encoded}`,provider};
  }
  const form=new FormData();form.append('image_file_b64',base64);form.append('size','auto');form.append('format','png');
  const response=await fetchImpl('https://api.remove.bg/v1.0/removebg',{
    method:'POST',headers:{'X-Api-Key':env.REMOVE_BG_API_KEY},body:form,signal:AbortSignal.timeout(45000),
  });
  if(!response.ok)throw new Error('Background removal is unavailable. Try Quick cleanup or try again later.');
  const bytes=Buffer.from(await response.arrayBuffer());
  return {src:`data:image/png;base64,${bytes.toString('base64')}`,provider};
}
