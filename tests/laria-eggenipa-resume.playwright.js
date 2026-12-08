'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const openSubject=require('./helpers/laria-home-open-subject.cjs');
const base=process.env.QA_URL||'http://127.0.0.1:8765/laer-litt-mer/?app=laria';
const out=process.env.LARIA_EGGENIPA_RESUME_SCREENSHOTS;
const state={version:7,progressSchemaVersion:3,profile:{grade:2,onboarded:true,name:'Eggenipa QA',avatar:'girl',setupVersion:2,tallvikaTroll:'lillebror'},preferences:{sound:false,autoRead:false}};
const formats=[[320,568],[390,844],[844,390],[834,1112],[1194,834],[1440,900]];
async function run(browser,name,width,height){
 const context=await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:width<500||height<500,serviceWorkers:'block',reducedMotion:'reduce'});
 const page=await context.newPage();
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.route('https://**/*',r=>r.abort());
  await page.addInitScript(state=>{if(!localStorage.getItem('laerlittmer-v2'))localStorage.setItem('laerlittmer-v2',JSON.stringify(state));},state);
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await openSubject(page,'norwegian');
  const world=page.locator('#eggenipa-world');
  const resume=world.locator('[data-eg="resume"]');
  await world.locator('.eg-hero:not(.eg-art-pending)').waitFor();
  assert.equal(await resume.count(),0);
  await world.locator('.eg-scene-reading').tap();
  const active=page.locator('#session-screen.active');
  await active.locator('.answer').first().waitFor();
  const session=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('laerlittmer-v2')).activeSession);
  const initial=await session();
  assert.equal(initial.scope.subject,'norwegian');
  await active.getByRole('button',{name:initial.questions[initial.qIndex].answer,exact:true}).tap();
  await active.locator('#next-question').tap();
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('laerlittmer-v2')).activeSession?.qIndex===1);
  await page.locator('#close-session').tap();
  await resume.waitFor();
  const saved=await session();
  assert.equal(saved.qIndex,1);
  await page.reload({waitUntil:'domcontentloaded'});
  if(!await world.isVisible())await openSubject(page,'norwegian');
  await world.locator('.eg-hero:not(.eg-art-pending)').waitFor();
  await resume.waitFor();
  const check=await resume.evaluate(button=>{
   const r=button.getBoundingClientRect();
   const root=document.scrollingElement;
   const excess=root.scrollHeight-root.clientHeight;
   const world=button.closest('#eggenipa-world');
   const overlapping=[...world.querySelectorAll('button,[role="button"]')].filter(x=>x!==button).filter(x=>{
    const b=x.getBoundingClientRect();
    return b.width>0&&b.height>0&&r.left<b.right&&r.right>b.left&&r.top<b.bottom&&r.bottom>b.top;
   }).map(x=>x.className);
   const hit=button.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
   return {inside:!!button.closest('.eg-hero'),excess,overlapping,hit,y:scrollY,mx:visualViewport.height,rect:r.toJSON()};
  });
  if(out){await fs.mkdir(out,{recursive:true});await page.screenshot({path:path.join(out,`${name}-${width}x${height}.png`)});}
  assert.ok(check.inside&&check.hit&&check.excess<=1&&check.y<=1&&check.overlapping.length===0&&check.rect.bottom<=check.mx+1&&check.rect.height>=44&&check.rect.width>=44,JSON.stringify(check));
  await resume.tap();
  await page.locator('#session-screen.active .answer').first().waitFor();
  assert.deepEqual(await session(),saved);
  await page.locator('#close-session').tap();
  await resume.waitFor();
  assert.deepEqual(errors,[]);
  console.log('PASS Eggenipa resume',name,width,height);
 }finally{await context.close();}
}
(async()=>{
 for(const [name,engine] of [['webkit',webkit],['chromium',chromium]]){
  if(process.env.LARIA_EG_ENGINE&&process.env.LARIA_EG_ENGINE!==name)continue;
  const browser=await engine.launch({executablePath:name==='chromium'?process.env.LARIA_CHROMIUM_PATH:undefined,args:name==='chromium'?['--no-sandbox']:[]});
  try{for(const [w,h] of formats)if(!process.env.LARIA_EG_SIZE||process.env.LARIA_EG_SIZE===`${w}x${h}`)await run(browser,name,w,h);}
  finally{await browser.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
