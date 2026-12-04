'use strict';
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const openSubject=require('./helpers/laria-home-open-subject.cjs');
const bounds=require('../laer-litt-mer/assets/geography/usa-state-boundaries-2025.json');
const base=process.env.LARIA_TEST_URL;
async function verify(browser,name,width,height){
 const ctx=await browser.newContext({viewport:{width,height},hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
 const page=await ctx.newPage();
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.route('https://**/*',r=>r.abort());
  await page.addInitScript(()=>localStorage.setItem('laerlittmer-v2',JSON.stringify({version:7,progressSchemaVersion:3,profile:{grade:2,onboarded:true,name:'Spilltest',avatar:'girl',setupVersion:2},preferences:{sound:false,autoRead:false}})));
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await openSubject(page,'geography');
  await page.locator('#laria-geography-world [data-gv="globe"]').tap();
  await page.waitForFunction(()=>window.__lariaGlobeV25Installed);
  await page.evaluate(()=>window.selectGlobeCountry('us'));
  const launch=page.locator('#world-screen [data-usa-states-open]');
  await launch.tap();
  const dialog=page.locator('#usa-states-dialog[open]');
  const search=dialog.getByRole('searchbox');
  await search.waitFor();
  assert.equal(await dialog.locator('button[data-usa-state]').count(),51);
  assert.equal(new Set(bounds.states.map(x=>x.id)).size,51);
  assert.ok(!bounds.states.some(x=>x.id==='PR'));
  await search.fill('sor dakota');
  assert.equal(await dialog.locator('button[data-usa-state]').count(),1);
  await dialog.locator('button[data-usa-state=SD]').tap();
  assert.match(await dialog.locator('.usa-states-selection').innerText(),/Sør-Dakota/);
  await search.fill('Washington, D.C.');
  await dialog.getByRole('button',{name:/Washington, D.C./}).tap();
  assert.match(await dialog.locator('.usa-states-selection').innerText(),/føderalt distrikt, ikke i en delstat/);
  for(const [region,id] of [['alaska','AK'],['hawaii','HI'],['northeast','DC']]){
   await dialog.locator('[data-usa-region="'+region+'"]').tap();
   assert.equal(await dialog.locator('[data-usa-region="'+region+'"]').getAttribute('aria-pressed'),'true');
   assert.ok(await dialog.locator('.usa-states-map [data-map-state="'+id+'"]').count()>=1);
  }
  await dialog.getByRole('button',{name:'Lukk delstatskartet'}).tap();
  await dialog.waitFor({state:'hidden'});
  await page.evaluate(()=>window.selectGlobeCountry('no'));
  await launch.waitFor({state:'hidden'});
  // The flat Atlas has its own country card. It must expose the same state map.
  const world=page.locator('#world-screen');
  await world.locator('[data-globe-mode="explore"]').tap();
  await world.locator('#atlas-canvas[data-map-ready="true"]').waitFor();
  await page.evaluate(()=>window.selectGlobeCountry('us'));
  await launch.tap();
  await dialog.getByRole('searchbox').waitFor();
  assert.equal(await dialog.locator('button[data-usa-state]').count(),51);
  await dialog.getByRole('button',{name:'Lukk delstatskartet'}).tap();
  assert.deepEqual(errors,[]);
  console.log('PASS USA states',name,width,height);
 }finally{await ctx.close()}
}
(async()=>{
 for(const [name,engine] of [['webkit',webkit],['chromium',chromium]]){
  if(process.env.LARIA_ENGINE&&process.env.LARIA_ENGINE!==name)continue;
  const browser=await engine.launch({executablePath:name==='chromium'?process.env.LARIA_CHROMIUM_PATH:undefined,args:name==='chromium'?['--no-sandbox']:[]});
  try{for(const [w,h] of [[390,660],[844,390],[820,1180]])await verify(browser,name,w,h);}finally{await browser.close()}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
