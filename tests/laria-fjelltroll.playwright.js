'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const { chromium, webkit }=require('playwright');
const url=process.env.LARIA_URL||'http://127.0.0.1:8796/laer-litt-mer/?app=laria';
const key='laerlittmer-v2';
const out=process.env.FJELLTROLL_SHOTS||'/tmp/laria-fjelltroll-shots';
fs.mkdirSync(out,{recursive:true});
const cases=[[820,1180],[1180,820],[390,844],[667,375],[1440,900]];
async function test(browser,kind,width,height){
 const size=kind+'-'+width+'x'+height;
 const ctx=await browser.newContext({viewport:{width,height},hasTouch:width<1280,reducedMotion:'reduce',serviceWorkers:'block'});
 await ctx.route('**/*',r=>r.request().url().startsWith(new URL(url).origin)?r.continue():r.abort());
 await ctx.addInitScript(storage=>{
   if(localStorage.getItem(storage))return;
   localStorage.setItem(storage,JSON.stringify({version:7,progressSchemaVersion:3,
     profile:{grade:6,onboarded:true,name:'Fjelltroll QA',avatar:'boy',setupVersion:2,tallvikaTroll:'lillebror'},
     mastery:{},mistakes:{},answerLog:[],sessionLog:[],journey:{nodes:{},gradeWins:{},viewGrades:{}},preferences:{sound:false,autoRead:false}}));
 },key);
 const page=await ctx.newPage(), errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 try{
   await page.goto(url,{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>window.LARIA_TROLL_ACTOR?.choice()==='lillebror');
   const snapshot=()=>page.evaluate(()=>JSON.parse(JSON.stringify({mastery:state.mastery,skillMastery:state.skillMastery,journey:state.journey,answers:state.answerLog,sessions:state.sessionLog})));
   const before=await snapshot();
   const header=page.locator('.laria-companion-open:visible');
   const entry=await header.count()?header:page.locator('.bc12-nav [data-camp="wardrobe"]:visible');
   await entry.click();
   const dlg=page.locator('#laria-premium-troll-dialog[open]');
   assert.deepEqual(await dlg.locator('[data-troll-choice]').evaluateAll(xs=>xs.map(x=>x.dataset.trollChoice)),['storesoster','lillesoster','lillebror','runa','iver']);
   for(const option of await dlg.locator('[data-troll-choice]').all()){
     const b=await option.boundingBox();assert(b&&b.width>=44&&b.height>=44&&b.y>=0&&b.y+b.height<=height&&b.x>=0&&b.x+b.width<=width,size+JSON.stringify(b));
   }
   await dlg.locator('img').evaluateAll(xs=>Promise.all(xs.map(x=>x.decode())));
   await page.screenshot({path:out+'/'+size+'-chooser.png'});
   await dlg.locator('[data-troll-choice="runa"]').click();
   await dlg.waitFor({state:'hidden'});
   assert.equal(await page.evaluate(()=>window.LARIA_TROLL_ACTOR.choice()),'runa');
   assert.deepEqual(await snapshot(),before,'selection must not alter learning progress');
   assert.equal(await page.evaluate(()=>state.profile.tallvikaTroll),'lillebror');
   await page.reload({waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>window.LARIA_TROLL_ACTOR?.choice()==='runa');
   async function opens(id,sel){
     await page.evaluate(id=>id==='geography'?showScreen('geography'):openSubject(id),id);
     const img=page.locator(sel+':visible').first();
     await img.waitFor({state:'visible',timeout:14000});
     assert.match(await img.getAttribute('src'),/\/fjelltroll\/runa-v1\.webp$/);
     await img.evaluate(x=>x.decode());
     const b=await img.boundingBox();
     assert(b&&b.width>20&&b.height>35&&b.x>=-1&&b.x+b.width<=width+1,size+': '+sel+JSON.stringify(b));
   }
   await opens('math','#tallvika-world .tv-actor-touch img');
   await page.screenshot({path:out+'/'+size+'-tallvika.png'});
   await opens('english','#kinnaklova-world .ki-companion-actor img');
   await opens('norwegian','#eggenipa-world .eg-companion-actor img');
   await opens('geography','.gv-troll img');
   await page.evaluate(()=>window.LARIA_TROLL_ACTOR.openChooser());
   await dlg.locator('[data-troll-choice="iver"]').click();
   assert.equal(await page.evaluate(()=>window.LARIA_TROLL_ACTOR.choice()),'iver');
   await dlg.waitFor({state:'hidden'});
   await page.evaluate(()=>window.LARIA_TROLL_ACTOR.openChooser());
   await dlg.locator('[data-troll-choice="storesoster"]').click();
   assert.equal(await page.evaluate(()=>state.profile.fjelltroll),null);
   assert.equal(await page.evaluate(()=>window.LARIA_TROLL_ACTOR.choice()),'storesoster');
   assert.deepEqual(errors,[]);
   console.log('PASS',size);
 }finally{await ctx.close()}
}
async function onboarding(browser){
 const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,serviceWorkers:'block'});
 await ctx.route('**/*',r=>r.request().url().startsWith(new URL(url).origin)?r.continue():r.abort());
 try{
  const p=await ctx.newPage();await p.goto(url,{waitUntil:'domcontentloaded'});
  await p.locator('[data-grade="2"].grade-btn').click();
  assert.equal(await p.locator('#profile-fjelltroll').isVisible(),false);
  await p.locator('[data-grade="7"].grade-btn').click();
  await p.locator('#profile-fjelltroll-toggle').click();
  await p.locator('#profile-fjelltroll-grid [data-troll="iver"]').click();
  await p.locator('#profile-name').fill('Ny elev');
  await p.locator('#profile-next').click();
  await p.waitForFunction(()=>window.LARIA_TROLL_ACTOR?.choice()==='iver');
  assert.equal(await p.evaluate(()=>state.profile.grade),7);
  assert.equal(await p.evaluate(()=>state.profile.tallvikaTroll),'storesoster');
  console.log('PASS onboarding');
 }finally{await ctx.close()}
}
(async()=>{
 for(const [kind,engine] of [['chromium',chromium],['webkit',webkit]]){
  if(process.env.ENGINE&&process.env.ENGINE!==kind)continue;
  const browser=await engine.launch({headless:true,...(kind==='chromium'&&process.env.LARIA_CHROMIUM_PATH?{executablePath:process.env.LARIA_CHROMIUM_PATH,args:['--no-sandbox']}: {})});
  try{for(const [w,h] of cases)await test(browser,kind,w,h);await onboarding(browser);}
  finally{await browser.close()}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
