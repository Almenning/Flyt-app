'use strict';
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const openSubject=require('./helpers/laria-home-open-subject.cjs');
const url=process.env.QA_URL||'http://127.0.0.1:8793/laer-litt-mer/?app=laria';
async function play(browser,engine,width,height){
 const context=await browser.newContext({viewport:{width,height},hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
 const page=await context.newPage(),errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await context.addInitScript(()=>{
  if(!localStorage.getItem('laerlittmer-v2'))localStorage.setItem('laerlittmer-v2',JSON.stringify({version:7,progressSchemaVersion:3,
   profile:{grade:2,onboarded:true,name:'Prøvebarn',avatar:'girl',tallvikaTroll:'lillesoster',setupVersion:2},preferences:{sound:false,autoRead:false}}));
  if(!localStorage.getItem('laria-trollbutikken-customer-v1'))localStorage.setItem('laria-trollbutikken-customer-v1',JSON.stringify({
   schema:1,index:2,phase:'done',basket:{carrot:2,berry:1},paid:[1000],completed:3
  }));
  if(!localStorage.getItem('laria-trollbutikken-warehouse-v1'))localStorage.setItem('laria-trollbutikken-warehouse-v1',JSON.stringify({
   schema:1,index:1,phase:'done',completed:2,added:[4]
  }));
 });
 const screen=page.locator('#trollbutikken-screen.active');
 const action=(a,attr='')=>screen.locator('[data-tb-action="'+a+'"]'+attr).tap();
 const enter=async()=>{
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await openSubject(page,'math');
  await page.locator('[data-tv="shop"]:visible').tap();
  await screen.waitFor();
 };
 try{
  await page.route('https://**/*',r=>r.abort());
  await enter();
  await action('trip');
  await screen.getByRole('heading',{name:'Handleturen er ferdig'}).waitFor();
  await action('trip-next');
  await screen.getByRole('heading',{name:'Fire smaker på markedsbordet'}).waitFor();
  assert.match(await screen.locator('.tb-tripCard').innerText(),/TUR 4 AV 6/);
  for(const id of ['apple','bread','carrot','milk'])await action('add','[data-tb-id="'+id+'"]');
  await action('trip-check');
  await screen.getByRole('heading',{name:'Betal for varene'}).waitFor();
  for(const coin of [2000,500])await action('coin','[data-tb-coin="'+coin+'"]');
  await action('trip-pay');
  await screen.getByRole('heading',{name:'Handleturen er ferdig'}).waitFor();
  assert.match(await screen.locator('.tb-receipt').innerText(),/40 kr − 25 kr = 15 kr igjen/);
  await action('resume');await action('warehouse');
  await screen.getByRole('heading',{name:'Leveransen er på plass'}).waitFor();
  await action('stock-next');
  await screen.getByRole('heading',{name:'Like mye melk i begge kurvene'}).waitFor();
  assert.match(await screen.locator('.tb-statusline').innerText(),/LAGER · 3 AV 5/);
  assert.deepEqual(await screen.locator('.tb-stockBin .tb-goodsRow').evaluateAll(nodes=>nodes.map(n=>n.querySelectorAll('span').length)),[1,3]);
  for(const [i,n] of [[0,4],[1,2]])for(let k=0;k<n;k++)await action('stock-add','[data-tb-index="'+i+'"]');
  await action('stock-check');
  await screen.getByRole('heading',{name:'Leveransen er på plass'}).waitFor();
  assert.match(await screen.locator('[data-tb-stock-summary]').innerText(),/Én flaske \+ fire blir fem/);
  assert.match(await screen.locator('[data-tb-stock-remaining]').innerText(),/^2 flasker melk igjen/);
  if(process.env.TROLLBUTIKKEN_SCREENSHOTS)await page.screenshot({path:process.env.TROLLBUTIKKEN_SCREENSHOTS+'/'+engine+'-'+width+'-'+height+'-lager.jpg',animations:'disabled'});
  await enter();await action('warehouse');
  await screen.getByRole('heading',{name:'Leveransen er på plass'}).waitFor();
  assert.deepEqual(await screen.locator('.tb-stockBin .tb-goodsRow').evaluateAll(nodes=>nodes.map(n=>n.querySelectorAll('span').length)),[5,5]);
  assert.match(await screen.locator('[data-tb-stock-remaining]').innerText(),/^2 flasker melk igjen/);
  assert.match(await screen.locator('[data-tb-stock-summary]').innerText(),/Én flaske \+ fire blir fem/);
  assert.deepEqual(errors,[]);
  console.log('PASS nye Trollbutikk-oppdrag',engine,width,height);
 }finally{await context.close()}
}
(async()=>{
 for(const [name,type] of [['webkit',webkit],['chromium',chromium]]){
  if(process.env.TB_ENGINE&&process.env.TB_ENGINE!==name)continue;
  const browser=await type.launch(name==='chromium'&&process.env.LARIA_CHROMIUM_PATH?{executablePath:process.env.LARIA_CHROMIUM_PATH,args:['--no-sandbox']}:{});
  try{for(const [w,h] of [[390,844],[844,390],[820,1180],[1180,820]])await play(browser,name,w,h);}
  finally{await browser.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
