'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {chromium,webkit}=require('playwright');
const openSubject=require('./helpers/laria-home-open-subject.cjs');
const url=process.env.QA_URL||'http://127.0.0.1:8765/laer-litt-mer/?app=laria';
const sizes=[[820,1180],[1180,820],[390,844],[568,320],[1440,900]];
const names={flag:'Flaggjakten',capital:'Hovedstadsjakten'};
const seed={version:7,progressSchemaVersion:3,profile:{name:'QA',grade:2,onboarded:true,avatar:'girl',tallvikaTroll:'lillesoster',setupVersion:2},preferences:{sound:false,autoRead:false},mastery:{'flag:no':2},journey:{nodes:{kept:{wins:1}},gradeWins:{},viewGrades:{},chapterProgress:{}}};
const key='laerlittmer-v2';
async function check(browser,browserName,width,height){
 const context=await browser.newContext({viewport:{width,height},hasTouch:width<1300,isMobile:width<=430||height<=500,reducedMotion:'reduce',serviceWorkers:'block'});
 const page=await context.newPage();page.setDefaultTimeout(12000);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await context.route(u=>u.origin!==new URL(url).origin,r=>r.abort());
 await context.addInitScript(({key,seed})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(seed))},{key,seed});
 const out=process.env.GEO_HUNT_SHOTS;
 const shot=async(tag)=>{if(out){await fs.mkdir(out,{recursive:true});await page.screenshot({path:out+'/'+browserName+'-'+width+'x'+height+'-'+tag+'.jpg',type:'jpeg',quality:86,animations:'disabled'});}};
 const d=page.locator('dialog.laria-geo-hunt[open]');
 const ctrl=action=>d.locator('button[data-geo-hunt-action="'+action+'"]').first();
 const tap=async node=>width<1300?node.tap():node.click();
 const phase=()=>d.getAttribute('data-phase');
 const read=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
 const question=kind=>page.evaluate(kind=>LARIA_GEO_HUNT_ENGINE.current(LARIA_GEO_HUNT_BRIDGE.state(kind),LARIA_GEO_HUNT_BRIDGE.countries()),kind);
 const openGeo=async()=>{await openSubject(page,'geography');await page.locator('#laria-geography-world:visible').waitFor();};
 const sign=kind=>page.locator('#laria-geography-world:visible').getByRole('button',{name:new RegExp(names[kind],'i')});
 const open=async kind=>{await tap(sign(kind));await d.waitFor();assert.equal(await d.getAttribute('data-mode'),kind);};
 const geometry=async label=>{
   const v=await d.evaluate(el=>({
    vh:innerHeight,vw:innerWidth,scroll:el.scrollHeight-el.clientHeight,steps:[...el.querySelectorAll('button:not(:disabled)')].filter(x=>x.getClientRects().length).map(x=>{const r=x.getBoundingClientRect();return [x.textContent.trim().slice(0,38),r.x,r.y,r.right,r.bottom,r.width,r.height]})
   }));
   assert.ok(v.scroll<=2,label+' dialog scrolling: '+JSON.stringify(v));
   for(const [name,x,y,right,bottom,w,h] of v.steps){
     assert.ok(w>=43.9&&h>=43.9,label+' small button '+name+': '+w+'×'+h);
     assert.ok(x>=-1&&y>=-1&&right<=v.vw+1&&bottom<=v.vh+1,label+' clipped button '+name+' '+JSON.stringify(v));
   }
 };
 try{
  await page.goto(url,{waitUntil:'domcontentloaded'});
  const before=await read();
  await openGeo();
  assert.equal(await sign('flag').count(),1);
  assert.equal(await sign('capital').count(),1);
  assert.equal(await page.locator('#laria-geography-world:visible [data-gv="globe"]').count(),1);
  const rail=page.locator('#laria-geography-world nav[data-laria-premium-sign-art="ready"]');
  await rail.waitFor({timeout:16000});
  for(const kind of ['flag','capital']){
    const layout=await sign(kind).evaluate(button=>{
      const label=button.querySelector('.laria-premium-sign-label');
      const range=document.createRange();range.selectNodeContents(label);
      const text=range.getBoundingClientRect(), board=button.getBoundingClientRect();
      return {x:text.x,right:text.right,left:board.left,end:board.right,label:label.textContent};
    });
    assert.ok(layout.x>=layout.left&&layout.right<=layout.end-4,'name must fit on real sign: '+JSON.stringify(layout));
  }
  await shot('nordlysleiren');
  for(const kind of ['flag','capital']){
    await open(kind);
    await geometry(kind+' start');
    await tap(d.getByRole('button',{name:/^Norden/}));
    if(kind==='capital'){
      assert.equal(await phase(),'discover','young profile learns before being tested');
      await geometry(kind+' discover');await shot('capital-learn');
      for(let n=0;await phase()==='discover'&&n<14;n++)await tap(ctrl('next'));
    }else assert.equal(await phase(),'question');
    const other=kind==='flag'?'capital':'flag';
    const siblingBefore=JSON.stringify((await read()).geoHunts?.[other]??null);
    let iterations=0,sawPair=false,foundMiss=false;
    while(await phase()==='question'&&iterations<12){
      const q=await question(kind);assert.ok(q?.id);
      if(iterations===0){
        await geometry(kind+' first');
        await tap(ctrl('hint'));await geometry(kind+' hint');
        assert.ok((await d.locator('.gh-feedback').textContent()).includes(q.hint));
        await shot(kind+'-hint');
        if(width===390){
          await page.reload({waitUntil:'domcontentloaded'});await openGeo();await open(kind);
          assert.equal((await question(kind)).id,q.id,'stored question must reopen');
          assert.equal(await phase(),'question');
        }
      }
      if(q.type==='capital-pairs'){
        await shot('capital-pairs');sawPair=true;
        assert.ok(q.pairs.length>=2);
        for(const p of q.pairs){
          await tap(d.locator('button[data-geo-hunt-action="pair-country"][data-id="'+p.countryId+'"]'));
          await geometry('pair selected');
          await tap(d.locator('button[data-geo-hunt-action="pair-capital"][data-id="'+p.capitalId+'"]'));
        }
      }else{
        const choose=id=>d.locator('button[data-geo-hunt-action="answer"][data-id="'+id+'"]').first();
        if(!foundMiss){
          await tap(choose(q.choices.find(x=>x.id!==q.answerId).id));
          assert.equal(await phase(),'question');foundMiss=true;
        }
        await tap(choose(q.answerId));
      }
      assert.equal(await phase(),'correct');
      if(iterations===0)await geometry(kind+' feedback');
      await tap(ctrl('next'));iterations++;
    }
    assert.equal(iterations,8);
    if(kind==='capital')assert.equal(sawPair,true);
    assert.equal(await phase(),'complete');await geometry(kind+' complete');await shot(kind+'-complete');
    const after=await read();
    assert.equal(after.geoHunts[kind].phase,'complete');
    assert.equal(JSON.stringify(after.geoHunts[other]??null),siblingBefore,'independent progression missing');
    assert.ok(after.geoHunts[kind].progress.unlocked.includes('europe'));
    assert.deepEqual(after.mastery,before.mastery,'legacy mastery changed');
    assert.deepEqual(after.journey,before.journey,'legacy journey changed');
    await tap(ctrl('close'));await d.waitFor({state:'hidden'});
    assert.equal(await sign(kind).evaluate(x=>document.activeElement===x),true,'return focus lost');
  }
  await tap(page.locator('#laria-geography-world [data-gv="globe"]'));
  await page.locator('#world-screen.active').waitFor();
  await shot('kloden');
  assert.deepEqual(errors,[],'runtime page errors');
  console.log('PASS',browserName,width+'×'+height,'both hunts through Nordlysleiren');
 }finally{await context.close();}
}
(async()=>{
 for(const [name,engine] of [['webkit',webkit],['chromium',chromium]]){
  if(process.env.GEO_HUNT_ENGINE&&process.env.GEO_HUNT_ENGINE!==name)continue;
  const executablePath=name==='chromium'?process.env.LARIA_CHROMIUM_PATH:undefined;
  const browser=await engine.launch(executablePath?{executablePath,args:['--no-sandbox','--disable-dev-shm-usage']}:{});
  try{for(const [w,h] of sizes){if(process.env.GEO_HUNT_SIZE&&process.env.GEO_HUNT_SIZE!==w+'x'+h)continue;await check(browser,name,w,h);}}
  finally{await browser.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
