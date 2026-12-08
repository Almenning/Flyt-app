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
 const count=await dialog.locator('.usa-state-population-value').innerText();
 assert.equal(count.replace(/\s/g,''),'31709821innbyggere');
 assert.match(await dialog.locator('.usa-state-population-source').innerText(),/1\. juli 2025.*U\.S\. Census Bureau/);
 assert.ok(await dialog.locator('.usa-state-population-source').evaluate(node=>{
  const r=node.getBoundingClientRect(),dialog=node.closest('dialog').getBoundingClientRect();
  return r.top>=dialog.top&&r.bottom<=dialog.bottom&&r.bottom<=innerHeight;
 }),'population date and source must be visible without scrolling');
}
async function tapMapPoint(page,dialog,x,y,expected){
 const point=await dialog.locator('.usa-states-map').evaluate((map,[x,y])=>
  new DOMPoint(x,y).matrixTransform(map.getScreenCTM()).toJSON(),[x,y]);
 await page.touchscreen.tap(point.x,point.y);
 assert.equal(await dialog.locator('.usa-states-selection strong').innerText(),expected);
}
async function tapNeighborNearDistrict(page,dialog,id,expected){
 // Pick an integer screen point on the actual filled polygon, outside the
 // visible dot but inside the radius of the original invisible overlay.
 const point=await dialog.locator(`path[data-map-state="${id}"]`).evaluate(p=>{
  const dot=p.ownerSVGElement.querySelector('.usa-states-dc-dot');
  const x=dot.cx.baseVal.value,y=dot.cy.baseVal.value;
  const matrix=p.getScreenCTM(),inverse=matrix.inverse();
  for(let ten=120;ten>=65;ten--)for(let deg=0;deg<360;deg+=2){
   const rad=deg*Math.PI/180;
   const q=new DOMPoint(x+ten/10*Math.cos(rad),y+ten/10*Math.sin(rad)).matrixTransform(matrix);
   const sx=Math.round(q.x),sy=Math.round(q.y);
   const loc=new DOMPoint(sx,sy).matrixTransform(inverse);
   if(Math.hypot(loc.x-x,loc.y-y)>12.5||Math.hypot(loc.x-x,loc.y-y)<6)continue;
   if([[0,0],[-.5,0],[.5,0],[0,-.5],[0,.5]].every(([dx,dy])=>
    p.isPointInFill(new DOMPoint(sx+dx,sy+dy).matrixTransform(inverse))))return {x:sx,y:sy};
  }
  return null;
 });
 assert.ok(point,`Expected a real ${expected} touch target next to Washington, D.C.`);
 await page.touchscreen.tap(point.x,point.y);
 assert.equal(await dialog.locator('.usa-states-selection strong').innerText(),expected);
}
async function verifyDistrictTouches(page,dialog){
 const region=id=>dialog.locator('[data-usa-region="'+id+'"]');
 await region('main').tap();
 await tapNeighborNearDistrict(page,dialog,'MD','Maryland');
 await region('northeast').tap();
 await tapNeighborNearDistrict(page,dialog,'VA','Virginia');
 await region('northeast').tap();
 const dot=await dialog.locator('.usa-states-dc-dot').evaluate(node=>[node.cx.baseVal.value,node.cy.baseVal.value]);
 await tapMapPoint(page,dialog,...dot,'Washington, D.C.');
 await region('main').tap();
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
  await verifyDistrictTouches(page,dialog);
  await tapTexas(page,dialog);
  await search.fill('sor dakota');
  assert.equal(await dialog.locator('button[data-usa-state]').count(),1);
  await dialog.locator('button[data-usa-state=SD]').tap();
  assert.match(await dialog.locator('.usa-states-selection').innerText(),/Sør-Dakota/);
  await search.fill('WA');
  assert.equal(await dialog.locator('button[data-usa-state]').count(),1);
  assert.equal(await dialog.locator('button[data-usa-state=WA]').count(),1);
  await search.fill('Washington DC');
  assert.equal(await dialog.locator('button[data-usa-state]').count(),1);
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
  await verifyDistrictTouches(page,dialog);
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
