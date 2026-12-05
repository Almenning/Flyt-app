'use strict';
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const open=require('./helpers/laria-home-open-subject.cjs');
const seed={version:7,progressSchemaVersion:3,profile:{grade:2,onboarded:true,name:'Test',avatar:'girl',setupVersion:2},preferences:{sound:false,autoRead:false}};
const url=process.env.QA_URL||'http://127.0.0.1:19064/laer-litt-mer/?app=laria';
const sizes=[[768,1024],[820,1180],[1024,1366],[1024,768],[1180,820],[1366,1024]];
(async()=>{
 for(const [name,engine] of [['webkit',webkit],['chromium',chromium]]){
  if(process.env.LARIA_ENGINE&&process.env.LARIA_ENGINE!==name)continue;
  const browser=await engine.launch({executablePath:name==='chromium'?process.env.LARIA_CHROMIUM_PATH:undefined,args:name==='chromium'?['--no-sandbox']:[]});
  try{for(const [width,height] of sizes){
   const ctx=await browser.newContext({viewport:{width,height},hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
   try{
    await ctx.addInitScript(v=>localStorage.setItem('laerlittmer-v2',JSON.stringify(v)),seed);
    const page=await ctx.newPage();
    await page.route('https://**/*',r=>r.abort());
    await page.goto(url,{waitUntil:'domcontentloaded'});
    await open(page,'english');
    const rail=page.locator('#kinnaklova-world nav[data-laria-premium-sign-art="ready"]');
    const sign=rail.locator('[data-ki="picture-hunt"]');
    const box=await sign.evaluate(el=>{
     const label=el.querySelector('.laria-premium-sign-label'),face=el.querySelector('.laria-premium-sign-face'),icon=el.querySelector('.laria-premium-sign-medallion');
     const r=new Range();r.selectNodeContents(label);
     const bounds=e=>{const {top,right,bottom,left,width,height}=e.getBoundingClientRect();return {top,right,bottom,left,width,height}};
     return {face:bounds(face),label:bounds(label),target:bounds(el),icon:bounds(icon),text:bounds(r),lines:r.getClientRects().length,full:label.textContent};
    });
    if(process.env.LARIA_SIGN_SHOTS)await sign.screenshot({path:process.env.LARIA_SIGN_SHOTS+'/'+name+'-'+width+'x'+height+'.png',animations:'disabled'});
    console.log(name,width,height,JSON.stringify(box));
    if(process.env.LARIA_MEASURE_ONLY)continue;
    assert.equal(box.full,'Find the Words');
    assert.match(await sign.getAttribute('aria-label'),/Find the Words/);
    assert.ok(box.text.right<=box.label.right+1&&box.text.left>=box.icon.right+2&&box.text.top>=box.face.top+2&&box.text.bottom<=box.face.bottom-2,JSON.stringify(box));
    assert.ok(box.face.right-box.text.right>=box.face.width*.14, 'Keep text clear of brass rivet: '+JSON.stringify(box));
    assert.ok(box.target.width>=44&&box.target.height>=44);
    await sign.tap();
    await page.getByRole('heading',{name:'Find the Words',exact:true}).waitFor({state:'visible',timeout:10000});
    console.log('PASS',name,width,height);
   }finally{await ctx.close();}
  }}finally{await browser.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
