'use strict';
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const openSubject=require('./helpers/laria-home-open-subject.cjs');
const {GRID_BOARDS,locate}=require('../laer-litt-mer/english-word-games-v1.js');
const url=process.env.QA_URL||'http://127.0.0.1:18875/laer-litt-mer/?app=laria';
async function exercise(browser,engine,width,height){
 const context=await browser.newContext({viewport:{width,height},hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
 try{
  await context.route('https://**/*',route=>route.abort());
  await context.addInitScript(()=>{
   if(!localStorage.getItem('laerlittmer-v2'))localStorage.setItem('laerlittmer-v2',JSON.stringify({
    version:7,progressSchemaVersion:3,profile:{grade:2,onboarded:true,name:'Elev',avatar:'girl',setupVersion:2},preferences:{sound:false,autoRead:false}
   }));
  });
  const page=await context.newPage(),errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  const entry=async(subject,button)=>{
   await page.goto(url,{waitUntil:'domcontentloaded'});
   await openSubject(page,subject);
   await page.locator(button).first().tap();
  };
  async function realTap(loc,min=0){
   const m=await loc.evaluate(el=>{const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2,v=visualViewport;
    return {x,y,w:r.width,h:r.height,inFrame:r.top>=-1&&r.left>=-1&&r.bottom<=v.height+1&&r.right<=v.width+1,hit:el.contains(document.elementFromPoint(x,y))};});
   assert.ok(m.hit&&m.inFrame&&m.w>=min&&m.h>=min,JSON.stringify({m,button:await loc.getAttribute('aria-label')}));
   await page.touchscreen.tap(m.x,m.y);
  }
  async function noScroll(root){
   const geometry=await root.evaluate(el=>({x:el.scrollWidth-el.clientWidth,y:el.scrollHeight-el.clientHeight,
    scroll:el.scrollTop,viewport:visualViewport.height}));
   assert.ok(geometry.x<=2&&geometry.y<=2&&geometry.scroll===0,JSON.stringify(geometry));
  }
  const noPicker=()=>page.locator('#word-hunt-overlay .word-hunt-theme-picker:visible').count();
  const norwegianButton='#eggenipa-world [data-eg="words"]:visible';
  await entry('norwegian',norwegianButton);
  let root=page.locator('#word-hunt-overlay:not([hidden])');
  await root.locator('.word-hunt-cell').first().waitFor();
  assert.equal(await noPicker(),0);
  assert.equal(await root.locator('.word-hunt-cell').count(),36);
  assert.equal(await root.locator('.word-hunt-back').getAttribute('aria-label'),'Tilbake til Norsk');
  const variants=[];
  for(const size of [5,6,9]){
   const btn=root.locator('[data-word-size="'+size+'"]');await realTap(btn,44);
   assert.equal(await btn.getAttribute('aria-pressed'),'true');
   assert.equal(await root.locator('.word-hunt-cell:visible').count(),size*size);
   const q=await page.evaluate(()=>JSON.parse(localStorage.getItem('laria-wordhunt-unfinished-round-v1')));
   const target=q.words[0],ds=q.level==='easy'?[[0,1],[1,0]]:[[0,1],[0,-1],[1,0],[-1,0],[1,1],[-1,-1],[1,-1],[-1,1]];
   let hit;
   for(let r=0;r<size&&!hit;r++)for(let c=0;c<size&&!hit;c++)for(const [dy,dx] of ds){
    if([...target].every((l,i)=>q.grid[r+i*dy]?.[c+i*dx]===l)){hit=[[r,c],[r+(target.length-1)*dy,c+(target.length-1)*dx]];break;}
   }
   assert.ok(hit,target);
   for(const [r,c] of hit)await realTap(root.locator('[data-r="'+r+'"][data-c="'+c+'"]'),23);
   assert.equal(await root.locator('.word-hunt-word.found').count(),1);
   await noScroll(root);
   variants.push([size,await root.locator('.word-hunt-cell').last().evaluate(el=>Math.round(el.getBoundingClientRect().width))]);
  }
  const before=await root.locator('.word-hunt-cell').allTextContents();
  await realTap(root.locator('.word-hunt-theme-mobile:visible,.word-hunt-theme-open:visible'),44);
  await root.locator('.word-hunt-theme-picker:visible').waitFor();
  await root.locator('.wh-theme-close').tap();
  assert.deepEqual(await root.locator('.word-hunt-cell').allTextContents(),before);
  await entry('norwegian',norwegianButton);
  assert.deepEqual(await root.locator('.word-hunt-cell').allTextContents(),before);
  assert.equal(await root.locator('.word-hunt-word.found').count(),1);
  assert.equal(await noPicker(),0);
  await realTap(root.locator('.word-hunt-back'),44);
  await page.locator(norwegianButton).first().waitFor();
  await entry('english','.ki-stage [data-ki="word-hunt"]:visible');
  root=page.locator('#english-word-hunt-overlay[open]');
  await root.locator('.word-hunt-cell').first().waitFor();
  assert.equal(await root.locator('.word-hunt-cell').count(),25);
  for(const size of [5,6,9]){
   const btn=root.locator('[data-ewg-size="'+size+'"]');await realTap(btn,44);
   assert.equal(await btn.getAttribute('aria-pressed'),'true');
   assert.equal(await root.locator('.ewg-letter:visible').count(),size*size);
   const grid=GRID_BOARDS[size][0],path=locate(grid,grid.words[0]);
   for(const [r,c] of [path[0],path.at(-1)])await realTap(root.locator('[data-r="'+r+'"][data-c="'+c+'"]'),23);
   assert.equal(await root.locator('.ewg-targets .is-found').count(),1);
   await noScroll(root);
   variants.push([size,await root.locator('.ewg-letter').last().evaluate(el=>Math.round(el.getBoundingClientRect().width))]);
  }
  await realTap(root.locator('[data-ewg-size="5"]'),44);
  assert.equal(await root.locator('.ewg-targets .is-found').count(),1);
  await entry('english','.ki-stage [data-ki="word-hunt"]:visible');
  assert.equal(await root.locator('.ewg-letter').count(),25);
  await realTap(root.locator('[data-ewg-size="9"]'),44);
  assert.equal(await root.locator('.ewg-targets .is-found').count(),1);
  for(const word of GRID_BOARDS[9][0].words.slice(1)){
   const path=locate(GRID_BOARDS[9][0],word);
   for(const [r,c] of [path[0],path.at(-1)])await realTap(root.locator('[data-r="'+r+'"][data-c="'+c+'"]'),23);
  }
  assert.equal(await root.locator('.ewg-targets .is-found').count(),5);
  await noScroll(root);
  await realTap(root.locator('[data-ewg="next"]'),44);
  assert.equal(await root.locator('.ewg-targets .is-found').count(),0);
  assert.deepEqual(errors,[]);
  console.log('PASS Norwegian and English grid play/resume',engine,width,height,JSON.stringify(variants));
 }finally{await context.close();}
}
(async()=>{
 for(const [engine,launcher] of [['chromium',chromium],['webkit',webkit]]){
  if(process.env.GRID_ENGINE&&process.env.GRID_ENGINE!==engine)continue;
  const chromiumPath=engine==='chromium'?process.env.LARIA_CHROMIUM_PATH:undefined;
  const browser=await launcher.launch(chromiumPath?{executablePath:chromiumPath,args:['--no-sandbox']}:{});
  try{for(const [w,h] of [[820,1180],[1180,820],[390,844],[375,667],[568,320]]){
    if(process.env.GRID_VIEW&&process.env.GRID_VIEW!==w+'x'+h)continue;
    await exercise(browser,engine,w,h);
  }}finally{await browser.close();}
 }
})().catch(error=>{console.error(error);process.exitCode=1;});
