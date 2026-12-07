/* Læria basecamp v12 + Ordjakt: local browser regression and responsive touch checks. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const openHomeSubject=require('./helpers/laria-home-open-subject.cjs');
(async()=>{
 const screenshots=process.env.QA_SCREENSHOTS||'/tmp/laria-v12-qa';fs.mkdirSync(screenshots,{recursive:true});
 const errors=[];
 const engines=[['chromium',chromium],['webkit',webkit]];
 for(const [engineName,engine] of engines){
 const browser=await engine.launch({headless:true,args:engineName==='chromium'?['--no-sandbox']:[],
   ...(engineName==='chromium'&&process.env.LARIA_CHROMIUM_PATH?{executablePath:process.env.LARIA_CHROMIUM_PATH}:{})});
 for(const [name,width,height] of [['ipad-landscape',1180,820],['ipad-portrait',820,1180],['iphone',390,844],['small-phone',320,568],['desktop',1024,768]]){
  const context=await browser.newContext({viewport:{width,height},isMobile:name.includes('phone'),hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(engineName+' '+name+': '+e.message));
  const requested=[];
  page.on('request',req=>requested.push(req.url()));
  if(engineName==='chromium'&&name==='iphone'){
    await page.route('https://raw.githubusercontent.com/**',async route=>{await new Promise(r=>setTimeout(r,5000));await route.fulfill({status:200,contentType:'application/json',body:'{"type":"FeatureCollection","features":[]}'});});
    await page.route('https://api.worldbank.org/**',async route=>{await new Promise(r=>setTimeout(r,5000));await route.fulfill({status:200,contentType:'application/json',body:'[{},[]]'});});
  }
  const seed={version:7,progressSchemaVersion:3,profile:{grade:2,onboarded:true,name:'Testbarn',avatar:'boy',setupVersion:2,tallvikaTroll:'storesoster'},mastery:{},mistakes:{},skillMastery:{},skillMistakes:{},skillLastSeen:{},masteryEvidence:{},skillEvidence:{},preferences:{sound:false,autoRead:false},lastMilestone:null,recentCountryWin:null,lastActivity:null,journey:{nodes:{},gradeWins:{},viewGrades:{}},answerLog:[],sessionLog:[],activeSession:null};
  await page.addInitScript(s=>localStorage.setItem('laerlittmer-v2',JSON.stringify(s)),seed);
  // The interaction suite must exercise the exact checked-out PR code in both engines.
  // Published-runtime coverage runs separately in test:laria-live; using it here can
  // accidentally test an older Pages deployment than the change under review.
  const localUrl=process.env.QA_URL||'http://127.0.0.1:8765/laer-litt-mer/?app=laria';
  const targetUrl=localUrl+(localUrl.includes('?')?'&':'?')+'basecampqa='+Date.now();
  console.log('[basecamp]',engineName,name,'goto',targetUrl);
  const bootStarted=Date.now();
  await page.goto(targetUrl,{waitUntil:engineName==='chromium'&&name==='iphone'?'domcontentloaded':'networkidle'});
  try{
    const bootTimeout=engineName==='webkit'?20000:10000;
    await page.waitForFunction(()=>{
      const host=document.querySelector('.bc12'),screen=document.getElementById('home-screen');
      const subjects=host?.querySelectorAll('.bc14-subject');
      return !!(host&&screen?.classList.contains('active')&&!host.hidden&&
        window.LARIA_BASECAMP_DIAG?.render&&subjects?.length===4&&![...subjects].some(x=>x.disabled));
    },null,{timeout:bootTimeout});
  }catch(err){
    const boot=await page.evaluate(()=>({
      href:location.href,
      active:document.querySelector('.screen.active')?.id||null,
      onboarding:document.getElementById('onboarding')?.className||null,
      bc12Count:document.querySelectorAll('.bc12').length,
      bc12Hidden:document.querySelector('.bc12')?.hidden??null,
      globeCount:document.querySelectorAll('.bc12-place[data-camp="globe"]').length,
      globeDisabled:document.querySelector('.bc12-place[data-camp="globe"]')?.disabled??null,
      profile:JSON.parse(localStorage.getItem('laerlittmer-v2')||'null')?.profile||null,
      ready:document.readyState,
      bodyClass:document.body?.className||'',
      basecampDiag:window.LARIA_BASECAMP_DIAG||null,
      basecampScript:[...document.scripts].find(s=>s.src.includes('home-basecamp-v12.js'))?.src||null,
      basecampResource:performance.getEntriesByType('resource').filter(x=>String(x.name).includes('home-basecamp-v12.js')).map(x=>({name:x.name,duration:x.duration,transferSize:x.transferSize}))
    }));
    throw new Error(`Basecamp bootstrap failed: engine=${engineName} viewport=${name} state=${JSON.stringify(boot)} pageErrors=${JSON.stringify(errors.slice(-5))}; ${err.message}`);
  }
  if(engineName==='chromium'&&name==='iphone'){
    const homeReadyMs=Date.now()-bootStarted;
    assert.ok(homeReadyMs<2500,'iphone cold Home took too long: '+homeReadyMs+'ms');
    assert.equal(requested.some(u=>u.includes('raw.githubusercontent.com')||u.includes('api.worldbank.org')),false,'Home must not start external geography data during critical startup');
    assert.equal(await page.locator('.bc14-subject[data-camp="subject-geography"]').isEnabled(),true,'geography subject must be interactive on first Home paint');
    console.log('[perf] iphone cold-home',homeReadyMs+'ms');
  }
  assert.equal(await page.locator('.bc12').getAttribute('data-release'),'basecamp-rc1',name+' wrong Basecamp release');
  assert.equal(await page.locator('.bc12-nav button').count(),5,name+' must expose five main navigation choices');
  assert.deepEqual(await page.locator('.bc12-nav button').evaluateAll(nodes=>nodes.map(n=>n.dataset.camp)),['home','travel','explore','collection','wardrobe'],name+' main navigation action contract changed');
  const progressPath=page.locator('.bc12-route-progress');
  assert.equal(await progressPath.count(),1,name+' needs a single physical journey-progress path');
  const progressVar=await page.locator('.bc12').evaluate(el=>getComputedStyle(el).getPropertyValue('--bc12-progress').trim());
  assert.match(progressVar,/^\d+(?:\.\d+)?$/,name+' journey progress must be bound to world state');
  // Eligible Home must reach its approved v16 rail, not report an earlier
  // v15 paint as final. The later v16 transition can replace the entire rail.
  const expectedV16=await page.evaluate(({name,width,height})=>{
    const device=name.includes('phone')?'phone':
      name==='desktop'&&window.LARIA_HOME_V16?.supportsDesktop?.()?'desktop':'ipad';
    return device+'-v16-'+(width<height?'portrait':'landscape');
  },{name,width,height});
  await page.waitForFunction(expected=>{
    const h=document.querySelector('#home-screen.active .bc12.bc15-locked-home');
    return h?.dataset.bc15Asset===expected&&h.dataset.bc15CardArt==='owner-approved-v16-painted'&&
      !h.classList.contains('bc15-pending');
  },expectedV16,{timeout:30000});
  await page.screenshot({path:`${screenshots}/${engineName}-${name}.png`,fullPage:true});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' horizontal overflow');
  assert.equal(await page.locator('.bc14-subject:visible').count(),0,
    name+' v16 must hide retired subject hotspots');
  assert.equal(await page.locator('.bc15-v16-signs button:visible').count(),4,
    name+' v16 must expose four left-hand wooden signs');
  assert.equal(await page.locator('.bc15-v16-troll:visible').count(),1,
    name+' separate selected TrollActor missing');
  assert.equal(await page.locator('.bc12-nav button:visible').count(),4,
    name+' v16 must expose four bottom buttons');
  await page.locator('.bc12-nav [data-camp="explore"]').tap();
  await page.locator('.bc13-panel:not([hidden]) [data-bc13-action="globe"]').waitFor();
  assert.equal(await page.locator('.bc12.bc15-locked-home').count(),0,name+' locked Home must yield to the existing Explore map-board');
  for(const [action,screen,back] of [['globe','world','world-back'],['fraction','fraction-lab','fraction-lab-back'],['multiply','multiplication-lab','multiplication-lab-back']]){
   console.log('[basecamp]',engineName,name,'open',action);
   const actionStarted=Date.now();
   await page.locator(`.bc13-card[data-bc13-action="${action}"]`).tap();
   await page.locator(`#${screen}-screen.active`).waitFor({timeout:10000});
   if(engineName==='chromium'&&name==='iphone'&&action==='globe'){
    const openMs=Date.now()-actionStarted;
    assert.ok(openMs<900,'iphone Home -> globe took too long: '+openMs+'ms');
    await page.waitForFunction(()=>document.getElementById('world-screen')?.dataset.mapPerspective==='globe',null,{timeout:1500});
    await page.locator('#globe-canvas').waitFor({state:'visible',timeout:1500});
    await page.waitForFunction(()=>document.getElementById('world-screen')?.dataset.premiumGlobeMode==='classic',null,{timeout:900});
    await page.waitForFunction(()=>Number(document.getElementById('world-screen')?.dataset.globeReadyMs||0)>0,null,{timeout:900});
    const globeState=await page.evaluate(()=>({
      cssW:document.getElementById('globe-canvas')?._cssW||0,
      cssH:document.getElementById('globe-canvas')?._cssH||0,
      readyMs:Number(document.getElementById('world-screen')?.dataset.globeReadyMs||0),
      immediate:document.getElementById('world-screen')?.dataset.openedImmediately||''
    }));
    const atlasBox=await page.locator('#globe-canvas').boundingBox();
    assert.ok(atlasBox&&atlasBox.width>=200&&atlasBox.height>=180,'iphone spherical globe was not drawn immediately: '+JSON.stringify(atlasBox));
    assert.equal(globeState.immediate,'true','globe screen did not switch immediately');
    assert.ok(globeState.readyMs>0&&globeState.readyMs<900,'globe renderer took too long after tap: '+JSON.stringify(globeState));
    assert.equal(requested.some(u=>u.includes('geografi-verden.png')||u.includes('globe-map-art-v1.png')),false,'opening globe must not fetch multi-megabyte static geography art');
    console.log('[perf] iphone home-to-globe',openMs+'ms','renderer',globeState.readyMs+'ms');
   }
   console.log('[basecamp]',engineName,name,'back',action);
   await page.locator('#'+back).tap();
   try{
    await page.locator('#home-screen.active').waitFor({timeout:10000});
    console.log('[basecamp]',engineName,name,'returned',action);
   }catch(err){
    const active=await page.evaluate(()=>document.querySelector('.screen.active')?.id||null);
    throw new Error(`Basecamp return failed: engine=${engineName} viewport=${name} action=${action} active=${active}; ${err.message}`);
   }
  }

  await page.locator('.bc13-card[data-bc13-action="words"]').tap();
  const hunt=page.locator('#word-hunt-overlay');await hunt.waitFor({state:'visible'});
  await hunt.locator('.word-hunt-cell:visible').first().waitFor();
  const themes=hunt.locator('.word-hunt-theme-picker:visible');
  assert.equal(await themes.count(),0,name+' must start Ordjakt directly');
  const board=await hunt.locator('.word-hunt-cell').allTextContents();
  await hunt.locator('.word-hunt-theme-mobile:visible,.word-hunt-theme-open:visible').tap();
  await themes.waitFor();
  assert.equal(await themes.locator('.wh-theme-card').count(),5,name+' five Ordjakt topics must be available in the game');
  const close=await themes.locator('.wh-theme-close').evaluate(el=>{
    const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2,v=visualViewport;
    return {x,y,w:r.width,h:r.height,
      inFrame:r.top>=-1&&r.left>=-1&&r.bottom<=v.height+1&&r.right<=v.width+1,
      hit:el.contains(document.elementFromPoint(x,y))};
  });
  assert.ok(close.w>=44&&close.h>=44&&close.inFrame&&close.hit,
    name+' close control not hittable in the visible frame: '+JSON.stringify(close));
  // Use a real touchscreen tap at the verified on-screen button. WebKit's
  // locator tap stability probe can stall for a fixed modal during animation.
  await page.touchscreen.tap(close.x,close.y);
  await themes.waitFor({state:'hidden'});
  assert.deepEqual(await hunt.locator('.word-hunt-cell').allTextContents(),board,name+' closing themes must keep the current round');
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' Ordjakt overflow');
  const pick=await page.evaluate(()=>{
    const cells=[...document.querySelectorAll('.word-hunt-cell')];
    const size=Math.round(Math.sqrt(cells.length));
    const letters=cells.map(x=>x.textContent.trim());
    const word=document.querySelector('.word-hunt-word')?.textContent.replace(/^✓\s*/,'').trim();
    const dirs=[[0,1],[1,0],[0,-1],[-1,0],[1,1],[1,-1],[-1,1],[-1,-1]];
    if(!word)return null;
    for(let r=0;r<size;r++)for(let c=0;c<size;c++)for(const [dr,dc] of dirs){
      let s='',rr=r,cc=c;for(let i=0;i<word.length;i++,rr+=dr,cc+=dc){
        if(rr<0||cc<0||rr>=size||cc>=size){s='';break}s+=letters[rr*size+cc];
      }
      if(s===word)return {word,start:[r,c],end:[r+dr*(word.length-1),c+dc*(word.length-1)]};
    }
    return null;
  });
  assert(pick,name+' could not locate first Ordjakt word in grid');
  await page.locator(`.word-hunt-cell[data-r="${pick.start[0]}"][data-c="${pick.start[1]}"]`).tap();
  await page.locator(`.word-hunt-cell[data-r="${pick.end[0]}"][data-c="${pick.end[1]}"]`).tap();
  assert(await page.locator('.word-hunt-word.found').count()>=1,name+' Ordjakt selection did not register');
  await page.locator('.word-hunt-back').tap();await hunt.waitFor({state:'hidden'});

  // Instrument a real post-Ordjakt Home -> Norsk tap. A click on an
  // illustrated iPad hotspot can succeed syntactically while the resulting
  // screen is wrong. Record event targets and page state if the route fails.
  await page.evaluate(()=>{
    window.__norskRouteTrace=[];
    for(const type of ['pointerdown','pointerup','click']){
      document.addEventListener(type,event=>{
        const node=event.target?.closest?.('[data-camp],[data-bc13-action],[data-eg]');
        if(!node)return;
        window.__norskRouteTrace.push({
          type,target:node.getAttribute('data-camp')||node.getAttribute('data-bc13-action')||node.getAttribute('data-eg'),
          active:document.querySelector('.screen.active')?.id||null,
          panel:document.querySelector('#home-screen .bc12')?.dataset.bc13View||null
        });
      },true);
    }
  });
  await page.locator('.bc12-nav [data-camp="home"]').tap();
  // "Fortsett reisen" tracks the most recent subject, which may be Maths.
  // Enter Norsk through the child's visible Home navigation. On iPad this
  // is the unified left wood rail, NOT a deleted or hidden bottom card.
  await openHomeSubject(page,'norwegian');
  try{
    await page.locator('#eggenipa-world:visible').waitFor({timeout:12000});
  }catch(error){
    const details=await page.evaluate(()=>{
      const home=document.querySelector('#home-screen .bc12');
      const screen=document.getElementById('subject-screen');
      const eg=document.getElementById('eggenipa-world');
      const norwegian=document.querySelector('.bc14-subject[data-camp="subject-norwegian"]');
      const rect=norwegian?.getBoundingClientRect();
      const target=rect?document.elementFromPoint(rect.left+rect.width/2,rect.top+rect.height/2):null;
      return {
        active:document.querySelector('.screen.active')?.id||null,
        subject:screen?.dataset.subject||null,
        subjectClass:screen?.className||null,
        eggenipaPresent:!!eg,eggenipaHidden:eg?.hidden??null,eggenipaVisible:eg?getComputedStyle(eg).display:null,
        homeMode:home?.dataset.mode||null,homePanel:home?.dataset.bc13View||null,
        lockedHome:home?.classList.contains('bc15-locked-home'),homeAsset:home?.dataset.bc15Asset||null,
        basecampOrigin:window.LARIA_BASECAMP_RETURN_VIEW?.()??null,
        clickedCardRect:rect?{x:rect.x,y:rect.y,w:rect.width,h:rect.height}:null,
        coveringNode:target?.outerHTML?.slice(0,260)||null,
        events:window.__norskRouteTrace||[],
        pageErrors:window.__norskRouteErrors||[]
      };
    });
    await page.screenshot({path:`${screenshots}/${engineName}-${name}-norsk-route-failure.png`,fullPage:true});
    throw new Error('Home -> Norsk after Ordjakt failed: '+JSON.stringify(details)+'; '+error.message);
  }
  // The child now chooses a direct reading activity, not the retired
  // Bokskogen journey map. Verify real touch and the return contract.
  const eggenipaPortals=await page.locator('#eggenipa-world .eg-portal')
    .evaluateAll(nodes=>nodes.map(node=>node.dataset.eg));
  assert.deepEqual(eggenipaPortals,['words','find','reading'],name+' direct Norsk activities missing');
  assert.equal(await page.locator('#subject-screen.active .locked-journey-map:visible').count(),0,
    name+' old Norsk map leaked into the child journey');
  // On an illustrated landscape the painted portal is the real child-facing
  // target. Portrait retains the accessible card while the stage is letterboxed.
  const paintedReading=page.locator('#eggenipa-world .eg-scene-reading:visible');
  const readingEntry=(await paintedReading.count())?paintedReading:
    page.locator('#eggenipa-world .eg-portal[data-eg="reading"]:visible');
  await readingEntry.tap();
  await page.locator('#session-screen.active .laria-task-card').waitFor({timeout:16000});
  const reading=await page.evaluate(()=>({subject:sessionScope?.subject,module:sessionScope?.module,
    prompt:sessionQuestions[qIndex]?.prompt,grade:sessionScope?.grade}));
  assert.equal(reading.subject,'norwegian',name+' entered wrong learning subject');
  assert.equal(reading.module,'reading',name+' Lesekroken did not start the reading module');
  assert.equal(reading.grade,2,name+' profile grade changed in Norsk');
  assert.ok(reading.prompt,name+' reading question missing');
  await page.locator('#close-session').tap();
  await page.locator('#eggenipa-world:visible').waitFor({timeout:12000});
  await page.locator('#eggenipa-world [data-eg="home"]').tap();
  await page.locator('.bc12.bc15-locked-home').waitFor({state:'visible',timeout:12000});
  await page.locator('.bc12-nav [data-camp="collection"]').tap();
  await page.getByRole('heading',{name:'Lærias magiske samlebok'}).waitFor();
  assert.equal(await page.locator('#bc12-dialog [data-collection-tab],#bc12-dialog .bc12-equipment-card').count(),0,name+' must hide unpublished equipment');
  await page.locator('#bc12-dialog [data-wardrobe-open]').tap();
  const trollDialog=page.locator('#laria-premium-troll-dialog[open]');
  await trollDialog.waitFor({state:'visible',timeout:6000});
  assert.equal(await trollDialog.locator('.laria-troll-choice').count(),3,name+' must offer three premium trolls');
  assert.equal(await trollDialog.locator('[data-troll-choice="storesoster"]').getAttribute('aria-pressed'),'true',name+' must retain selected troll');
  assert.equal(await page.locator('#bc12-dialog.is-wardrobe [data-wear],#bc12-dialog.is-wardrobe [data-gear]').count(),0,name+' must hide retired fox wardrobe visuals');
  await trollDialog.locator('.laria-troll-dialog-close').tap();
  await page.locator('#bc12-dialog .bc12-close').tap();
  await page.locator('.bc12-nav [data-camp="explore"]').tap();
  await page.locator('.bc13-panel:not([hidden])').waitFor({state:'visible',timeout:10000});
  assert.equal(await page.locator('.bc12.bc15-locked-home').count(),0,name+' Explore must use the existing Basecamp surface until its redesign pass');
  await page.locator('.bc12-nav [data-camp="wardrobe"]').tap();
  const exploreTrollDialog=page.locator('#laria-premium-troll-dialog[open]');
  await exploreTrollDialog.waitFor({state:'visible',timeout:6000});
  assert.equal(await exploreTrollDialog.locator('.laria-troll-choice').count(),3,name+' legacy Explore must route to Mine troll');
  assert.equal(await exploreTrollDialog.locator('[data-troll-choice="storesoster"]').getAttribute('aria-pressed'),'true',name+' legacy Explore lost selected troll');
  assert.equal(await page.locator('#bc12-dialog.is-wardrobe [data-wear],#bc12-dialog.is-wardrobe [data-gear]').count(),0,name+' legacy Explore must not expose retired outfits');
  await exploreTrollDialog.locator('.laria-troll-dialog-close').tap();
  await page.locator('.bc12-nav [data-camp="home"]').tap();
  await page.locator('.bc12.bc15-locked-home').waitFor({state:'visible',timeout:12000});
  const rcTouch=await page.locator('.bc12-nav button').evaluateAll(els=>els
    .filter(el=>{const s=getComputedStyle(el),r=el.getBoundingClientRect();return s.display!=='none'&&s.visibility!=='hidden'&&r.width>0&&r.height>0})
    .map(el=>({w:el.getBoundingClientRect().width,h:el.getBoundingClientRect().height,camp:el.dataset.camp})));
  assert.ok(rcTouch.length>=4&&rcTouch.every(x=>x.w>=44&&x.h>=44),name+' visible RC navigation has undersized touch targets: '+JSON.stringify(rcTouch));
  assert.equal(await page.evaluate(()=>state.profile.grade),2);
  console.log(engineName+' '+name+': Home v15, real Ordjakt, routes, returns, collection and legacy Explore passed');
  await context.close();
 }
 await browser.close();
 }
 assert.deepEqual(errors,[],'No JS errors');
})().catch(e=>{console.error(e);process.exit(1)});
