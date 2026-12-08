'use strict';
const assert=require('node:assert/strict');
const {mkdir}=require('node:fs/promises');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const openSubject=require('./helpers/laria-home-open-subject.cjs');
const base=process.env.LARIA_TEST_URL||'http://127.0.0.1:18802/laer-litt-mer/?app=laria';
async function findCountry(world,name){
 const find=world.locator('.laria-atlas-find');
 await find.locator('summary').tap();
 await find.getByRole('textbox',{name:'Søk etter land'}).fill(name);
 await find.locator('#world-search-results button').filter({hasText:name}).first().tap();
}
async function tapOnGlobe(page,lon,lat){
 const point=await page.locator('#globe-canvas').evaluate((node,[lon,lat])=>{
  const projected=window.globeProject(lon,lat);
  if(!projected||!insideGlobeFace(node,{x:projected[0],y:projected[1]}))return null;
  const rect=node.getBoundingClientRect(),x=rect.left+projected[0]*rect.width/node._cssW,
   y=rect.top+projected[1]*rect.height/node._cssH;
  return {x,y,receives:document.elementFromPoint(x,y)===node};
 },[lon,lat]);
 assert.ok(point?.receives,'Expected exposed sphere at '+JSON.stringify({lon,lat,point}));
 await page.touchscreen.tap(point.x,point.y);
}
async function photo(page,name,w,h,stage){
 const output=process.env.LARIA_USA_SCREENSHOTS;
 if(output){await mkdir(output,{recursive:true});await page.screenshot({path:path.join(output,`${name}-${w}x${h}-direct-usa-${stage}.png`)});}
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
  const canvas=page.locator('#globe-canvas');
  const status=world.locator('#globe-status');
  const country=code=>status.locator('.kloden-ticket').filter({hasText:code});
  await findCountry(world,'USA');
  await country('USA').waitFor();
  // At world scale a touch in Texas still selects the country USA.
  assert.equal(await canvas.getAttribute('data-usa-states'),null);
  await tapOnGlobe(page,-99,33);
  await country('USA').waitFor();
  await photo(page,name,width,height,'country');
  const dialog=page.locator('#usa-states-dialog[open]');
  await status.getByRole('button',{name:'Delstater i USA',exact:true}).tap();
  await dialog.getByRole('searchbox').waitFor();
  assert.equal(await dialog.locator('[data-usa-state]').count(),51);
  await dialog.getByRole('button',{name:'Lukk delstatskartet'}).tap();
  await dialog.waitFor({state:'hidden'});
  const zoom=status.getByRole('button',{name:'Zoom til delstatene'});
  await zoom.tap();
  await page.waitForFunction(()=>Number(document.querySelector('#globe-canvas')?.dataset.usaStates)>15);
  // No separate panel opens on zoom. Pick consecutive states using real touch.
  assert.equal(await page.locator('#usa-states-dialog[open]').count(),0);
  await tapOnGlobe(page,-99,33);
  const tx=status.locator('[data-usa-state-detail=TX]');
  await tx.getByRole('heading',{name:'Texas'}).waitFor();
  assert.match(await tx.innerText(),/Delstat i USA/);
  assert.equal((await tx.locator('.usa-state-population-value').innerText()).replace(/\D/g,''),'31709821');
  assert.match(await tx.innerText(),/2025/);
  for(const button of await status.getByRole('button').all()){
   const r=await button.boundingBox();
   assert.ok(r?.width>=44&&r.height>=44&&r.y>=0&&r.y+r.height<=height);
  }
  await photo(page,name,width,height,'state');
  await tapOnGlobe(page,-105.5,39);
  await status.locator('[data-usa-state-detail=CO]').getByRole('heading',{name:'Colorado'}).waitFor();
  await tapOnGlobe(page,-77.037,38.907);
  const dc=status.locator('[data-usa-state-detail=DC]');
  await dc.getByRole('heading',{name:'Washington, D.C.'}).waitFor();
  assert.match(await dc.innerText(),/Føderalt distrikt i USA/);
  assert.equal((await dc.locator('.usa-state-population-value').innerText()).replace(/\D/g,''),'693645');
  await tapOnGlobe(page,-78.8,37.6);
  await status.locator('[data-usa-state-detail=VA]').getByRole('heading',{name:'Virginia'}).waitFor();
  await status.getByRole('button',{name:'Tilbake til USA'}).tap();
  await country('USA').waitFor();
  await tapOnGlobe(page,-102,49.8);
  await country('Canada').waitFor();
  // Nearby national selection still works, and Kart still retains the picker.
  assert.equal(await status.locator('[data-usa-state-detail]').count(),0);
  await world.locator('[data-globe-mode="explore"]').tap();
  await world.locator('#atlas-canvas[data-map-ready="true"]').waitFor();
  await findCountry(world,'USA');
  await country('USA').waitFor();
  assert.equal(await status.locator('[data-usa-zoom]').count(),0);
  await status.locator('[data-usa-states-open]').tap();
  await dialog.getByRole('searchbox').waitFor();
  await dialog.getByRole('searchbox').fill('Texas');
  await dialog.locator('[data-usa-state=TX]').tap();
  assert.equal((await dialog.locator('.usa-state-population-value').innerText()).replace(/\D/g,''),'31709821');
  await dialog.getByRole('button',{name:'Lukk delstatskartet'}).tap();
  await dialog.waitFor({state:'hidden'});
  assert.deepEqual(errors,[]);
  console.log('PASS direkte USA-delstater',name,width,height);
 }finally{await ctx.close();}
}
(async()=>{
 for(const [name,engine] of [['webkit',webkit],['chromium',chromium]]){
  if(process.env.LARIA_ENGINE&&process.env.LARIA_ENGINE!==name)continue;
  const browser=await engine.launch({executablePath:name==='chromium'?process.env.LARIA_CHROMIUM_PATH:undefined,args:name==='chromium'?['--no-sandbox']:[]});
  try{
   for(const [w,h] of [[820,1180],[1180,820],[390,660],[844,390]]){
    if(!process.env.LARIA_USA_SIZE||process.env.LARIA_USA_SIZE===w+'x'+h)await verify(browser,name,w,h);
   }
  }finally{await browser.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
