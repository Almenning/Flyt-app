'use strict';
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const openSubject=require('./helpers/laria-home-open-subject.cjs');
const url=process.env.QA_URL||'http://127.0.0.1:8765/laer-litt-mer/?app=laria';
const key='laerlittmer-v2';
const savedProfile={version:7,progressSchemaVersion:3,profile:{grade:2,onboarded:true,name:'Leser',avatar:'girl',tallvikaTroll:'lillesoster',setupVersion:2},preferences:{sound:false,autoRead:false},journey:{nodes:{},gradeWins:{},viewGrades:{}},answerLog:[],sessionLog:[]};
const saved=page=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
const blockWrite=(page,blocked)=>page.evaluate(blocked=>window.storageTestWriteBlocked=blocked,blocked);
async function withPage(browser,viewport,initial,run){
  const context=await browser.newContext({viewport,isMobile:viewport.width<600,hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
  const page=await context.newPage(), errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await context.route(u=>u.origin!==new URL(url).origin,r=>r.abort());
  await page.addInitScript(({initial,key})=>{
    const read=Storage.prototype.getItem,write=Storage.prototype.setItem;
    if(initial.seed&&!read.call(localStorage,key))write.call(localStorage,key,JSON.stringify(initial.seed));
    window.storageTestReadBlocked=initial.failRead&&read.call(sessionStorage,'restored')!=='yes';
    window.storageTestWriteBlocked=initial.failWrite;
    Storage.prototype.getItem=function(k){
      if(k===key&&this===localStorage&&window.storageTestReadBlocked)throw new DOMException('Simulated read failure','SecurityError');
      return read.call(this,k);
    };
    Storage.prototype.setItem=function(k,v){
      if(k===key&&this===localStorage&&window.storageTestWriteBlocked)throw new DOMException('Simulated full disk','QuotaExceededError');
      return write.call(this,k,v);
    };
  },{initial,key});
  try{
    await page.goto(url,{waitUntil:'domcontentloaded'});
    await run(page);
    assert.deepEqual(errors,[],'No runtime errors during or after failed writes');
  }finally{await context.close();}
}
async function fillProfile(page,name){
  const setup=page.locator('#onboarding.show');
  await setup.locator('#profile-name').fill(name);
  await setup.locator('[data-troll="lillesoster"]').click();
  await setup.locator('[data-grade="2"]').click();
  return setup;
}
async function normalOnboarding(browser,view){
  await withPage(browser,view,{},async page=>{
    const setup=await fillProfile(page,'Vanlig oppstart');
    await setup.locator('#profile-next').click();
    await page.locator('#home-screen.active .bc12').waitFor();
    assert.equal(await setup.isVisible(),false);
    assert.equal((await saved(page)).profile.name,'Vanlig oppstart');
    assert.equal((await saved(page)).profile.grade,2);
    assert.equal(await page.locator('[data-laria-storage-status]:visible').count(),0,'No extra UI or layout space in the success path');
    await page.reload({waitUntil:'domcontentloaded'});
    assert.equal(await page.locator('#onboarding.show').count(),0);
    assert.equal((await saved(page)).profile.name,'Vanlig oppstart');
  });
}
async function firstRunFailure(browser,view,label){
  await withPage(browser,view,{failWrite:true},async page=>{
    const setup=await fillProfile(page,'Prøveprofil');
    await setup.locator('#profile-next').click();
    assert.equal(await setup.isVisible(),true,'A new profile must not look saved when the write was rejected');
    assert.equal(await saved(page),null);
    const notice=setup.locator('[data-laria-storage-onboarding]');
    await notice.waitFor();
    assert.match(await notice.innerText(),/Profilen ble ikke lagret/);
    assert.match(await setup.locator('#profile-next').innerText(),/Prøv å lagre igjen/);
    if(process.env.STORAGE_SHOTS)await page.screenshot({path:process.env.STORAGE_SHOTS+'-'+label+'-onboarding.png'});
    await setup.locator('#profile-continue-unsaved').click();
    await page.locator('#home-screen.active .bc12').waitFor();
    const homeNotice=page.locator('.laria-storage-global');
    await homeNotice.waitFor();
    assert.match(await homeNotice.innerText(),/Fremgangen er ikke lagret/);
    assert.equal(await saved(page),null,'Continuing does not pretend to write');
    if(process.env.STORAGE_SHOTS)await page.screenshot({path:process.env.STORAGE_SHOTS+'-'+label+'-home.png'});
    await openSubject(page,'norwegian');
    assert.equal(await page.locator('#eggenipa-world').isVisible(),true,'Temporary play can still navigate');
    await blockWrite(page,false);
    await homeNotice.locator('[data-laria-storage-retry]').click();
    assert.equal(await homeNotice.isVisible(),false,'Only a successful write clears the warning');
    assert.equal((await saved(page)).profile.name,'Prøveprofil');
    await page.reload({waitUntil:'domcontentloaded'});
    assert.equal(await page.locator('#onboarding.show').count(),0,'Recovered profile remains after reopening');
    assert.equal((await saved(page)).profile.name,'Prøveprofil');
  });
}
async function practiceAndCompletionFailure(browser,view,label){
  await withPage(browser,view,{seed:savedProfile},async page=>{
    await openSubject(page,'norwegian',{keyboard:true});
    await page.locator('#eggenipa-world :is(.eg-scene-reading,.eg-portal[data-eg="reading"]):visible').first().press('Enter');
    const session=page.locator('#session-screen.active');
    await session.locator('.answer').first().waitFor({timeout:15000});
    const notice=session.locator('[data-laria-storage-status]');
    assert.equal(await notice.isVisible(),false,'No warning during normal storage');
    const before=await saved(page);
    await blockWrite(page,true);
    let answered=0;
    while(await session.isVisible()){
      assert.ok(answered<12,'Expected the active practice session to finish');
      const correct=await page.evaluate(()=>String(sessionQuestions[qIndex].answer));
      const targets=session.locator('.answer');
      await targets.evaluateAll((buttons,value)=>buttons.find(b=>b.dataset.answer===value).click(),correct);
      answered++;
      await notice.waitFor();
      assert.match(await notice.innerText(),/Fremgangen er ikke lagret/);
      assert.equal(await page.evaluate(()=>state.answerLog.length),before.answerLog.length+answered,'Answers remain available in this visit');
      assert.deepEqual(await saved(page),before,'Refusal preserves the last durable snapshot');
      if(answered===1&&process.env.STORAGE_SHOTS)await page.screenshot({path:process.env.STORAGE_SHOTS+'-'+label+'-oppgave.png'});
      await session.locator('#next-question').click();
    }
    const complete=page.locator('#complete-screen.active [data-laria-storage-status]');
    await complete.waitFor();
    assert.match(await complete.innerText(),/Fremgangen er ikke lagret/);
    if(process.env.STORAGE_SHOTS)await page.screenshot({path:process.env.STORAGE_SHOTS+'-'+label+'-fullfort.png'});
    await blockWrite(page,false);
    await complete.locator('[data-laria-storage-retry]').click();
    assert.equal(await complete.isVisible(),false);
    assert.equal((await saved(page)).answerLog.length,before.answerLog.length+answered,'Recovered write includes all temporary answers');
    assert.equal((await saved(page)).sessionLog.length,before.sessionLog.length+1,'Recovered write includes the completed session');
    await page.reload({waitUntil:'domcontentloaded'});
    assert.equal((await saved(page)).answerLog.length,before.answerLog.length+answered);
    assert.equal((await saved(page)).profile.name,'Leser');
  });
}
async function unreadableProfile(browser,view){
  await withPage(browser,view,{seed:savedProfile,failRead:true},async page=>{
    const setup=await fillProfile(page,'Midlertidig');
    assert.match(await setup.locator('[data-laria-storage-onboarding]').innerText(),/ikke lest/);
    await setup.locator('#profile-next').click();
    assert.equal(await setup.isVisible(),true);
    await page.evaluate(()=>{window.storageTestReadBlocked=false;sessionStorage.setItem('restored','yes')});
    await setup.locator('#profile-next').click();
    assert.match(await setup.locator('[data-laria-storage-onboarding]').innerText(),/overskrive/);
    assert.deepEqual(await saved(page),savedProfile,'A profile that becomes readable is not replaced by temporary state');
    await page.reload({waitUntil:'domcontentloaded'});
    assert.equal(await page.locator('#onboarding.show').count(),0);
    assert.equal((await saved(page)).profile.name,'Leser');
  });
}
(async()=>{
  for(const [engine,view] of [[chromium,{width:390,height:844}],[webkit,{width:820,height:1180}],[webkit,{width:844,height:390}]]){
    const label=engine.name()+'-'+view.width+'x'+view.height;
    if(process.env.STORAGE_ENGINE&&process.env.STORAGE_ENGINE!==engine.name())continue;
    if(process.env.STORAGE_VIEWPORT&&process.env.STORAGE_VIEWPORT!==view.width+'x'+view.height)continue;
    const browser=await engine.launch(engine===chromium?{executablePath:process.env.LARIA_CHROMIUM_PATH,args:['--no-sandbox']}:{});
    try{
      await normalOnboarding(browser,view);
      await firstRunFailure(browser,view,label);
      await practiceAndCompletionFailure(browser,view,label);
      await unreadableProfile(browser,view);
      console.log('PASS recoverable storage failure, completion, protected earlier profile',label);
    }finally{await browser.close();}
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
