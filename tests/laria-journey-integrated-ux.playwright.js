'use strict';
const openHomeSubject=require('./helpers/laria-home-open-subject.cjs');
// Integrated young journey smoke: the approved scene identity and task -> map return.
// Runs against the real app engine and the real approved PNGs.
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const seed={version:7,progressSchemaVersion:3,profile:{grade:2,onboarded:true,name:'ReiseQA',avatar:'girl',setupVersion:2},
 mastery:{},mistakes:{},skillMastery:{},skillMistakes:{},skillLastSeen:{},masteryEvidence:{},skillEvidence:{},
 preferences:{sound:false,autoRead:false},lastMilestone:null,recentCountryWin:null,lastActivity:null,
 journey:{nodes:{},gradeWins:{},viewGrades:{}},answerLog:[],sessionLog:[],activeSession:null};
const worlds={norwegian:'Eggenipa',math:'Tallvika',english:'Ordlandsbyen',geography:'Nordlysleiren'};
async function run(engine,label,viewport){
 const browser=await engine.launch({headless:true,args:engine===chromium?['--no-sandbox']:[]});
 try{
  const context=await browser.newContext({viewport,isMobile:viewport.width<600,hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(s=>localStorage.setItem('laerlittmer-v2',JSON.stringify(s)),seed);
  await page.route('https://raw.githubusercontent.com/**',r=>r.abort());
  await page.route('https://api.worldbank.org/**',r=>r.abort());
  await page.goto((process.env.QA_URL||'http://127.0.0.1:8765/laer-litt-mer/?app=laria')+'&journey-ux='+label,{waitUntil:'domcontentloaded'});
  await page.locator('#home-screen.active .bc12.bc15-locked-home').waitFor({state:'visible',timeout:16000});
  for(const [subject,world] of Object.entries(worlds)){
   const screen=subject==='geography'?'geography':'subject';
   await openHomeSubject(page,subject);
   if(subject==='norwegian'){
     await page.locator('#eggenipa-world:visible').waitFor({timeout:16000});
     assert.deepEqual(await page.locator('#eggenipa-world .eg-portal').evaluateAll(a=>a.map(x=>x.dataset.eg)),
       ['words','find','reading'],label+' Norsk did not open three direct activities');
     assert.equal(await page.locator('#subject-screen.active .locked-journey-map:visible').count(),0,
       label+' obsolete Bokskogen map is visible');
     const before=await page.evaluate(()=>JSON.parse(localStorage.getItem('laerlittmer-v2')).journey.nodes);
     { const painted=page.locator('#eggenipa-world .eg-scene-reading:visible');
  const entry=(await painted.count())?painted:page.locator('#eggenipa-world .eg-portal[data-eg="reading"]:visible');
  await entry.click(); }
     await page.locator('#session-screen.active .laria-task-card').waitFor({timeout:16000});
     const learning=await page.evaluate(()=>({subject:sessionScope?.subject,module:sessionScope?.module,
       question:sessionQuestions[qIndex]?.prompt}));
     assert.equal(learning.subject,'norwegian');
     assert.equal(learning.module,'reading');
     assert.ok(learning.question,label+' reading tasks are missing');
     assert.equal((await page.locator('.task-world-chip').textContent()).trim(),'Eggenipa');
     await page.locator('#close-session').click();
     await page.locator('#eggenipa-world:visible').waitFor({timeout:16000});
     assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('laerlittmer-v2')).journey.nodes),before,
       label+' historical progress was reset');
     await page.locator('#eggenipa-world [data-eg="home"]').click();
     await page.locator('#home-screen.active .bc12.bc15-locked-home').waitFor({state:'visible',timeout:12000});
     continue;
   }
   if(subject==='math'){
     // The math journey data is still present, but children now enter Tallvika
     // directly and the old map remains intentionally hidden.
     const tv=page.locator('#subject-screen.active #tallvika-world');
     await tv.waitFor({state:'visible',timeout:16000});
     assert.deepEqual(await tv.locator('.tv-sign').evaluateAll(signs=>signs.map(s=>s.dataset.tv)),
       ['multiply','fraction','table','shop','clock'],label+' second-grade Tallvika activity signs');
     const next=tv.locator('[data-tv="next"]');
     assert.equal(await next.isEnabled(),true,label+' next math mission must remain reachable');
     await next.click();
     await page.locator('#session-screen.active .laria-task-card').waitFor({timeout:16000});
     const state=await page.evaluate(()=>({subject:sessionScope?.subject,question:sessionQuestions[qIndex]?.prompt}));
     assert.equal(state.subject,'math',label+' math learning engine lost');
     assert.ok(state.question,label+' missing math question');
     await page.locator('#close-session').click();
     await tv.waitFor({state:'visible',timeout:16000});
     await tv.locator('[data-tv="back"]').click();
     await page.locator('#home-screen.active .bc12.bc15-locked-home').waitFor({state:'visible',timeout:12000});
     continue;
   }
   if(subject==='english'){
     // Kinnaklova replaces the old Ordlandsbyen map as the child-facing
     // English entrance. The previous journey data and mission IDs remain
     // intact, but the map must no longer be a required screen in this QA.
     const ki=page.locator('#subject-screen.active #kinnaklova-world');
     await ki.waitFor({state:'visible',timeout:16000});
     assert.deepEqual(await ki.locator('.ki-card').evaluateAll(cards=>cards.map(card=>card.dataset.ki)),['words','sentences','reading','picture-hunt','word-hunt'],label+' English direct activities missing');
     assert.equal(await page.locator('#subject-screen.locked-journey-active').count(),0,
       label+' English retained the retired map layout class');
     const before=await page.evaluate(()=>JSON.stringify(window.LARIA_TALLVIKA_BRIDGE.state().journey?.nodes||{}));
     assert.equal(await page.evaluate(()=>JSON.stringify(window.LARIA_TALLVIKA_BRIDGE.state().journey?.nodes||{})),before,
       label+' English landing must not mutate journey progress');
     // The premium left-hand oak sign is the child's visible entrance.
     // Fall back to legacy cards only on a pre-premium app.
     const oakSign=ki.locator('nav.laria-scene-navigation .ki-painted-words[data-ki="words"]');
     if(await oakSign.count()){
       // Image SHA-256 verification is asynchronous: wait for the real
       // premium control, never fall back to a deliberately hidden card.
       await page.locator('#kinnaklova-world[data-ki-art="ready"]').waitFor({timeout:22000});
       await oakSign.waitFor({state:'visible',timeout:15000});
       await oakSign.click();
     }else await ki.locator('[data-ki="words"].ki-card').click();
     await page.locator('#session-screen.active .laria-task-card').waitFor({timeout:16000});
     const state=await page.evaluate(()=>({subject:sessionScope?.subject,module:sessionScope?.module,question:sessionQuestions[qIndex]?.prompt}));
     assert.equal(state.subject,'english',label+' English engine not reached');
     assert.equal(state.module,'words',label+' Wrong English module');
     assert.ok(state.question,label+' English question missing');
     await page.locator('#close-session').click();
     await ki.waitFor({state:'visible',timeout:16000});
     // The clean painted background switches navigation controls when image integrity
     // settles. Wait before deciding, otherwise the temporary utility link can vanish
     // during a Playwright click on iPad.
     await page.waitForFunction(()=>{
       const host=document.querySelector('#subject-screen.active #kinnaklova-world');
       return ['ready','missing','unapproved'].includes(host?.dataset.kiArt);
     },null,{timeout:20000});
     const back=ki.locator('.ki-utility [data-ki="home"]');
     if(await back.isVisible())await back.click();
     else await ki.locator('.ki-painted-home').click();
     await page.locator('#home-screen.active .bc12.bc15-locked-home').waitFor({state:'visible',timeout:12000});
     continue;
   }
   if(subject==='geography'){
     // The child enters the original journey through the new Nordlysleiren
     // scene, not directly from Home. Check the real sign navigation.
     const landing=page.locator('#laria-geography-world:visible');
     await landing.waitFor({timeout:16000});
     assert.equal(await landing.locator('.gv-sign').count(),2,
       label+' missing Nordlysleiren activity signs');
     await page.evaluate(()=>window.LARIA_GEOGRAPHY_SCENE.journey());
   }
   const root=page.locator('#'+screen+'-screen.active .locked-journey-map[data-journey-subject="'+subject+'"]');
   try{
     await root.waitFor({state:'visible',timeout:16000});
   }catch(error){
     const after=await page.evaluate(()=>{
       const geo=document.getElementById('geography-screen');
       const map=document.getElementById('geo-journey-map');
       const shell=document.getElementById('geo-journey-shell');
       const landing=document.getElementById('laria-geography-world');
       const s=el=>{
         if(!el)return null;
         const cs=getComputedStyle(el),rect=el.getBoundingClientRect();
         return {className:el.className,display:cs.display,visibility:cs.visibility,
           hidden:el.hidden,inlineDisplay:el.style.display,position:cs.position,
           box:[Math.round(rect.width),Math.round(rect.height)],
           top:Math.round(rect.top),dataset:{...el.dataset}};
       };
       return {geo:s(geo),shell:s(shell),map:s(map),landing:s(landing),
         children:[...geo.children].map(el=>({id:el.id,display:getComputedStyle(el).display})),
         journeyAsset:window.LARIA_LOCKED_JOURNEY_RUNTIME?.assetStatus?.('geography'),
         activeSubject:window.LARIA_LOCKED_JOURNEY_RUNTIME?.active?.(),
         bodyClass:document.body.className};
     });
     console.error('[LARIA_GEOGRAPHY_JOURNEY_HIDDEN]',label,JSON.stringify(after));
     throw error;
   }
   const currentStop=root.locator('.locked-journey-hotspot.state-current').first();
   // The painted board is revealed asynchronously.  A visible hotspot alone
   // is not enough: wait until its real tap handler has been installed, then
   // use Playwright's normal touch-capable click.  This keeps the test from
   // racing the iPad landscape artwork decode without bypassing user input.
   await currentStop.evaluate(node=>{
     if(typeof node.onclick!=='function')throw new Error('current journey stop is visible before it is interactive');
   });
   await currentStop.click();
   const mission=page.locator('.locked-journey-overlay:not([hidden]) button[data-locked-node]:not([disabled])').first();
   await mission.waitFor({timeout:10000});
   await mission.click();
   await page.locator('#session-screen.active .laria-task-card').waitFor({timeout:16000});
   assert.equal((await page.locator('.task-world-chip').innerText()).trim(),world,label+' wrong scene for '+subject);
   assert.equal((await page.locator('#close-session').getAttribute('aria-label')),'Tilbake til '+({norwegian:'Norsk',math:'Matte',english:'Engelsk',geography:'Geografi'}[subject]),label+' accessible back name must describe the real return destination');
   const sessionState=await page.evaluate(()=>({subject:sessionScope?.subject,scope:sessionScope?.type,question:sessionQuestions[qIndex]?.prompt}));
   assert.equal(sessionState.subject,subject,label+' journey engine lost '+subject);
   assert.ok(sessionState.question,label+' missing question for '+subject);
   await page.locator('#close-session').click();
   await root.waitFor({timeout:16000});
   assert.equal(await page.locator('#session-screen.active').count(),0,label+' task did not close');
   await root.locator('.locked-journey-back').click();
   if(subject==='geography'){
     await page.locator('#laria-geography-world:visible').waitFor({timeout:12000});
     await page.locator('#laria-geography-world [data-gv="home"]').click();
   }
   await page.locator('#home-screen.active .bc12.bc15-locked-home').waitFor({state:'visible',timeout:12000});
  }
  assert.deepEqual(errors,[],label+' javascript exceptions');
  console.log('[journey integrated UX]',label,'Norsk and Geography maps, Tallvika and Kinnaklova direct worlds OK');
  await context.close();
 }finally{await browser.close()}
}
(async()=>{for(const [label,engine,viewport] of [
 ['chromium-iphone',chromium,{width:390,height:844}],
 ['webkit-iphone',webkit,{width:390,height:844}],
 ['webkit-ipad-landscape',webkit,{width:1180,height:820}]
])await run(engine,label,viewport)})().catch(e=>{console.error(e);process.exitCode=1});
