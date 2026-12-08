'use strict';
const assert=require('node:assert/strict');
const {chromium,webkit,devices}=require('playwright');
const http=require('node:http');
const {readFile}=require('node:fs/promises');
const path=require('node:path');
const openSubject=require('./helpers/laria-home-open-subject.cjs');
const root=path.resolve(__dirname,'../laer-litt-mer');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.json':'application/json'};
async function run(browser,name,width,height,url){
 const page=await browser.newPage({...devices['iPhone 13'],viewport:{width,height},serviceWorkers:'block',reducedMotion:'reduce'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const world=page.locator('#world-screen');
 const canvas=page.locator('#globe-canvas');
 try{
  await page.route('https://api.worldbank.org/**',r=>r.abort());
  await page.addInitScript(()=>localStorage.setItem('laerlittmer-v2',JSON.stringify({
   version:7,progressSchemaVersion:3,profile:{grade:2,onboarded:true,name:'Prøvebarn',avatar:'girl',setupVersion:2},
   preferences:{sound:false,autoRead:false}
  })));
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await openSubject(page,'geography');
  await page.locator('#laria-geography-world [data-gv="globe"]').click();
  await world.locator('.kloden-destinations').waitFor();
  await page.waitForFunction(()=>document.querySelector('#globe-canvas')._cssW>0&&
    document.querySelector('#world-screen').dataset.mapPerspective==='globe'&&countries.fr._detailGeometry);
  const point=([lon,lat])=>page.evaluate(([lon,lat])=>{
   const c=document.querySelector('#globe-canvas'),r=c.getBoundingClientRect();
   const p=globeProject(lon,lat),x=r.left+p[0]*r.width/c._cssW,y=r.top+p[1]*r.height/c._cssH;
   return {x,y,canvas:document.elementFromPoint(x,y)===c};
  },[lon,lat]);
  const tap=async(ll,id)=>{
   const p=await point(ll);
   assert.ok(p.canvas,'A layer intercepts the land tap: '+id);
   await page.touchscreen.tap(p.x,p.y);
   await page.waitForFunction(id=>globeSelected===id,id,{timeout:5000});
  };
  const box=await canvas.boundingBox();
  await tap([2.5,46.5],'fr');
  const pickedBox=await canvas.boundingBox();
  for(const k of ['x','y','width','height'])assert.ok(Math.abs(box[k]-pickedBox[k])<1,
    `Country card changed canvas ${k}: ${box[k]} → ${pickedBox[k]}`);
  await tap([10.25,61.5],'no');
  await world.getByRole('button',{name:'Oppdag Norge',exact:true}).waitFor();
  const z=()=>page.evaluate(()=>globeZoom);
  await world.getByRole('button',{name:'Zoom inn',exact:true}).tap();
  assert.equal(await z(),1.35);
  await world.getByRole('button',{name:'Zoom ut',exact:true}).tap();
  assert.equal(await z(),1);
  // Simulate the sequence that native pointer events deliver when a finger
  // jitters, two fingers pinch, and Safari loses capture of the last finger.
  const gesture=await page.evaluate(()=>{
   const c=document.querySelector('#globe-canvas'),r=c.getBoundingClientRect();
   const emit=(type,pointerId,x,y)=>c.dispatchEvent(new PointerEvent(type,{
    pointerId,pointerType:'touch',button:0,bubbles:true,clientX:x,clientY:y
   }));
   const position=(lon,lat)=>{let p=globeProject(lon,lat);return [r.left+p[0]*r.width/c._cssW,r.top+p[1]*r.height/c._cssH]};
   const before=[globeLon,globeLat];const [tx,ty]=position(2.5,46.5);
   emit('pointerdown',10,tx,ty);emit('pointermove',10,tx+7,ty+3);emit('pointerup',10,tx+7,ty+3);
   const jitter={unchanged:before[0]===globeLon&&before[1]===globeLat,id:globeSelected};
   const cx=r.left+r.width*.56,cy=r.top+r.height*.46;
   const anchor=globeInverse((cx-r.left)*c._cssW/r.width,(cy-r.top)*c._cssH/r.height);
   emit('pointerdown',11,cx-24,cy);emit('pointerdown',12,cx+24,cy);
   emit('pointermove',11,cx-39,cy);emit('pointermove',12,cx+39,cy);
   const zoom=globeZoom, [ax,ay]=position(anchor.lon,anchor.lat);
   emit('pointerup',11,cx-39,cy);emit('lostpointercapture',12,cx+39,cy);
   return {jitter,zoom,anchorError:Math.hypot(ax-cx,ay-cy),id:globeSelected,
    captured:globePointers.size,moving:window.__lariaGlobeInteracting};
  });
  assert.deepEqual(gesture.jitter,{unchanged:true,id:'fr'});
  assert.ok(Math.abs(gesture.zoom-78/48)<1e-6);
  assert.ok(gesture.anchorError<2,JSON.stringify(gesture));
  assert.equal(gesture.id,'fr','pinch selected a country');
  assert.equal(gesture.captured,0);
  assert.equal(gesture.moving,false);
  // Rotation and new country selection still work after cancelled capture.
  await page.evaluate(()=>{globeLon=15;globeLat=18;setGlobeZoom(1)});
  await tap([10.25,61.5],'no');
  // The separate Atlas remains interactive and keeps the country selected.
  await world.locator('[data-globe-mode="explore"]').tap();
  await world.locator('#atlas-canvas[data-map-ready="true"]').waitFor();
  await world.getByRole('button',{name:'Oppdag Norge',exact:true}).waitFor();
  await world.getByRole('button',{name:'Oppdag Norge',exact:true}).tap();
  await page.locator('#detail-screen.active').waitFor();
  assert.deepEqual(errors,[]);
  console.log('PASS mobile globe',name,width,height);
 }finally{await page.close()}
}
(async()=>{
 const server=http.createServer(async(req,res)=>{
  try{
   const pathname=new URL(req.url,'http://127.0.0.1').pathname;
   if(!pathname.startsWith('/laer-litt-mer/'))throw Error('outside app');
   const file=path.resolve(root,'.'+(pathname.slice('/laer-litt-mer'.length)==='/'?'/index.html':pathname.slice('/laer-litt-mer'.length)));
   if(!file.startsWith(root+path.sep))throw Error('outside app');
   const bytes=await readFile(file);
   res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});res.end(bytes);
  }catch(_){res.writeHead(404).end()}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{
  const url='http://127.0.0.1:'+server.address().port+'/laer-litt-mer/?app=laria';
  for(const [name,engine] of [['webkit',webkit],['chromium',chromium]]){
   const bin=name==='chromium'&&process.env.LARIA_CHROMIUM_PATH;
   const b=await engine.launch(bin?{executablePath:bin,args:['--no-sandbox']}:{});
   try{
    for(const [w,h] of [[390,660],[390,844],[667,375],[844,390]])await run(b,name,w,h,url);
   }finally{await b.close()}
  }
 }finally{server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
