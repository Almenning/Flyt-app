'use strict';
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const openSubject=require('./helpers/laria-home-open-subject.cjs');
const clock=require('../laer-litt-mer/trollklokka-engine-v1.js');
const base=process.env.LARIA_TEST_URL||'http://127.0.0.1:8798/laer-litt-mer/?app=laria';
async function check(browser,label,width,height){
 const c=await browser.newContext({viewport:{width,height},hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'});
 const p=await c.newPage(), errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.route('https://**/*',r=>r.abort());
 await p.addInitScript(()=>{if(!localStorage.getItem('laerlittmer-v2'))localStorage.setItem('laerlittmer-v2',JSON.stringify({version:7,progressSchemaVersion:3,profile:{name:'Test',grade:2,onboarded:true,avatar:'girl',setupVersion:2},preferences:{sound:false,autoRead:false}}))});
 const open=async()=>{await openSubject(p,'math');await p.locator('[data-tv=clock]:visible').tap()};
 try{
  await p.goto(base,{waitUntil:'domcontentloaded'});
  await open();
  const game=p.locator('#trollklokka-screen.active'), stage=game.locator('.tk-stage'), submit=game.locator('.tk-submit');
  for(const [index,m] of clock.lesson.entries()){
   assert.equal(await game.locator('.tk-progress').innerText(),(index+1)+' / 9');
   assert.equal(await stage.getAttribute('data-mode'),m.mode);
   if(index===0){
    await submit.tap();
    assert.equal(await stage.getAttribute('data-done'),'false');
    await game.locator('[data-action=hint]').tap();
    assert.ok((await game.locator('.tk-status').innerText()).trim());
    const digital=game.locator('.tk-digital');
    await game.locator('[data-step="minute,-1"]').tap();
    assert.equal(await digital.innerText(),'07:55');
    const hand=game.locator('[data-part=minute]');
    const face=await game.locator('.tk-face').boundingBox();
    const grip=await hand.boundingBox();
    const up={x:face.x+face.width/2,y:face.y+face.height*.18};
    await p.mouse.move(grip.x+grip.width/2,grip.y+grip.height/2);
    await p.mouse.down();
    await p.mouse.move(up.x,up.y,{steps:6});
    await p.mouse.up();
    assert.equal(await digital.innerText(),'08:00');

   }
   const move=async(part,delta)=>{for(let i=0;i<Math.abs(delta);i++)await game.locator('[data-step="'+part+','+Math.sign(delta)+'"]').tap()};
   await move('hour',Math.floor(m.goal/60)-Math.floor(m.start/60));
   await move('minute',(m.goal%60-m.start%60)/5);
   assert.equal(await stage.getAttribute('data-done'),'false','must submit');
   await submit.tap();
   assert.equal(await stage.getAttribute('data-done'),'true');
   if(index===1){
    await p.reload({waitUntil:'domcontentloaded'});
    await open();
    assert.equal(await stage.getAttribute('data-done'),'true','saved completion lost');
   }
   if(index<8)await submit.tap();
  }
  assert.equal(await submit.innerText(),'Spill igjen');
  await game.locator('#trollklokka-back').tap();
  await p.locator('[data-tv=clock]:visible').waitFor();
  assert.deepEqual(errors,[]);
  console.log('PASS Trollklokka',label,width,height);
 }finally{await c.close()}
}
(async()=>{
 for(const [name,engine] of [['webkit',webkit],['chromium',chromium]]){
  if(process.env.LARIA_CLOCK_BROWSER&&process.env.LARIA_CLOCK_BROWSER!==name)continue;
  const b=await engine.launch({executablePath:name==='chromium'?process.env.LARIA_CHROMIUM_PATH:undefined,args:name==='chromium'?['--no-sandbox']:[]});
  try{for(const viewport of [[390,660],[820,1180],[1180,820]])await check(b,name,...viewport);}
  finally{await b.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
