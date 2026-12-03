import test from 'node:test';
import assert from 'node:assert/strict';
import backgroundRemoval from '../api/background-removal.js';

function response(){return {headers:{},setHeader(key,value){this.headers[key]=value;},status(code){this.code=code;return this;},json(body){this.body=body;return this;}};}
test('optional cutout API works without a session and reports unavailable providers cleanly',async()=>{
  const old={leonardo:process.env.LEONARDO_API_KEY,remove:process.env.REMOVE_BG_API_KEY};
  delete process.env.LEONARDO_API_KEY;delete process.env.REMOVE_BG_API_KEY;
  try{
    let res=response();await backgroundRemoval({method:'GET',headers:{}},res);assert.equal(res.code,200);assert.equal(res.body.provider,'local');
    res=response();await backgroundRemoval({method:'POST',headers:{},body:{}},res);assert.equal(res.code,503);
    res=response();await backgroundRemoval({method:'DELETE',headers:{}},res);assert.equal(res.code,405);
  }finally{if(old.leonardo!==undefined)process.env.LEONARDO_API_KEY=old.leonardo;if(old.remove!==undefined)process.env.REMOVE_BG_API_KEY=old.remove;}
});
