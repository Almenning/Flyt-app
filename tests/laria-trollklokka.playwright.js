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
   assert.equal(await game.locator('.tk-progress').innerText(),(index+1)+' / '+clock.lesson.length);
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
   if(index<clock.lesson.length-1)await submit.tap();
  }
  assert.equal(await submit.innerText(),'Spill igjen');
  await game.locator('#trollklokka-back').tap();
  await p.locator('[data-tv=clock]:visible').waitFor();
  assert.deepEqual(errors,[]);
  console.log('PASS Trollklokka',label,width,height);
 }finally{await c.close()}
}
async function checkUnlinked(browser,label,width,height){
 const c=await browser.newContext({viewport:{width,height},hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'});
 const p=await c.newPage();
 await p.route('https://**/*',r=>r.abort());
 await p.addInitScript(()=>{if(!localStorage.getItem('laerlittmer-v2'))localStorage.setItem('laerlittmer-v2',JSON.stringify({
   version:7,progressSchemaVersion:3,profile:{name:'Test',grade:2,onboarded:true,avatar:'girl',setupVersion:2,trollklokka:{id:'ticket-two',time:960,done:false}},
   preferences:{sound:false,autoRead:false}
 }))});
 const open=async()=>{await openSubject(p,'math');await p.locator('[data-tv=clock]:visible').tap()};
 try{
  await p.goto(base,{waitUntil:'domcontentloaded'});
  await open();
  const game=p.locator('#trollklokka-screen.active'), digital=game.locator('.tk-digital'), face=game.locator('.tk-hour');
  const linked=game.getByRole('button',{name:'Øv sammen'}), single=game.getByRole('button',{name:'Still én'});
  const mile=game.locator('[data-wheel=hour]');
  assert.equal(await linked.getAttribute('aria-pressed'),'true');
  assert.equal(await digital.innerText(),'16:00');
  const start=await face.getAttribute('transform');
  const wheelBox=await mile.boundingBox();
  await p.mouse.move(wheelBox.x+wheelBox.width/2,wheelBox.y+wheelBox.height/2);
  await p.mouse.down();
  await p.mouse.move(wheelBox.x+wheelBox.width/2,wheelBox.y+wheelBox.height/2+24,{steps:6});
  await p.mouse.up();
  assert.equal(await digital.innerText(),'15:00');
  assert.notEqual(await face.getAttribute('transform'),start);
  await single.tap();
  assert.equal(await mile.isVisible(),false);
  assert.equal(await digital.innerText(),'14:00');
  await game.locator('[data-step="hour,-1"]').tap();
  assert.equal(await digital.innerText(),'14:00','reference ticket must stay fixed');
  await game.locator('.tk-submit').tap();
  await game.locator('.tk-submit').tap();
  await game.locator('[data-step="minute,1"]').tap();
  for(let i=1;i<6;i++)await game.locator('[data-step="minute,1"]').tap();
  await game.locator('.tk-submit').tap();
  await game.locator('.tk-submit').tap();
  assert.equal(await game.locator('.tk-stage').getAttribute('data-mode'),'toDigital');
  const fixed=await face.getAttribute('transform');
  assert.equal(await game.locator('[data-part=hour]').isVisible(),false);
  await mile.focus();
  await p.keyboard.press('ArrowUp');
  assert.equal(await digital.innerText(),'08:00');
  assert.equal(await face.getAttribute('transform'),fixed,'question hands must stay fixed');
  await p.reload({waitUntil:'domcontentloaded'});
  await open();
  assert.equal(await single.getAttribute('aria-pressed'),'true');
  assert.equal(await digital.innerText(),'08:00');
  const boxes=await game.locator('.tk-mode button,.tk-controls button,.tk-footer button').evaluateAll(els=>els.filter(x=>x.getClientRects().length).map(x=>{
    const {left,top,right,bottom,width,height}=x.getBoundingClientRect();return {left,top,right,bottom,width,height,name:x.textContent.trim()};
  }));
  for(const box of boxes){
    assert.ok(box.width>=44&&box.height>=44,JSON.stringify(box));
    assert.ok(box.left>=0&&box.top>=0&&box.right<=width&&box.bottom<=height,JSON.stringify(box));
  }
  for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){
   const a=boxes[i],b=boxes[j];
   assert.ok(Math.max(a.left,b.left)>=Math.min(a.right,b.right)||Math.max(a.top,b.top)>=Math.min(a.bottom,b.bottom),JSON.stringify([a,b]));
  }
  await game.locator('.tk-cabinet').evaluate(img=>img.decode());
  if(process.env.LARIA_CLOCK_SCREENSHOTS)await p.screenshot({path:process.env.LARIA_CLOCK_SCREENSHOTS+'/single-'+label+'-'+width+'x'+height+'.png'});
  await linked.tap();
  if(process.env.LARIA_CLOCK_SCREENSHOTS)await p.screenshot({path:process.env.LARIA_CLOCK_SCREENSHOTS+'/linked-'+label+'-'+width+'x'+height+'.png'});
  console.log('PASS Trollklokka modes',label,width,height);
 }finally{await c.close();}
}
async function checkRollover(browser,label){
 const c=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'});
 try{
  const p=await c.newPage();
  await p.route('https://**/*',r=>r.abort());
  await p.addInitScript(()=>{if(!localStorage.getItem('laerlittmer-v2'))localStorage.setItem('laerlittmer-v2',JSON.stringify({
   version:7,progressSchemaVersion:3,profile:{name:'Test',grade:2,onboarded:true,avatar:'girl',setupVersion:2,trollklokka:{id:'read-eight',time:715,done:false}},
   preferences:{sound:false,autoRead:false}
  }));});
  await p.goto(base,{waitUntil:'domcontentloaded'});
  await openSubject(p,'math');
  await p.locator('[data-tv=clock]:visible').tap();
  const game=p.locator('#trollklokka-screen.active'), shown=game.locator('.tk-digital');
  const analog=game.locator('[data-part=minute]'), reel=game.locator('[data-wheel=minute]'), hour=game.locator('[data-wheel=hour]');
  for(const [before,after] of [['11:55','12:00'],['23:55','00:00']]){
   assert.equal(await shown.innerText(),before);
   await analog.press('ArrowUp');assert.equal(await shown.innerText(),after);
   await analog.press('ArrowDown');assert.equal(await shown.innerText(),before);
   await reel.press('ArrowUp');assert.equal(await shown.innerText(),after);
   await reel.press('ArrowDown');assert.equal(await shown.innerText(),before);
   if(before==='11:55')for(let i=0;i<12;i++)await hour.press('ArrowUp');
  }
  console.log('PASS Trollklokka 24-hour rollover',label);
 }finally{await c.close();}
}
(async()=>{
 for(const [name,engine] of [['webkit',webkit],['chromium',chromium]]){
  if(process.env.LARIA_CLOCK_BROWSER&&process.env.LARIA_CLOCK_BROWSER!==name)continue;
  const b=await engine.launch({executablePath:name==='chromium'?process.env.LARIA_CHROMIUM_PATH:undefined,args:name==='chromium'?['--no-sandbox']:[]});
  try{
   await checkRollover(b,name);
   if(process.env.LARIA_ROLLOVER_ONLY)continue;
   if(!process.env.LARIA_MODES_ONLY)for(const viewport of [[390,660],[820,1180],[1180,820]])await check(b,name,...viewport);
   for(const viewport of [[320,568],[568,320],[390,844],[820,1180],[1180,820]])await checkUnlinked(b,name,...viewport);
  }
  finally{await b.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
