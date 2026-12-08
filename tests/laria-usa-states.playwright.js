'use strict';
const assert=require('node:assert/strict');
const {mkdir}=require('node:fs/promises');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const openSubject=require('./helpers/laria-home-open-subject.cjs');
const bounds=require('../laer-litt-mer/assets/geography/usa-state-boundaries-2025.json');
const base=process.env.LARIA_TEST_URL||'http://127.0.0.1:18802/laer-litt-mer/?app=laria';
async function chooseCountry(world,name){
 const disclosure=world.locator('.laria-atlas-find');
 if(await disclosure.getAttribute('open')===null)await disclosure.locator('summary').tap();
 await world.getByRole('textbox',{name:'Søk etter land'}).fill(name);
 await world.locator('#world-search-results button').filter({hasText:name}).first().tap();
}
async function tapTexas(page,dialog){
 const point=await dialog.locator('[data-map-state="TX"]').evaluate(p=>{
  const r=p.getBBox(),screen=p.getScreenCTM();
  for(let row=1;row<5;row++)for(let col=1;col<5;col++){
   const local=new DOMPoint(r.x+r.width*col/5,r.y+r.height*row/5);
   if(p.isPointInFill(local))return local.matrixTransform(screen).toJSON();
  }
  return null;
 });
 assert.ok(point,'Texas must have a real, visible touch target');
 await page.touchscreen.tap(point.x,point.y);
 assert.match(await dialog.locator('.usa-states-selection').innerText(),/Texas/);
}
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
  const world=page.locator('#world-screen');
  await chooseCountry(world,'USA');
  const launch=page.locator('#world-screen [data-usa-states-open]');
  await launch.tap();
  const dialog=page.locator('#usa-states-dialog[open]');
  const search=dialog.getByRole('searchbox');
  await search.waitFor();
  assert.equal(await dialog.locator('button[data-usa-state]').count(),51);
  assert.equal(new Set(bounds.states.map(x=>x.id)).size,51);
  assert.ok(!bounds.states.some(x=>x.id==='PR'));
  await tapTexas(page,dialog);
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
  await chooseCountry(world,'Norge');
  await launch.waitFor({state:'hidden'});
  // The flat Atlas has its own country card. It must expose the same state map.
  await world.locator('[data-globe-mode="explore"]').tap();
  await world.locator('#atlas-canvas[data-map-ready="true"]').waitFor();
  await chooseCountry(world,'USA');
  await launch.tap();
  await dialog.getByRole('searchbox').waitFor();
  assert.equal(await dialog.locator('button[data-usa-state]').count(),51);
  await tapTexas(page,dialog);
  const evidence=process.env.LARIA_USA_SCREENSHOTS;
  if(evidence){
   await mkdir(evidence,{recursive:true});
   await page.screenshot({path:path.join(evidence,`${name}-${width}x${height}-usa.png`)});
  }
  await dialog.getByRole('button',{name:'Lukk delstatskartet'}).tap();
  await dialog.waitFor({state:'hidden'});
  assert.equal(await world.locator('#atlas-canvas').isVisible(),true);
  assert.deepEqual(errors,[]);
  console.log('PASS USA states',name,width,height);
 }finally{await ctx.close()}
}
(async()=>{
 for(const [name,engine] of [['webkit',webkit],['chromium',chromium]]){
  if(process.env.LARIA_ENGINE&&process.env.LARIA_ENGINE!==name)continue;
  const browser=await engine.launch({executablePath:name==='chromium'?process.env.LARIA_CHROMIUM_PATH:undefined,args:name==='chromium'?['--no-sandbox']:[]});
  try{
   for(const [w,h] of [[820,1180],[1180,820],[390,660],[844,390]]){
    if(!process.env.LARIA_USA_SIZE||process.env.LARIA_USA_SIZE===`${w}x${h}`)await verify(browser,name,w,h);
   }
  }finally{await browser.close()}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
