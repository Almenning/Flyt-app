'use strict';
const openHomeSubject=require('./helpers/laria-home-open-subject.cjs');
/* Regression: the approved October 10 art must never erase an existing
 * checkpoint, alter its original node ID, or remove the ability to replay.
 * Exercises and user progress remain owned by the existing journey engine.
 */
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict');
const seed={
 version:7,progressSchemaVersion:3,
 profile:{grade:2,onboarded:true,name:'ProgresjonQA',avatar:'girl',setupVersion:2},
 mastery:{},mistakes:{},skillMastery:{},skillMistakes:{},skillLastSeen:{},
 masteryEvidence:{},skillEvidence:{},preferences:{sound:false,autoRead:false},
 lastMilestone:null,recentCountryWin:null,lastActivity:null,
 journey:{nodes:{},gradeWins:{},viewGrades:{}},answerLog:[],sessionLog:[],activeSession:null
};
const titles={norwegian:'Bokskogen',math:'Tallvika',english:'Ordlandsbyen',geography:'Nordlysleiren'};
async function verify(engine,label,viewport){
 const browser=await engine.launch({headless:true,args:engine===chromium?['--no-sandbox']:[]});
 try{
  const context=await browser.newContext({viewport,isMobile:viewport.width<600,hasTouch:true,serviceWorkers:'block'});
  await context.addInitScript(value=>{
   if(!localStorage.getItem('laerlittmer-v2'))
    localStorage.setItem('laerlittmer-v2',JSON.stringify(value));
  },seed);
  const page=await context.newPage(),errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  await page.route('https://raw.githubusercontent.com/**',route=>route.abort());
  await page.route('https://api.worldbank.org/**',route=>route.abort());
  const url=process.env.QA_URL||'http://127.0.0.1:8765/laer-litt-mer/?app=laria';
  await page.goto(url+'&locked-persistence='+label,{waitUntil:'domcontentloaded'});
  await page.locator('#home-screen.active .bc12.bc15-locked-home').waitFor({state:'visible',timeout:22000});
  // Use REAL, original checkpoint IDs. Never introduce invented records.
  const marked=await page.evaluate(()=>{
   const result={};
   for(const subject of ['norwegian','math','english','geography']){
    const model=subject==='geography'?geoJourneyModel(2):journeyModel(subject,2);
    const checkpoint=model.nodes.find(n=>n.type==='checkpoint');
    if(!checkpoint)throw Error('No original checkpoint in '+subject);
    const key=journeyNodeKey(subject,2,checkpoint.id);
    state.journey.nodes[key]={attempts:1,passed:true,best:5};
    result[subject]={key,id:checkpoint.id};
   }
   saveState();return result;
  });
  const before=await page.evaluate(()=>JSON.parse(localStorage.getItem('laerlittmer-v2')).journey.nodes);
  assert.equal(Object.keys(before).length,4,label+' must have four original checkpoints');
  await page.reload({waitUntil:'domcontentloaded'});
  await page.locator('#home-screen.active .bc12.bc15-locked-home').waitFor({state:'visible',timeout:22000});
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('laerlittmer-v2')).journey.nodes),before,
   label+' original progress changed on reload');
  for(const [subject,title] of Object.entries(titles)){
   const screen=subject==='geography'?'geography':'subject';
   await openHomeSubject(page,subject);
   if(subject==='norwegian'){
     await page.locator('#eggenipa-world:visible').waitFor({timeout:16000});
     const saved=await page.evaluate(key=>state.journey.nodes[key],marked.norwegian.key);
     assert.equal(saved?.passed,true,label+' Norwegian historical checkpoint was lost');
     assert.equal(saved?.best,5,label+' Norwegian checkpoint evidence changed');
     await page.locator('#eggenipa-world .eg-scene-reading:visible, #eggenipa-world .eg-portal[data-eg="reading"]:visible').first().click();
     await page.locator('#session-screen.active').waitFor({timeout:16000});
     await page.locator('#close-session').click();
     await page.locator('#eggenipa-world:visible').waitFor({timeout:16000});
     await page.locator('#eggenipa-world [data-eg="home"]').click();
     await page.locator('#home-screen.active').waitFor({timeout:16000});
     continue;
   }
   if(subject==='math'){
     const tv=page.locator('#subject-screen.active #tallvika-world');
     await tv.waitFor({state:'visible',timeout:16000});
     assert.deepEqual(await tv.locator('.tv-sign').evaluateAll(signs=>signs.map(s=>s.dataset.tv)),
       ['multiply','fraction','table','shop','clock'],label+' second-grade Tallvika activity signs');
     const old=await page.evaluate(id=>({
       checkpoint:state.journey.nodes[journeyNodeKey('math',2,id)],
       progress:journeyProgress('math',2),
       next:journeyRecommendedNode('math',2)?.id
     }),marked.math.id);
     assert.equal(old.checkpoint?.passed,true,label+' saved Math checkpoint missing');
     assert.ok(old.progress.total>0&&old.next,label+' original Math progress unavailable');
     assert.equal(await tv.locator('[data-tv="next"]').isEnabled(),true);
     await tv.locator('[data-tv="back"]').click();
     await page.locator('#home-screen.active').waitFor({timeout:16000});
     continue;
   }
   if(subject==='english'){
     // Kinnaklova deliberately replaces the visible Ordlandsbyen map.
     // The old checkpoint ID and evidence must STILL survive and remain
     // available to the existing journey engine when the child uses
     // the new direct Words/Sentences/Reading experience.
     const ki=page.locator('#subject-screen.active #kinnaklova-world');
     await ki.waitFor({state:'visible',timeout:16000});
     assert.deepEqual(await ki.locator('.ki-card').evaluateAll(cards=>cards.map(card=>card.dataset.ki)),['words','sentences','reading','picture-hunt','word-hunt'],
       label+' Kinnaklova missing direct Words, Sentences and Reading');
     assert.equal(await page.locator('#subject-screen.active .locked-journey-map:visible').count(),0,
       label+' retired English map unexpectedly shown');
     const legacy=await page.evaluate(id=>({
       checkpoint:state.journey.nodes[journeyNodeKey('english',2,id)],
       progress:journeyProgress('english',2),
       next:journeyRecommendedNode('english',2)?.id
     }),marked.english.id);
     assert.equal(legacy.checkpoint?.passed,true,
       label+' old English checkpoint evidence was lost');
     assert.equal(legacy.checkpoint?.best,5,
       label+' old English checkpoint score changed');
     assert.ok(legacy.progress.total>0&&legacy.next,
       label+' original English journey engine no longer sees its checkpoints');
     const beforeActivity=await page.evaluate(()=>JSON.stringify(state.journey.nodes));
     // The approved Kinnaklova front uses a live left-hand sign. The old
     // direct-activity cards intentionally remain in the DOM but are hidden.
     const oakSign=ki.locator('nav.laria-scene-navigation .ki-painted-words[data-ki="words"]');
     if(await oakSign.count()){
       await page.locator('#kinnaklova-world[data-ki-art="ready"]').waitFor({timeout:22000});
       await oakSign.waitFor({state:'visible',timeout:15000});
       await oakSign.click();
     }else await ki.locator('.ki-card[data-ki="words"]').click();
     await page.locator('#session-screen.active .laria-task-card').waitFor({timeout:16000});
     const session=await page.evaluate(()=>({
       subject:sessionScope?.subject,
       module:sessionScope?.module,
       count:sessionQuestions?.length||0,
       skills:sessionQuestions?.map(q=>q.skill)||[]
     }));
     assert.equal(session.subject,'english',label+' wrong subject after Kinnaklova Words');
     assert.equal(session.module,'words',label+' Words opened the wrong English module');
     // Words includes approved vocabulary, number and spelling exercises.
     // Keep the same strict module-to-skill contract as Kinnaklova's own QA.
     const allowedWords=['words','numbers','spelling','vocabulary'];
     assert.ok(session.count>=5&&session.skills.every(skill=>allowedWords.includes(skill)),
       label+' Words mixed in unrelated questions: '+session.skills.join(','));
     await page.locator('#close-session').click();
     await ki.waitFor({state:'visible',timeout:16000});
     assert.equal(await page.evaluate(()=>JSON.stringify(state.journey.nodes)),beforeActivity,
       label+' opening direct English play changed historical journey progress');
     // The painted scene replaces the temporary utility bar once the clean
     // master reaches ready. Prefer the real visible hit area, avoiding a
     // loading-to-ready race where the utility button vanishes mid-click.
     const paintedHome=ki.locator('.ki-painted-home');
     await page.waitForFunction(()=>{
       const world=document.querySelector('#kinnaklova-world');
       return world?.dataset.kiArt==='ready'||world?.dataset.kiArt==='missing'||world?.dataset.kiArt==='unapproved';
     },null,{timeout:20000});
     if(await paintedHome.isVisible())await paintedHome.click();
     else await ki.locator('.ki-utility [data-ki="home"]').click();
     await page.locator('#home-screen.active').waitFor({timeout:16000});
     continue;
   }
   if(subject==='geography'){
    const landing=page.locator('#laria-geography-world:visible');
    await landing.waitFor({timeout:16000});
    await page.evaluate(()=>window.LARIA_GEOGRAPHY_SCENE.journey());
   }
   const root=page.locator('#'+screen+'-screen.active .locked-journey-map');
   await root.waitFor({timeout:16000});
   await page.waitForFunction(s=>{
    const image=document.querySelector('.screen.active .locked-journey-image');
    return image?.complete&&image.naturalWidth===941&&
      document.querySelector('.screen.active .locked-journey-map')?.dataset.journeySubject===s;
   },subject,{timeout:16000});
   assert.match(await root.locator('.locked-journey-live-progress').innerText(),/1\s*\/\s*\d+/,
    label+' '+title+' has lost previously completed progress');
   const counts=await root.locator('.locked-journey-milestones[role="progressbar"]').evaluate(el=>({
    done:Number(el.getAttribute('aria-valuenow')),total:Number(el.getAttribute('aria-valuemax'))
   }));
   assert.equal(counts.done,1,label+' '+title+' old checkpoint not counted');
   assert.ok(counts.total>0,label+' '+title+' invalid total');
   assert.equal(await root.locator('.locked-journey-hotspot').count(),5);
   let replayable=false;
   for(let i=0;i<5;i++){
    const hotspot=root.locator('.locked-journey-hotspot').nth(i);
    // The persisted-checkpoint assertion is about the existing mission
    // sheet, not Playwright's synthetic auto-scroll through a tall portrait
    // map.  WebKit can otherwise finish a scroll after the pointer sequence
    // and leave this test waiting for a close button that was never opened.
    await hotspot.scrollIntoViewIfNeeded();
    await hotspot.click({force:true});
    const overlay=page.locator('.locked-journey-overlay:not([hidden])');
    await overlay.waitFor({state:'visible',timeout:5000});
    const item=page.locator('.locked-journey-overlay:not([hidden]) [data-locked-node="'+marked[subject].id+'"]');
    if(await item.count()){
     assert.equal(await item.isEnabled(),true,label+' '+title+' completed checkpoint was locked');
     assert.match(await item.innerText(),/Spill igjen/,
       label+' '+title+' old checkpoint no longer offered voluntary replay');
     const beforeReplay=await page.evaluate(()=>JSON.stringify(state.journey.nodes));
     // Validate that the enabled replay button REALLY launches the exact
     // persisted checkpoint and grade, not merely a changed text label.
     await page.evaluate(()=>{
      window.__replayedCheckpoint=null;
      window.startJourneyNode=(...args)=>{window.__replayedCheckpoint={kind:'subject',args}};
      window.startGeoJourneyNode=(...args)=>{window.__replayedCheckpoint={kind:'geo',args}};
     });
     await item.click();
     const launch=await page.evaluate(()=>window.__replayedCheckpoint);
     assert.deepEqual(launch?.args,subject==='geography'?[marked[subject].id,2]:
       [subject,marked[subject].id,2],
       label+' '+title+' completed checkpoint replay routed to wrong lesson');
     assert.equal(await overlay.isVisible(),false,
       label+' '+title+' overlay stayed open after replay launch');
     assert.equal(await page.evaluate(()=>JSON.stringify(state.journey.nodes)),beforeReplay,
       label+' '+title+' opening repeat mutated learning evidence');
     replayable=true;
     break;
    }
    await overlay.locator('.locked-sheet-close').click();
   }
   assert(replayable,label+' '+title+' lost checkpoint ID '+marked[subject].id);
   await root.locator('.locked-journey-back').click();
   if(subject==='norwegian'){
     // Preserve saved checkpoint data through Bokskogen -> Eggenipa -> Home.
     await page.locator('#eggenipa-world:visible').waitFor({timeout:16000});
     await page.locator('#eggenipa-world [data-eg="home"]').click();
   }else if(subject==='geography'){
     await page.locator('#laria-geography-world:visible').waitFor({timeout:12000});
     await page.locator('#laria-geography-world [data-gv="home"]').click();
   }
   await page.locator('#home-screen.active').waitFor({timeout:16000});
  }
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('laerlittmer-v2')).journey.nodes),before,
   label+' journey navigation altered saved child progress');
  assert.deepEqual(errors,[],label+' runtime errors');
  console.log('[locked persistence]',label,'historical checkpoints and Eggenipa/Kinnaklova direct play, remaining maps and reload OK');
  await context.close();
 }finally{await browser.close();}
}
(async()=>{
 await verify(chromium,'chromium-iphone',{width:390,height:844});
 await verify(webkit,'webkit-ipad-landscape',{width:1180,height:820});
})().catch(err=>{console.error(err);process.exitCode=1});
