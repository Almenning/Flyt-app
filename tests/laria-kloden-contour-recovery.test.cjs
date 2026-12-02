'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'../laer-litt-mer/index.html'),'utf8');
const start=html.indexOf('let klodenContourPromise=null;');
const end=html.indexOf('async function loadDetailedGeometry()',start);
const polygon={type:'Polygon',coordinates:[[[8,60],[9,60],[9,61],[8,60]]]};

for(const firstFailure of ['network','HTTP','invalid JSON']){
 test('Kloden retries detailed contours after '+firstFailure+' and then reuses them',async()=>{
  assert.ok(start>=0&&end>start);
  const norway={a3:'NOR'};
  let calls=0,globeRedraws=0,atlasRedraws=0;
  const fetch=async()=>{
   if(++calls===1){
    if(firstFailure==='network')throw Error('offline');
    if(firstFailure==='HTTP')return {ok:false};
    return {ok:true,json:async()=>{throw Error('bad JSON')}};
   }
   return {ok:true,json:async()=>({geometry:{NOR:polygon}})};
  };
  const context=vm.createContext({
   WORLD_COUNTRIES:[norway],qualityStatus:{},
   fetch,updateDataStatus(){},
   document:{getElementById:()=>({classList:{contains:()=>true}})},
   drawGlobe:()=>{globeRedraws++},
   window:{LARIA_ATLAS_PERSPECTIVE:{redraw:()=>{atlasRedraws++}}},
  });
  vm.runInContext(html.slice(start,end),context);
  const first=context.loadPreviewContours();
  assert.equal(context.loadPreviewContours(),first,'concurrent calls share a request');
  await first;
  assert.equal(norway._detailGeometry,undefined);
  assert.equal(globeRedraws,0);
  const retry=context.loadPreviewContours();
  assert.notEqual(retry,first);
  await retry;
  assert.equal(norway._detailGeometry,polygon);
  assert.equal(globeRedraws,1);
  assert.equal(atlasRedraws,1);
  assert.equal(context.loadPreviewContours(),retry,'successful request is reused');
  assert.equal(calls,2);
 });
}
