import test from 'node:test';
import assert from 'node:assert/strict';
import {backgroundProvider,cloudBackgroundRemoval} from '../backgroundRemoval.js';

test('Leonardo has priority, with remove.bg and local cleanup available as alternatives',()=>{
  assert.equal(backgroundProvider({}),'local');
  assert.equal(backgroundProvider({REMOVE_BG_API_KEY:'test'}),'remove.bg');
  assert.equal(backgroundProvider({LEONARDO_API_KEY:'test',REMOVE_BG_API_KEY:'other'}),'leonardo');
});
test('Leonardo uses the sync API with private ephemeral base64 input and persistent PNG output',async()=>{
  let request;
  const result=await cloudBackgroundRemoval('aW1hZ2U=',{env:{LEONARDO_API_KEY:'test-key'},fetchImpl:async(url,options)=>{
    request={url,...options};return {ok:true,json:async()=>({results:[{dataB64:'Y3V0b3V0',contentType:'image/png'}]})};
  }});
  assert.equal(request.url,'https://cloud.leonardo.ai/api/rest/v2/generationssync');
  assert.equal(request.headers.authorization,'Bearer test-key');
  const body=JSON.parse(request.body);
  assert.equal(body.model,'remove-bg');assert.equal(body.public,false);assert.equal(body.ephemeral,true);assert.equal(body.base64,true);
  assert.equal(body.parameters.format,'png');assert.equal(body.parameters.semitransparency,true);
  assert.deepEqual(body.parameters.guidances.image_reference,[{image:{type:'BASE64',data:'aW1hZ2U='}}]);
  assert.deepEqual(result,{src:'data:image/png;base64,Y3V0b3V0',provider:'leonardo'});
});
test('empty, blocked, malformed and failed Leonardo responses give a recoverable error',async()=>{
  for(const results of [[],[{url:'https://example.com/temporary.png'}],[{dataB64:'not base64!'}],[{dataB64:'Y3V0b3V0',contentType:'image/jpeg'}]]){
    await assert.rejects(cloudBackgroundRemoval('aW1hZ2U=',{env:{LEONARDO_API_KEY:'test'},fetchImpl:async()=>({ok:true,json:async()=>({results})})}));
  }
  await assert.rejects(cloudBackgroundRemoval('aW1hZ2U=',{env:{LEONARDO_API_KEY:'test'},fetchImpl:async()=>({ok:false})}),/unavailable/);
});
test('remove.bg still accepts base64 uploads when it is the configured provider',async()=>{
  let request;
  const result=await cloudBackgroundRemoval('aW1hZ2U=',{env:{REMOVE_BG_API_KEY:'test'},fetchImpl:async(url,options)=>{
    request={url,...options};return {ok:true,arrayBuffer:async()=>Buffer.from('cutout')};
  }});
  assert.equal(request.headers['X-Api-Key'],'test');assert.equal(request.body.get('image_file_b64'),'aW1hZ2U=');
  assert.equal(result.src,'data:image/png;base64,Y3V0b3V0');
});
