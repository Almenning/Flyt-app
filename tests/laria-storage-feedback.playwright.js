'use strict';
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const openSubject=require('./helpers/laria-home-open-subject.cjs');
const profile={version:7,progressSchemaVersion:3,profile:{grade:2,onboarded:true,name:'Leser',avatar:'girl',setupVersion:2},preferences:{sound:false,autoRead:false},journey:{nodes:{},gradeWins:{},viewGrades:{}},answerLog:[],sessionLog:[]};
(async()=>{
 for(const [engine,viewport] of [[chromium,{width:390,height:844}],[webkit,{width:820,height:1180}]]){
  if(process.env.STORAGE_ENGINE&&process.env.STORAGE_ENGINE!==engine.name())continue;
  const browser=await engine.launch({executablePath:engine===chromium?process.env.LARIA_CHROMIUM_PATH:undefined,args:engine===chromium?['--no-sandbox']:[]});
  try{
   const page=await browser.newPage({viewport,isMobile:viewport.width<600,hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
   const errors=[];page.on('pageerror',error=>errors.push(error.message));
   await page.route('https://raw.githubusercontent.com/**',r=>r.abort());
   await page.route('https://api.worldbank.org/**',r=>r.abort());
   await page.addInitScript(seed=>{
    if(!localStorage.getItem('laerlittmer-v2'))localStorage.setItem('laerlittmer-v2',JSON.stringify(seed));
    const original=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key,value){
     if(window.__lariaRefuseWrites&&this===localStorage&&key==='laerlittmer-v2')throw new DOMException('Simulert full lagring','QuotaExceededError');
     return original.call(this,key,value);
    };
   },profile);
   await page.goto(process.env.QA_URL||'http://127.0.0.1:8765/laer-litt-mer/?app=laria',{waitUntil:'domcontentloaded'});
   await openSubject(page,'norwegian',{keyboard:true});
   await page.locator('#eggenipa-world [data-eg="reading"]:visible').press('Enter');
   const session=page.locator('#session-screen.active');
   await session.locator('.answer').first().waitFor({timeout:15000});
   const warning=session.locator('[data-laria-storage-status]');
   if(await warning.count())assert.equal(await warning.isVisible(),false,'No warning when storage works');
   const old=await page.evaluate(()=>JSON.parse(localStorage.getItem('laerlittmer-v2')).answerLog.length);
   await page.evaluate(()=>window.__lariaRefuseWrites=true);
   const correct=await page.evaluate(()=>String(sessionQuestions[qIndex].answer));
   await session.locator('.answer').evaluateAll((buttons,value)=>buttons.find(b=>b.dataset.answer===value).click(),correct);
   assert.equal(await page.evaluate(()=>state.answerLog.length),old+1,'Answer remains available in this visit');
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('laerlittmer-v2')).answerLog.length),old,'Simulated unavailable permanent storage');
   if(process.env.STORAGE_SHOTS)await page.screenshot({path:process.env.STORAGE_SHOTS+'-'+engine.name()+'.png'});
   assert.equal(await warning.isVisible(),true,'Failed save must be visibly communicated');
   assert.match(await warning.textContent(),/ikke lagre/);
   await session.locator('#next-question').click();
   assert.equal(await page.evaluate(()=>qIndex),1,'A failed save does not block practice');
   assert.equal(await warning.isVisible(),true,'A continued failure remains visible after next question');
   await page.evaluate(()=>window.__lariaRefuseWrites=false);
   const second=await page.evaluate(()=>String(sessionQuestions[qIndex].answer));
   await session.locator('.answer').evaluateAll((buttons,value)=>buttons.find(b=>b.dataset.answer===value).click(),second);
   assert.equal(await warning.isVisible(),false,'Only a successful save clears the warning');
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('laerlittmer-v2')).answerLog.length),old+2,'A later successful write includes the temporarily retained progress');
   await page.reload({waitUntil:'domcontentloaded'});
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('laerlittmer-v2')).answerLog.length),old+2,'Recovered results survive reload');
   assert.deepEqual(errors,[]);
   console.log('PASS storage feedback',engine.name(),viewport.width,viewport.height);
  }finally{await browser.close()}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
