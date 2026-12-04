'use strict';
const openHomeSubject=require('./helpers/laria-home-open-subject.cjs');
/* Geometry and interaction proof for the ORIGINAL Oct 10 image contract.
 * The SVG is a TEST-ONLY decoder stub, never shipped as app artwork.
 * Passing this test does NOT certify pixel parity with the approved PNGs.
 */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const originalArtApproved=fs.readFileSync(
 path.join(__dirname,'..','laer-litt-mer','locked-journey-renderer.js'),'utf8'
).includes('const ORIGINAL_SOURCE_IMAGES_VERIFIED=true;');
const output=process.env.LOCKED_JOURNEY_QA||'/tmp/laria-locked-journey-geometry';
fs.mkdirSync(output,{recursive:true});
const seed={
 version:7,progressSchemaVersion:3,profile:{grade:2,onboarded:true,name:'KartQA',avatar:'girl',setupVersion:2},
 mastery:{},mistakes:{},skillMastery:{},skillMistakes:{},skillLastSeen:{},masteryEvidence:{},skillEvidence:{},
 preferences:{sound:false,autoRead:false},lastMilestone:null,recentCountryWin:null,lastActivity:null,
 journey:{nodes:{},gradeWins:{},viewGrades:{}},answerLog:[],sessionLog:[],activeSession:null
};
const expected={
 norwegian:['Leselyset','Ordverkstedet','Historiehytta','Setningsbroen','Fortellingstårnet'],
 math:['Tallverkstedet','Formfabrikken','Brøklaben','Målebroen','Problemtårnet'],
 english:['Startplassen','Ordhandelen','Grammatikkhuset','Snakkekaféen','Fortellingsslottet'],
 geography:['Basecamp','Kartkroken','Utforskertårnet','Naturstien','Observatoriet']
};
const mockImage='<svg xmlns="http://www.w3.org/2000/svg" width="941" height="1672" viewBox="0 0 941 1672"><rect width="941" height="1672" fill="#e0d5b9"/><rect x="30" y="30" width="881" height="1612" rx="15" fill="#badbd1"/><path d="M20 1620L900 250" stroke="#99754a" stroke-width="45"/></svg>';
async function run(engine,label,viewport){
 const browser=await engine.launch({headless:true,args:engine===chromium?['--no-sandbox']:[]});
 try{
  const ctx=await browser.newContext({viewport,isMobile:viewport.width<600,hasTouch:true,
    reducedMotion:'reduce',serviceWorkers:'block'});
  const page=await ctx.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(value=>{
    // Seed only the first document. Reloads must preserve the exact profile
    // written by the test, just like a real child returning to the app.
    if(!localStorage.getItem('laerlittmer-v2'))
      localStorage.setItem('laerlittmer-v2',JSON.stringify(value));
    window.LARIA_LOCKED_JOURNEY_QA_ART=true;
  },seed);
  await page.route('https://raw.githubusercontent.com/**',r=>r.abort());
  await page.route('https://api.worldbank.org/**',r=>r.abort());
  await page.route('**/locked-journeys/*-locked-20261010.png',r=>r.fulfill({
    status:200,contentType:'image/svg+xml',body:mockImage,headers:{'cache-control':'no-store'}}));
  const url=process.env.QA_URL||'http://127.0.0.1:8765/laer-litt-mer/?app=laria';
  await page.goto(url+'&locked-geometry='+label,{waitUntil:'domcontentloaded'});
  await page.locator('#home-screen.active .bc12.bc15-locked-home').waitFor({state:'visible',timeout:22000});
  for(const subject of Object.keys(expected)){
   const screen=subject==='geography'?'geography':'subject';
   await openHomeSubject(page,subject);
   await page.locator('#'+screen+'-screen.active').waitFor({timeout:16000});
   if(subject==='geography'){
     const entry=page.locator('#laria-geography-world:visible');
     await entry.waitFor({timeout:16000});
     await page.evaluate(()=>window.LARIA_GEOGRAPHY_SCENE.journey());
     await page.locator('#geo-journey-map:visible').waitFor({timeout:16000});
   }
   if(subject==='norwegian'){
     const world=page.locator('#eggenipa-world:visible');
     await world.waitFor({timeout:16000});
     assert.deepEqual(await world.locator('.eg-portal').evaluateAll(nodes=>nodes.map(el=>el.dataset.eg)),
       ['words','find','reading'],label+' Norsk has lost its approved activities');
     assert.equal(await page.locator('#subject-screen.active .locked-journey-map:visible').count(),0,
       label+' removed Bokskogen map returned');
     assert.ok(await page.evaluate(()=>journeyModel('norwegian',2).nodes.length)>=7,
       label+' previously saved Norsk journey IDs were removed');
     const before=await page.evaluate(()=>JSON.stringify(JSON.parse(localStorage.getItem('laerlittmer-v2')).journey));
     await world.locator('.eg-home').click();
     await page.locator('#home-screen.active').waitFor({timeout:12000});
     assert.equal(await page.evaluate(()=>JSON.stringify(JSON.parse(localStorage.getItem('laerlittmer-v2')).journey)),before,
       label+' entering Eggenipa fabricated history');
     continue;
   }
   if(subject==='english'){
     // Direct Kinnaklova replaces the invisible Ordlandsbyen map. Assert
     // that real portals work and no old journey stop is fabricated.
     const world=page.locator('#subject-screen.active #kinnaklova-world');
     await world.waitFor({state:'visible',timeout:16000});
     assert.deepEqual(await world.locator('.ki-card').evaluateAll(cards=>cards.map(card=>card.dataset.ki)),
       ['words','sentences','reading','picture-hunt','word-hunt'],label+' five real Kinnaklova portals');
     assert.equal(await page.locator('#subject-screen.active .locked-journey-map:visible').count(),0,
       label+' retired English journey must remain hidden');
     assert.ok(await page.evaluate(()=>journeyModel('english',2).nodes.length)>0,
       label+' legacy English progress data must still exist');
     const journeyBefore=await page.evaluate(()=>JSON.stringify(state.journey?.nodes||{}));
     await world.locator('.ki-painted-hit[data-ki="words"]:visible').click();
     await page.locator('#session-screen.active .laria-task-card').waitFor({timeout:16000});
     assert.deepEqual(await page.evaluate(()=>({
       type:sessionScope?.type,subject:sessionScope?.subject,module:sessionScope?.module,
       questions:sessionQuestions?.length
     })),{type:'subject',subject:'english',module:'words',questions:5},
       label+' Kinnaklova Words must open five actual English questions');
     await page.locator('#close-session').click();
     await world.waitFor({state:'visible',timeout:16000});
     assert.equal(await page.evaluate(()=>JSON.stringify(state.journey?.nodes||{})),journeyBefore,
       label+' direct learning must not fabricate old journey-node completions');
     // The clean painted background switches navigation controls when image integrity
     // settles. Wait before deciding, otherwise the temporary utility link can vanish
     // during a Playwright click on iPad.
     await page.waitForFunction(()=>{
       const host=document.querySelector('#subject-screen.active #kinnaklova-world');
       return ['ready','missing','unapproved'].includes(host?.dataset.kiArt);
     },null,{timeout:20000});
     const back=world.locator('.ki-utility [data-ki="home"]');
     if(await back.isVisible())await back.click();
     else await world.locator('.ki-painted-home').click();
     await page.locator('#home-screen.active').waitFor({timeout:16000});
     continue;
   }
   if(subject==='math'){
     const tv=page.locator('#subject-screen.active #tallvika-world');
     await tv.waitFor({state:'visible',timeout:16000});
     assert.deepEqual(await tv.locator('.tv-sign').evaluateAll(signs=>signs.map(s=>s.dataset.tv)),
       ['multiply','fraction','table','shop','clock'],label+' second-grade Tallvika activity signs');
     assert.ok(await page.evaluate(()=>journeyModel('math',2).nodes.length)>=7,label+' original Math node IDs removed');
     await tv.locator('[data-tv="back"]').click();
     await page.locator('#home-screen.active').waitFor({timeout:12000});
     continue;
   }
   // Nordlysleiren reuses the exact original Tallvika troll selection.
   // Switching companion art must never modify the journey's saved progress.
   if(subject==='geography'){
     const companion=page.locator('#geo-journey-now #geo-journey-troll');
     await companion.waitFor({state:'attached',timeout:16000});
     const previous=await page.evaluate(()=>({
       choice:state.profile?.tallvikaTroll,journey:JSON.stringify(state.journey)
     }));
     assert.equal(await companion.getAttribute('data-troll'),'storesoster',
       label+' default Nordlysleiren companion is not original Storesøster');
     assert.equal((await page.locator('#geo-journey-now').innerText()).includes('🦊'),false,
       label+' retired fox is still visible in Nordlysleiren');
     for(const choice of ['lillesoster','lillebror','storesoster']){
       // The companion contract is a persisted profile contract. Reloading from
       // storage avoids coupling this browser test to a transient render queue.
       await page.evaluate(id=>{
         const saved=JSON.parse(localStorage.getItem('laerlittmer-v2'));
         saved.profile={...saved.profile,tallvikaTroll:id};
         localStorage.setItem('laerlittmer-v2',JSON.stringify(saved));
       },choice);
       await page.reload({waitUntil:'domcontentloaded'});
       await page.locator('#home-screen.active .bc12.bc15-locked-home').waitFor({state:'visible',timeout:22000});
       await openHomeSubject(page,'geography');
       await page.locator('#geography-screen.active').waitFor({timeout:16000});
       const landing=page.locator('#laria-geography-world:visible');
       await landing.waitFor({timeout:16000});
       await page.evaluate(()=>window.LARIA_GEOGRAPHY_SCENE.journey());
       await page.locator('#geo-journey-map:visible').waitFor({timeout:16000});
       await companion.waitFor({state:'attached',timeout:16000});
       assert.equal(await companion.getAttribute('data-troll'),choice,
         label+' Geografi did not reuse selected original troll '+choice);
       assert.ok((await companion.getAttribute('src')).endsWith('/'+choice+'.webp'),
         label+' Geografi rendered wrong original asset for '+choice);
       const traveler=page.locator('#geography-screen.active .locked-journey-traveler[data-troll]');
       await traveler.waitFor({state:'attached',timeout:20000});
       assert.equal(await traveler.getAttribute('data-troll'),choice,
         label+' Nordlysleiren map did not reuse selected troll '+choice);
       assert.ok((await traveler.locator(':scope > img').getAttribute('src')).endsWith('/'+choice+'.webp'),
         label+' Nordlysleiren map rendered wrong troll asset for '+choice);
       assert.equal(await traveler.locator(':scope > .laria-fox-wardrobe-art, :scope > .laria-fox-wardrobe-placed').count(),0,
         label+' fox wardrobe was layered over Nordlysleiren troll '+choice);
       const profileTroll=page.locator('#geography-screen.active .locked-journey-profile[data-troll]');
       assert.equal(await profileTroll.getAttribute('data-troll'),choice,
         label+' Nordlysleiren profile badge did not reuse selected troll '+choice);
     }
     await page.evaluate(choice=>{
       const saved=JSON.parse(localStorage.getItem('laerlittmer-v2'));
       const profile={...saved.profile};
       if(choice)profile.tallvikaTroll=choice;else delete profile.tallvikaTroll;
       saved.profile=profile;
       localStorage.setItem('laerlittmer-v2',JSON.stringify(saved));
     },previous.choice);
     assert.equal(await page.evaluate(()=>JSON.stringify(state.journey)),previous.journey,
       label+' changing the Geografi companion modified stored journey evidence');
   }
   // A map host exists immediately for the approved loading frame. Geometry
   // must be inspected only once the exact 941x1672 interactive map is ready.
   await page.waitForFunction(s=>{
     const map=document.querySelector('.screen.active .locked-journey-map');
     const img=map?.querySelector('.locked-journey-image');
     return map?.dataset.journeySubject===s&&img?.complete&&
       img.naturalWidth===941&&img.naturalHeight===1672&&
       !map.querySelector('.locked-journey-art-guard');
   },subject,{timeout:20000});
   const base='#'+screen+'-screen.active .locked-journey-map';
   assert.equal(await page.locator(base+' .locked-journey-hotspot').count(),5,label+' '+subject+' landmark count');
   // Cleanup patches are not map replacements: they sit above the exact
   // reference decoder but under every marker and selected character.
   const cleaned=page.locator(base+' .locked-journey-fox-free');
   assert.equal(await cleaned.count(),1,label+' '+subject+' must cover painted sample fox');
   await cleaned.evaluate(img=>img.decode());
   const layer=await cleaned.evaluate(img=>{
     const ir=img.getBoundingClientRect(),br=img.closest('.locked-journey-board').getBoundingClientRect();
     const st=getComputedStyle(img);
     return {naturalW:img.naturalWidth,naturalH:img.naturalHeight,
       w:ir.width/br.width,h:ir.height/br.height,
       touch:st.pointerEvents,z:Number(st.zIndex),loaded:img.complete};
   });
   assert(layer.loaded&&layer.naturalW>200&&layer.naturalH>200,label+' '+subject+' cleanup patch did not load');
   assert(layer.w>0.24&&layer.w<0.35&&layer.h>0.13&&layer.h<0.22,label+' '+subject+' patch geometry '+JSON.stringify(layer));
   assert.equal(layer.touch,'none',label+' '+subject+' cleanup image must not block taps');
   assert.equal(layer.z,1,label+' '+subject+' cleanup image must remain behind traveler and signs');
   assert.equal(await page.locator(base+' .locked-journey-profile img').count(),1,label+' selected profile avatar layer missing');
   const liveProgress=(await page.locator(base+' .locked-journey-live-progress').innerText()).trim();
   assert.match(liveProgress,/^★\s*0\s*\/\s*\d+$/,label+' '+subject+' must cover painted 127 with real journey progress');
   assert.equal(liveProgress.includes('127'),false,label+' painted sample score leaked into live UI');
   const bar=page.locator(base+' .locked-journey-milestones[role="progressbar"]');
   assert.equal(await bar.count(),1,label+' required lesson progression missing');
   const counts=await bar.evaluate(el=>({now:Number(el.getAttribute('aria-valuenow')),max:Number(el.getAttribute('aria-valuemax')),
     done:el.querySelectorAll('.is-done').length,current:el.querySelectorAll('.is-current').length}));
   assert.ok(counts.now>=0&&counts.max>0&&counts.now<=counts.max,label+' impossible progress numbers');
   assert.equal(counts.done,Math.floor(counts.now/counts.max*4+1e-9),label+' misleading milestone count');
   assert.equal(counts.current,counts.now===counts.max?0:1,label+' should mark active progress quartile');
   await page.waitForTimeout(240);
   const focused=await page.locator(base+' .locked-journey-hotspot.state-current').first().evaluate(el=>{
     const r=el.getBoundingClientRect();
     const board=el.closest('.locked-journey-board');
     return {centerY:r.y+r.height/2,viewport:innerHeight,boardHeight:board.getBoundingClientRect().height,
       touchAction:getComputedStyle(board).touchAction};
   });
   assert(focused.centerY>=0&&focused.centerY<=focused.viewport,
     label+' '+subject+' next place should be visible on entry '+JSON.stringify(focused));
   assert.notEqual(focused.touchAction,'none',label+' native page navigation/zoom was disabled');
   const names=await page.locator(base+' .locked-journey-hotspot').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('aria-label')));
   assert(names.every((s,i)=>s.includes(expected[subject][i])),label+' '+subject+' wrong painted places '+JSON.stringify(names));
   const geometry=await page.evaluate(()=>{
    const board=document.querySelector('.screen.active .locked-journey-board').getBoundingClientRect();
    const img=document.querySelector('.screen.active .locked-journey-image');
    const imageBox=img.getBoundingClientRect();
    return {ratio:board.width/board.height,imageRatio:imageBox.width/imageBox.height,
      w:board.width,h:board.height,natural:[img.naturalWidth,img.naturalHeight],
      hits:[...document.querySelectorAll('.screen.active .locked-journey-hotspot')].map(node=>{
        const r=node.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,boardX:r.x-board.x,boardY:r.y-board.y}
      }),overflow:document.documentElement.scrollWidth-innerWidth};
   });
   assert(Math.abs(geometry.ratio-941/1672)<.003,label+' '+subject+' artwork stretched '+JSON.stringify(geometry));
   assert(Math.abs(geometry.imageRatio-941/1672)<.003,label+' '+subject+' artwork cropped '+JSON.stringify(geometry));
   assert.deepEqual(geometry.natural,[941,1672],label+' art decoder');
   assert(geometry.overflow<=1,label+' '+subject+' horizontal overflow '+JSON.stringify(geometry));
   assert(geometry.hits.every(h=>h.w>=44&&h.h>=44&&h.boardX>=0&&h.boardY>=0&&h.boardX+h.w<=geometry.w+1&&h.boardY+h.h<=geometry.h+1),label+' '+subject+' touch targets invalid '+JSON.stringify(geometry));
   const before=await page.evaluate(()=>JSON.stringify(JSON.parse(localStorage.getItem('laerlittmer-v2')).journey));
   for(let i=0;i<5;i++){
    await page.locator(base+' .locked-journey-hotspot').nth(i).click();
    await page.locator('.locked-journey-overlay:not([hidden])').waitFor();
    assert.equal((await page.locator('.locked-journey-sheet h2').innerText()).trim(),expected[subject][i],label+' '+subject+' place '+i);
    await page.locator('.locked-sheet-close').click();
   }
   // Original engine already provides optional "Sniktitt" for future areas.
   // The locked illustration must retain that preview without fabricating
   // mastery, changing node IDs or activating ordinary lesson mode.
   await page.evaluate(()=>{
     window.__lockedPreview=null;
     window.startJourneyWorldPreview=(...args)=>{window.__lockedPreview={kind:'subject',args}};
     window.startGeoWorldPreview=(...args)=>{window.__lockedPreview={kind:'geo',args}};
   });
   const futureSpots=page.locator(base+' .locked-journey-hotspot.state-future');
   let checkedPreview=false;
   for(let k=0;k<await futureSpots.count();k++){
     await futureSpots.nth(k).click();
     const preview=page.locator('.locked-journey-overlay:not([hidden]) [data-locked-preview]');
     const candidate=await page.evaluate(s=>{
       const geo=s==='geography',grade=journeyViewGrade(s);
       const model=geo?geoJourneyModel(grade):journeyModel(s,grade);
       const first=journeyFirstOpenArea(model,geo?geoJourneyAreaComplete:journeyAreaComplete);
       const complete=geo?geoJourneyProgress(grade).complete:journeyProgress(s,grade).complete;
       const buttons=[...document.querySelectorAll('.locked-journey-overlay:not([hidden]) [data-locked-node]:disabled')];
       return !complete&&buttons.some(btn=>{
         const node=model.nodes.find(n=>n.id===btn.dataset.lockedNode);
         return node?.type===(geo?'geo-skill':'skill')&&
           model.areas.findIndex(a=>a.id===node.areaId)===first+1;
       });
     },subject);
     assert.equal((await preview.count())>0,candidate,
       label+' '+subject+' sneak peek must be offered ONLY for the next original area');
     if(candidate&&!checkedPreview){
       await preview.click();
       const called=await page.evaluate(()=>window.__lockedPreview);
       assert(called?.args?.length===2+(subject!=='geography'?1:0),label+' original preview signature');
       assert.equal(called?.args?.at(-1),2,label+' sneak peek grade changed');
       assert.equal(called?.kind,subject==='geography'?'geo':'subject');
       checkedPreview=true;
     }else{
       await page.locator('.locked-sheet-close').click();
     }
   }
   if(!checkedPreview)console.log('[locked preview] no next-area skill eligible at '+label+' '+subject);
   const after=await page.evaluate(()=>JSON.stringify(JSON.parse(localStorage.getItem('laerlittmer-v2')).journey));
   assert.equal(after,before,label+' map interactions and preview must not modify progress');
   await page.locator(base+' .locked-journey-options').click();
   assert.equal(await page.locator('.locked-journey-grade-grid button').count(),10,label+' grade selector still available');
   // Older children still get their EXISTING map, not art meant for grades 1–2.
   await page.locator('.locked-journey-grade-grid [data-locked-grade="3"]').click();
   await page.waitForFunction(s=>journeyViewGrade(s)===3&&!document.querySelector('.screen.active .locked-journey-map'),subject);
   assert.equal(await page.locator('#'+screen+'-screen.active').evaluate(el=>el.classList.contains('locked-journey-active')),false,label+' art class leaked into grade 3');
   await page.evaluate(s=>setJourneyViewGrade(s,2),subject);
   await page.waitForFunction(s=>journeyViewGrade(s)===2&&document.querySelector('.screen.active .locked-journey-map')?.dataset.journeySubject===s,subject);
   assert.equal(await page.locator(base+' .locked-journey-hotspot').count(),5,label+' reference map did not return after grade switch');
   if(subject==='math'){
     assert.equal(await page.locator('#math-lab-entry').isVisible(),false,
       label+' locked Tallenga must not duplicate the Brøklaben under the painted journey');
     const savedBefore=await page.evaluate(()=>JSON.stringify(JSON.parse(localStorage.getItem('laerlittmer-v2')).journey));
     await page.locator(base+' .locked-journey-hotspot').nth(2).click();
     const existing=page.locator('.locked-journey-overlay:not([hidden]) [data-locked-existing="fraction-lab"]');
     await existing.waitFor({timeout:10000});
     await existing.click();
     await page.locator('#fraction-lab-screen.active').waitFor({timeout:12000});
     await page.locator('#fraction-lab-root .fr6-workshop').waitFor({timeout:12000});
     assert.equal(await page.locator('#fraction-lab-root .fr2-home-card[data-page]').count(),0,label+' Tallenga should begin with the cake, not six mandatory choices');
     assert.equal(await page.locator('#fraction-lab-root .fr6-result .fr2-fraction').getAttribute('aria-label'),'1 av 4');
     await page.locator('#fraction-lab-root .fr6-nav [data-page="home"]').click();
     assert.equal(await page.locator('#fraction-lab-root .fr2-home-card[data-page]').count(),5,'optional games remain available');
     await page.locator('#fraction-lab-root .fr2-home-grid .fr2-home-card[data-page="explore"]').click();
     await page.locator('#fraction-lab-root .fr2-explore').waitFor({timeout:12000});
     await page.locator('#fraction-lab-back').click();
     await page.locator('#fraction-lab-root .fr6-workshop').waitFor({timeout:12000});
     await page.locator('#fraction-lab-back').click();
     await page.locator('#subject-screen.active .locked-journey-map').waitFor({timeout:12000});
     const savedAfter=await page.evaluate(()=>JSON.stringify(JSON.parse(localStorage.getItem('laerlittmer-v2')).journey));
     assert.equal(savedAfter,savedBefore,label+' Brøklaben must not fabricate journey progress');
   }
   await page.evaluate(()=>{
    window.__lockedLaunch=null;
    window.startJourneyNode=(...args)=>{window.__lockedLaunch={kind:'subject',args}};
    window.startGeoJourneyNode=(...args)=>{window.__lockedLaunch={kind:'geo',args}};
   });
   await page.locator(base+' .locked-journey-hotspot').first().click();
   const firstAvailable=page.locator('.locked-journey-missions button[data-locked-node]:not([disabled])').first();
   await firstAvailable.waitFor({timeout:10000});
   const selectedId=await firstAvailable.getAttribute('data-locked-node');
   await firstAvailable.click();
   const launched=await page.evaluate(()=>window.__lockedLaunch);
   assert.deepEqual(launched?.args,subject==='geography'?[selectedId,2]:[subject,selectedId,2],label+' existing mission ID and grade must survive');
   await page.screenshot({path:output+'/'+label+'-'+subject+'-test-geometry.png',fullPage:true});
   // The long 941x1672 map uses a floating back control whenever the
   // original painted/native back target has scrolled out of view. Verify the
   // *visible* action, then require the real Home screen, not just a click.
   const backAction=page.locator(base+' .locked-journey-back:visible, '+base+' .locked-journey-floating-back:visible').first();
   await backAction.click();
   try{
    // Geografireisen was opened from the Geografi landing. Back returns
    // to that real illustrated subject scene; its round Home control then
    // returns to Basecamp. Requiring a direct jump skipped a useful level.
    if(subject==='geography'){
     await page.locator('#geography-screen.active #laria-geography-world .gv-brand:visible').waitFor({timeout:16000});
     await page.locator('#geography-screen.active #laria-geography-world .gv-home:visible').click();
    }
    await page.locator('#home-screen.active').waitFor({timeout:16000});
   }catch(error){
    const diagnosis=await page.evaluate(()=>({
     activeScreen:document.querySelector('.screen.active')?.id||null,
     homeScreen:document.getElementById('home-screen')?.className||null,
     geographyScreen:document.getElementById('geography-screen')?.className||null,
     subjectScreen:document.getElementById('subject-screen')?.className||null,
     origin:window.LARIA_BASECAMP_RETURN_VIEW?.()||null,
     floatingBackHidden:document.querySelector('.screen.active .locked-journey-floating-back')?.hidden??null,
     overlayOpen:!!document.querySelector('.screen.active .locked-journey-overlay:not([hidden])'),
     visibleText:document.querySelector('.screen.active')?.textContent?.slice(0,260)||null
    }));
    await page.screenshot({path:output+'/'+label+'-'+subject+'-back-navigation-failure.png',fullPage:true});
    error.message+='\\nReal-app back-navigation diagnostic: '+JSON.stringify(diagnosis);
    throw error;
   }
  }
  assert.deepEqual(errors,[],label+' page errors '+JSON.stringify(errors));
  console.log('[locked geometry]',label,JSON.stringify(viewport),'three original map worlds plus Tallvika, mission routing and progress persistence OK');
  await ctx.close();
 }finally{await browser.close()}
}
async function verifyProductionFallback(){
 // Once all four originals have been explicitly approved, the real-PNG
 // screenshot suite tests their live rendering. The legacy fallback is then
 // intentionally inactive and must not be asserted as if art were missing.
 if(originalArtApproved){
  console.log('[locked fallback] skipped: approved originals are active; real-PNG QA is authoritative');
  return;
 }
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{
  const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const page=await ctx.newPage(),originalRequests=[],errors=[];
  page.on('request',req=>{if(req.url().includes('/locked-journeys/')&&req.url().endsWith('.png'))originalRequests.push(req.url())});
  page.on('pageerror',err=>errors.push(err.message));
  await page.addInitScript(value=>localStorage.setItem('laerlittmer-v2',JSON.stringify(value)),seed);
  await page.route('https://raw.githubusercontent.com/**',r=>r.abort());
  await page.route('https://api.worldbank.org/**',r=>r.abort());
  const url=process.env.QA_URL||'http://127.0.0.1:8765/laer-litt-mer/?app=laria';
  await page.goto(url+'&locked-fallback=1',{waitUntil:'domcontentloaded'});
  await page.locator('#home-screen.active .bc12.bc15-locked-home').waitFor({state:'visible',timeout:22000});
  for(const subject of Object.keys(expected)){
   const screen=subject==='geography'?'geography':'subject';
   await openHomeSubject(page,subject);
   await page.locator('#'+screen+'-screen.active').waitFor({timeout:10000});
   assert.equal(await page.locator('#'+screen+'-screen.active .locked-journey-map').count(),0,'Unverified original art activated on '+subject);
   await page.locator('#'+screen+'-screen .bok-v10-home:visible, #'+screen+'-screen .premium-world-back:visible, #'+screen+'-back:visible').first().click();
   await page.locator('#home-screen.active').waitFor();
  }
  assert.deepEqual(originalRequests,[],'Unverified image requests produced 404 errors');
  assert.deepEqual(errors,[],'Production fallback raised JS runtime errors');
  await ctx.close();
  console.log('[locked fallback] 4 legacy worlds remain reachable with zero original-image requests');
 }finally{await browser.close()}
}
(async()=>{
 await verifyProductionFallback();
 for(const [label,engine,viewport] of [
  ['chromium-iphone-portrait',chromium,{width:390,height:844}],
  ['webkit-iphone-portrait',webkit,{width:390,height:844}],
  ['webkit-iphone-landscape',webkit,{width:667,height:375}],
  ['webkit-small-iphone',webkit,{width:320,height:568}],
  ['webkit-ipad-portrait',webkit,{width:820,height:1180}],
  ['webkit-ipad-landscape',webkit,{width:1180,height:820}]
 ])await run(engine,label,viewport);
})().catch(e=>{console.error(e);process.exitCode=1});
