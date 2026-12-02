'use strict';
const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const {chromium,webkit}=require('playwright');

const root=path.resolve(__dirname,'..','laer-litt-mer');
const out=process.env.QA_SCREENSHOTS||'/tmp/laria-p18-globe';
fs.mkdirSync(out,{recursive:true});
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.webmanifest':'application/manifest+json; charset=utf-8','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg'};

function server(){
  return new Promise((resolve,reject)=>{
    const s=http.createServer((req,res)=>{
      const u=new URL(req.url,'http://127.0.0.1');
      const rel=decodeURIComponent(u.pathname).replace(/^\/+/, '')||'index.html';
      const file=path.resolve(root,rel);
      if(!file.startsWith(root)){res.writeHead(403);res.end('forbidden');return}
      fs.readFile(file,(err,data)=>{
        if(err){res.writeHead(404);res.end('not found');return}
        res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');
        res.setHeader('Cache-Control','no-store');res.end(data);
      });
    });
    s.once('error',reject);s.listen(0,'127.0.0.1',()=>resolve({s,url:'http://127.0.0.1:'+s.address().port+'/'}));
  });
}
const seed={
  version:7,progressSchemaVersion:3,
  profile:{grade:2,onboarded:true,name:'GlobeQA',avatar:'boy',setupVersion:2},
  mastery:{},mistakes:{},skillMastery:{},skillMistakes:{},skillLastSeen:{},masteryEvidence:{},skillEvidence:{},
  preferences:{sound:false,autoRead:false},lastMilestone:null,recentCountryWin:null,lastActivity:null,
  journey:{nodes:{},gradeWins:{},viewGrades:{}},answerLog:[],sessionLog:[],activeSession:null
};

async function assertProfileFoxSelection(browserType){
  const browser=await browserType.launch({headless:true});
  try{
    const sources={};
    for(const [avatar,trollId] of [['boy','lillebror'],['girl','lillesoster']]){
      const avatarSeed={...seed,profile:{...seed.profile,avatar,tallvikaTroll:trollId}};
      const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',deviceScaleFactor:1});
      const page=await ctx.newPage();
      await page.addInitScript(x=>localStorage.setItem('laerlittmer-v2',JSON.stringify(x)),avatarSeed);
      await page.route('https://raw.githubusercontent.com/**',r=>r.abort());
      await page.route('https://api.worldbank.org/**',r=>r.abort());
      await page.goto(globalThis.__url+'?app=laria&kloden=classic&p18=profile-'+trollId,{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>typeof openGlobe==='function'&&window.LARIA_TROLL_ACTOR);
      await page.evaluate(()=>openGlobe());
      await page.locator('#world-screen.active .premium-globe-fox').waitFor();
      const pair=await page.evaluate(()=>({
        actual:document.querySelector('#world-screen.active .premium-globe-fox')?.getAttribute('src')||'',
        expected:window.LARIA_TROLL_ACTOR.source(window.LARIA_TROLL_ACTOR.choice()),
        selected:window.LARIA_TROLL_ACTOR.choice(),
        oldGuideVisibility:(()=>{
          const el=document.querySelector('#world-screen.active .premium-globe-guide');
          return el?getComputedStyle(el).visibility:'absent';
        })()
      }));
      assert.equal(pair.selected,trollId,'globe lost selected TrollActor identity');
      assert.equal(pair.actual,pair.expected,'globe did not render selected '+trollId+' TrollActor');
      assert.ok(pair.oldGuideVisibility==='hidden'||pair.oldGuideVisibility==='absent',
        'the retired transparent fox guide must not be visible');
      sources[trollId]=pair.actual;
      await ctx.close();
    }
    assert.notEqual(sources.lillebror,sources.lillesoster,'chosen globe TrollActors must remain distinct');
  }finally{await browser.close()}
}

/* WebKit can deadlock Playwright's auto-scroll for controls positioned inside
 * a fixed fullscreen atlas. Test the ACTUAL hit-target in viewport and issue a
 * native mobile touch at its visible center, never a forced DOM click. */
async function tapGlobeMode(page,mode,label){
  const control=page.locator('#globe-mode [data-globe-mode="'+mode+'"]');
  await control.waitFor({state:'visible',timeout:12000});
  const target=await control.evaluate(el=>{
    const rect=el.getBoundingClientRect();
    const x=Math.round(rect.left+rect.width/2),y=Math.round(rect.top+rect.height/2);
    const hit=document.elementFromPoint(x,y);
    return {x,y,width:rect.width,height:rect.height,vw:innerWidth,vh:innerHeight,
      reachable:hit===el||el.contains(hit),obstructor:hit?.className||hit?.tagName||null};
  });
  assert.ok(target.width>=28&&target.height>=28&&target.x>=0&&target.y>=0&&
    target.x<target.vw&&target.y<target.vh&&target.reachable,
    label+' '+mode+' mode button is not physically touchable: '+JSON.stringify(target));
  await page.evaluate(()=>{
    if(window.__lariaModeTouchProbe)return;
    window.__lariaModeTouchProbe=[];
    const events=['pointerdown','pointerup','touchstart','touchend','click'];
    for(const event of events)document.addEventListener(event,e=>{
      const node=e.target?.closest?.('[data-globe-mode]')||null;
      window.__lariaModeTouchProbe.push({type:event,mode:node?.dataset.globeMode||null,
        target:e.target?.tagName||null,at:Math.round(performance.now())});
      if(window.__lariaModeTouchProbe.length>50)window.__lariaModeTouchProbe.shift();
    },{capture:true,passive:true});
  });
  await page.touchscreen.tap(target.x,target.y);
  try{
    await page.waitForFunction(m=>{
      const b=document.querySelector('#globe-mode [data-globe-mode="'+m+'"]');
      return !!b&&b.classList.contains('active');
    },mode,{timeout:8000,polling:100});
  }catch(err){
    // A Safari touch can be lost during fullscreen transition. Capture the
    // native event path and actual state instead of classifying it as success.
    const diagnostic=await page.evaluate(({mode,target})=>{
      const screen=document.getElementById('world-screen'),buttons=[...document.querySelectorAll('#globe-mode [data-globe-mode]')];
      const hit=document.elementFromPoint(target.x,target.y);
      return {mode,target,hit:hit?.tagName||null,hitClass:typeof hit?.className==='string'?hit.className:null,
        globeMode:typeof globeMode!=='undefined'?globeMode:null,
        screenClass:screen?.className,perspective:screen?.dataset.mapPerspective,
        atlasReady:document.getElementById('atlas-canvas')?.dataset.mapReady,
        active:buttons.map(b=>({mode:b.dataset.globeMode,active:b.classList.contains('active'),
          clickHandler:typeof b.onclick,rect:{x:b.getBoundingClientRect().x,y:b.getBoundingClientRect().y,
          width:b.getBoundingClientRect().width,height:b.getBoundingClientRect().height}})),
        events:(window.__lariaModeTouchProbe||[]).slice(-30)};
    },{mode,target}).catch(e=>({evaluationError:String(e)}));
    const suffix='-'+label+'-'+mode+'-touch-timeout';
    fs.writeFileSync(path.join(out,'diagnostic'+suffix+'.json'),JSON.stringify(diagnostic,null,2));
    try{await page.screenshot({path:path.join(out,'diagnostic'+suffix+'.png'),timeout:3000})}catch(_){}
    // WebKit's page.waitForFunction polling can stall while a canvas is
    // repainted. The same strict DOM state may already be reached when its
    // timeout callback resumes. Verify the resulting MODE and perspective,
    // not a callback's scheduling. Actual canvas pixels are asserted below.
    const selected=diagnostic.active?.find(item=>item.mode===mode)?.active===true;
    const expectedPerspective=mode==='classic'?'globe':'atlas';
    const actualScreen=diagnostic.screenClass||'';
    const visible=actualScreen.trim().split(' ').includes('active');
    if(selected&&diagnostic.globeMode===mode&&
       diagnostic.perspective===expectedPerspective&&visible){
      console.log('[native Safari mode] accepted verified late-state after polling stall:',label,mode);
      return;
    }
    throw new Error('Native mode tap did not activate: '+JSON.stringify(diagnostic));
  }
}

async function capture(browserType,label,viewport){
  const browser=await browserType.launch({headless:true});
  try{
    const ctx=await browser.newContext({viewport,isMobile:viewport.width<600,hasTouch:true,serviceWorkers:'block',deviceScaleFactor:1});
    const page=await ctx.newPage();
    const errors=[],navigation=[],crashes=[];
    page.on('pageerror',e=>errors.push(String(e)));
    page.on('crash',()=>crashes.push('browser page crashed'));
    page.on('close',()=>crashes.push('browser page closed'));
    page.on('framenavigated',frame=>{
      if(frame===page.mainFrame())navigation.push({url:frame.url(),at:Date.now()});
    });
    await page.addInitScript(x=>localStorage.setItem('laerlittmer-v2',JSON.stringify(x)),seed);
    await page.route('https://raw.githubusercontent.com/**',r=>r.abort());
    await page.route('https://api.worldbank.org/**',r=>r.abort());
    await page.goto(globalThis.__url+'?app=laria&kloden=classic&p18=globe-'+label,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>typeof openGlobe==='function'&&document.getElementById('globe-canvas'));
    await page.evaluate(()=>openGlobe());
    await page.locator('#world-screen.active').waitFor();
    // Spherical-geometry regression applies to the explicitly retained Kloden mode.
    // Utforsk and Min verden now present a separate, correct interactive atlas.
    await page.waitForFunction(()=>window.LARIA_ATLAS_PERSPECTIVE?.snapshot().active===true);
    assert.equal(await page.locator('#atlas-canvas').isVisible(),true,label+' atlas not active by default');
    await tapGlobeMode(page,'classic',label);
    await page.waitForFunction(()=>document.querySelector('#world-screen.active').dataset.mapPerspective==='globe');
    // A native Safari canvas can change from fullscreen atlas dimensions to
    // the circular globe over more than one animation frame. Only inspect the
    // frame once BOTH CSS geometry and the underlying bitmap are synchronized.
    // This remains a strict functional check: an actually stretched or hidden
    // globe will time out and fail rather than being silently accepted.
    try{
    await page.waitForFunction(()=>{
      const screen=document.querySelector('#world-screen.active');
      const c=document.getElementById('globe-canvas'),r=c?.getBoundingClientRect();
      if(!screen||!r||screen.classList.contains('atlas-perspective-on')||
         screen.dataset.mapPerspective!=='globe')return false;
      const dpr=c._dpr||window.devicePixelRatio||1;
      return r.width>Math.min(250,innerHeight*.55)&&r.height>Math.min(250,innerHeight*.55)&&Math.abs(r.width-r.height)<3&&
        Number(getComputedStyle(c).opacity)>.95&&
        Math.abs(c.width-Math.round(r.width*dpr))<3&&
        Math.abs(c.height-Math.round(r.height*dpr))<3;
    },null,{timeout:16000});
    }catch(error){
      const geometry=await page.evaluate(()=>{
        const s=document.querySelector('#world-screen.active'),c=document.getElementById('globe-canvas');
        const wrap=document.querySelector('#world-screen.active .globe-wrap');
        const r=c?.getBoundingClientRect(),w=wrap?.getBoundingClientRect();
        const style=wrap&&getComputedStyle(wrap);
        const dpr=c?c._dpr||devicePixelRatio||1:1;
        return {viewport:[innerWidth,innerHeight],screenMode:s?.dataset.mapPerspective,
          atlasClass:s?.classList.contains('atlas-perspective-on'),
          canvasRect:r?{w:r.width,h:r.height,x:r.x,y:r.y}:null,
          wrapRect:w?{w:w.width,h:w.height,x:w.x,y:w.y}:null,
          cssGlobe:style?.getPropertyValue('width'),globeVariable:s?getComputedStyle(s).getPropertyValue('--g24-globe'):null,
          opacity:c?getComputedStyle(c).opacity:null,bitmap:c?[c.width,c.height]:null,
          canvasRatio:c&&r?[c.width/(r.width*dpr),c.height/(r.height*dpr)]:null,dpr};
      }).catch(e=>({error:String(e)}));
      console.error('[responsive-globe-not-ready]',label,JSON.stringify(geometry));
      fs.writeFileSync(path.join(out,label+'-initial-globe-failure.json'),JSON.stringify(geometry,null,2));
      try{await page.screenshot({path:path.join(out,label+'-initial-globe-failure.png'),fullPage:true,timeout:4000})}catch(_){}
      throw error;
    }
    const sceneName=viewport.width>viewport.height?'landscape':'portrait';
    const approvedScene='nordlysleiren-bluehour-'+sceneName+'-v1.webp';
    const backgroundImage=await page.evaluate(()=>getComputedStyle(document.getElementById('world-screen')).backgroundImage);
    assert.ok(backgroundImage.includes(approvedScene),label+' did not load the approved Nordlysleiren scene: '+backgroundImage);
    assert.ok(!backgroundImage.includes('basecamp-v11'),label+' incorrectly shows fantasy village behind globe');
    // Prevent the old unified globe plaque/fox pseudos from painting a gold
    // vertical seam through the locked landscape in any device configuration.
    const legacyPseudos=await page.evaluate(()=>{
      const screen=document.getElementById('world-screen');
      return ['::before','::after'].map(pseudo=>{
        const computed=getComputedStyle(screen,pseudo);
        return {pseudo,display:computed.display,content:computed.content};
      });
    });
    for(const pseudo of legacyPseudos){
      assert.equal(pseudo.display,'none',label+' legacy globe overlay '+pseudo.pseudo+' must not appear');
    }
    const metrics=await page.evaluate(()=>{
      const screen=document.getElementById('world-screen').getBoundingClientRect();
      const canvasEl=document.getElementById('globe-canvas');
      const canvas=canvasEl.getBoundingClientRect();
      const mode=document.getElementById('globe-mode').getBoundingClientRect();
      const back=document.getElementById('world-back').getBoundingClientRect();
      const zoomIn=document.getElementById('globe-zoom-in').getBoundingClientRect();
      const zoomOut=document.getElementById('globe-zoom-out').getBoundingClientRect();
      const wrap=document.querySelector('.globe-wrap');
      const guide=document.querySelector('.premium-globe-guide');
      const guideBox=guide?.getBoundingClientRect();
      const statusBox=document.querySelector('.globe-status')?.getBoundingClientRect();
      return {
        screen:{w:screen.width,h:screen.height},
        canvas:{w:canvas.width,h:canvas.height,opacity:Number(getComputedStyle(canvasEl).opacity||1),
          bitmapW:canvasEl.width,bitmapH:canvasEl.height,dpr:canvasEl._dpr||1},
        mode:{w:mode.width,h:mode.height},
        back:{w:back.width,h:back.height},
        zoomIn:{w:zoomIn.width,h:zoomIn.height},
        zoomOut:{w:zoomOut.width,h:zoomOut.height},
        underlay:getComputedStyle(wrap,'::before').backgroundImage||'',
        guide:guide?{display:getComputedStyle(guide).display,w:guideBox?.width||0,h:guideBox?.height||0,top:guideBox?.top||0,bottom:guideBox?.bottom||0}:null,
        status:statusBox?{top:statusBox.top,bottom:statusBox.bottom}:null,
        overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth
      };
    });

    // Capture the actual card, controls and canvas rectangles so a live country
    // label cannot disappear behind a button even when all elements are visible.
    const layout=await page.evaluate(()=>{
      const box=q=>{
        const el=document.querySelector(q),r=el?.getBoundingClientRect();
        return r?{top:r.top,bottom:r.bottom,left:r.left,right:r.right,height:r.height,width:r.width}:null;
      };
      return {
        country:box('#globe-status'),
        actions:box('#world-screen .globe-actions'),
        tagline:box('#world-screen .globe-country-tagline'),
        modes:box('#globe-mode'),
        globe:box('#globe-canvas'),
        zoomIn:box('#globe-zoom-in'),
        zoomOut:box('#globe-zoom-out')
      };
    });
    assert.ok(layout.country&&layout.actions&&layout.globe,label+' missing active globe layout');
    const more=page.locator('#world-screen.active .laria-atlas-more');
    const moreSummary=more.locator('summary');
    const randomCountry=more.locator('#random-country');
    const resetGlobe=more.locator('#reset-globe');

    // Regression: a ChatGPT/in-app Safari toolbar can cut the usable iPhone
    // height to ~610px without changing the actual 390px-wide device.
    // That must NEVER shrink the globe to 43dvh. Secondary controls may scroll.
    if(label==='webkit-iphone-embedded'){
      const screenGeometry=await page.evaluate(()=>{
        const screen=document.querySelector('#world-screen.active');
        const r=el=>{const b=el.getBoundingClientRect();return {top:b.top,bottom:b.bottom,left:b.left,right:b.right}};
        return {overflowY:getComputedStyle(screen).overflowY,
          scrollHeight:screen.scrollHeight,clientHeight:screen.clientHeight,
          globe:r(document.getElementById('globe-canvas')),
          modes:r(document.getElementById('globe-mode')),
          card:r(document.getElementById('globe-status')),
          actions:r(document.querySelector('#world-screen .globe-actions'))};
      });
      assert.ok(screenGeometry.globe.right-screenGeometry.globe.left>=viewport.width*.90,
        label+' globe shrank when in-app browser chrome reduced viewport: '+JSON.stringify(screenGeometry));
      assert.ok(screenGeometry.globe.top>=screenGeometry.modes.bottom+7,
        label+' globe overlaps the mode selector: '+JSON.stringify(screenGeometry));
      assert.ok(screenGeometry.card.top>=screenGeometry.globe.bottom+7,
        label+' country details overlap globe: '+JSON.stringify(screenGeometry));
      assert.ok(screenGeometry.actions.top>=screenGeometry.card.bottom+7,
        label+' actions overlap country details: '+JSON.stringify(screenGeometry));
      assert.equal(screenGeometry.overflowY,'auto',label+' embedded globe must scroll on short viewports');
      assert.ok(screenGeometry.scrollHeight>screenGeometry.clientHeight+25,
        label+' browser chrome made bottom actions inaccessible: '+JSON.stringify(screenGeometry));
      await page.screenshot({path:path.join(out,label+'-initial.png'),animations:'disabled'});
      const afterScroll=await page.evaluate(()=>{
        const screen=document.querySelector('#world-screen.active');
        screen.scrollTop=screen.scrollHeight;
        const button=screen.querySelector('.laria-atlas-more summary');
        const r=button.getBoundingClientRect();
        return {scrollTop:screen.scrollTop,bottom:r.bottom,visible:r.top>=0&&r.bottom<=innerHeight+1,
          hit:document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2)?.closest('.laria-atlas-more summary')===button};
      });
      assert.ok(afterScroll.scrollTop>25&&afterScroll.visible&&afterScroll.hit,
        label+' scroll did not expose Flere valg: '+JSON.stringify(afterScroll));
      await moreSummary.click();
      await resetGlobe.click();
      assert.equal(await more.evaluate(details=>details.open),false,label+' reset did not close Flere valg');
      await page.evaluate(()=>{document.querySelector('#world-screen.active').scrollTop=0});
    }

    // The zoom pair belongs at the globe's visual equator, not in its top
    // quadrant. Verify real pixels in Chromium and Safari on all QA sizes.
    assert.ok(layout.zoomIn&&layout.zoomOut,label+' missing usable zoom buttons');
    const globeCenter=(layout.globe.top+layout.globe.bottom)/2;
    const zoomCenter=(layout.zoomIn.top+layout.zoomOut.bottom)/2;
    assert.ok(Math.abs(globeCenter-zoomCenter)<=Math.max(12,layout.globe.height*.045),
      label+' zoom pair is not centered on globe: '+JSON.stringify({globeCenter,zoomCenter,layout}));
    assert.ok(layout.zoomIn.top>layout.modes.bottom+7,
      label+' zoom-in collides with mode selector');
    if(viewport.width>viewport.height&&viewport.height<=649){
      assert.ok(layout.globe.top>=layout.modes.bottom+6,
        label+' small-landscape globe covers mode tabs: '+JSON.stringify(layout));
    }
    // Country details are beside the globe on wide screens, not below it.
    // Physical rectangles, not just their Y coordinates, determine overlap.
    const apart=(a,b,pad=0)=>a.right+pad<=b.left||b.right+pad<=a.left||
      a.bottom+pad<=b.top||b.bottom+pad<=a.top;
    if(viewport.width>viewport.height){
      console.log(label+' responsive globe bounds '+JSON.stringify(layout));
      await page.screenshot({path:path.join(out,label+'-responsive-layout.png'),fullPage:true,animations:'disabled'});
    }
    assert.ok(apart(layout.zoomOut,layout.country,7),
      label+' zoom-out physically overlaps country card: '+JSON.stringify(layout));
    assert.ok(layout.zoomIn.left>=-1&&layout.zoomOut.right<=viewport.width+1,
      label+' zoom buttons spill beyond viewport');

    assert.ok(layout.country.bottom+8<=layout.actions.top,label+' country card overlaps bottom actions: '+JSON.stringify(layout));
    if(layout.tagline){
      assert.ok(layout.tagline.bottom<=layout.country.bottom-3,label+' country tagline clipped by status card: '+JSON.stringify(layout));
    }
    if(viewport.width>=900&&viewport.width>viewport.height){
      assert.ok(layout.modes.bottom+3<=layout.globe.top,label+' mode tabs collide with rotating globe: '+JSON.stringify(layout));
      assert.ok(apart(layout.globe,layout.country,3),
        label+' globe physically overlaps land card: '+JSON.stringify(layout));
    }
    // Child-facing text must stay legible on the physical country card.
    const readability=await page.evaluate(()=>{
      const facts=[...document.querySelectorAll('#world-screen.active .premium-country-facts span')];
      const fontSize=el=>Number.parseFloat(getComputedStyle(el).fontSize);
      const rect=el=>el.getBoundingClientRect();
      const card=document.querySelector('#world-screen.active .globe-status');
      return {fonts:facts.map(fontSize),
        allWithinCard:facts.every(el=>rect(el).bottom<=rect(card).bottom+1),
        scene:getComputedStyle(document.getElementById('world-screen')).backgroundImage,
        foxMask:getComputedStyle(document.querySelector('#world-screen.active .premium-globe-fox')).maskImage||''};
    });
    const minimumFactSize=viewport.width<700?10:viewport.width>viewport.height&&viewport.height<=700?10.9:11.9;
    assert.ok(readability.fonts.length>=2,label+' missing visible country facts');
    assert.ok(readability.fonts.every(v=>v>=minimumFactSize),label+' country facts are too small: '+JSON.stringify(readability));
    assert.ok(readability.allWithinCard,label+' country facts overflow their card');
    assert.ok(readability.scene.includes(approvedScene),label+' approved Nordlysleiren scene was lost');
    if(label==='webkit-desktop-landscape'){
      const canvasBox=await page.locator('#globe-canvas').boundingBox();
      const cx=canvasBox.x+canvasBox.width*.55,cy=canvasBox.y+canvasBox.height*.55;
      const beforeLon=await page.evaluate(()=>globeLon);
      const pointerProbe=await page.evaluate(({cx,cy})=>{
        const canvas=document.getElementById('globe-canvas'),hit=document.elementFromPoint(cx,cy);
        const events=[];window.__lariaPointerProbe=events;
        canvas.addEventListener('pointerdown',e=>events.push({type:'down',x:e.clientX,y:e.clientY}),{once:true});
        canvas.addEventListener('pointermove',e=>{if(e.buttons)events.push({type:'move',x:e.clientX,y:e.clientY})});
        return {hit:hit?.id||hit?.className||hit?.tagName,
          style:getComputedStyle(canvas).pointerEvents,ready:!!canvas.dataset.ready,
          mode:document.getElementById('world-screen')?.dataset.mapPerspective,
          reachable:hit===canvas||canvas.contains(hit)};
      },{cx,cy});
      await page.mouse.move(cx,cy);
      await page.mouse.down();
      await page.mouse.move(cx+52,cy+15,{steps:6});
      await page.mouse.up();
      const dragResult=await page.evaluate(()=>({lon:globeLon,events:(window.__lariaPointerProbe||[]).slice(0,12),
        pointerCount:typeof globePointers!=='undefined'?globePointers.size:-1}));
      assert.ok(Math.abs(dragResult.lon-beforeLon)>3,
        label+' real pointer drag failed to rotate globe: '+JSON.stringify({beforeLon,afterLon:dragResult.lon,pointerProbe,dragResult}));
      const beforeZoom=await page.evaluate(()=>globeZoom);
      await page.locator('#globe-zoom-in').click();
      const afterZoom=await page.evaluate(()=>globeZoom);
      assert.ok(afterZoom>beforeZoom+.1,label+' zoom-in failed to enlarge globe');
      await page.locator('#globe-zoom-out').click();
      await page.evaluate(()=>{globeLon=15;globeLat=18;window.drawGlobe()});
    }
    assert.equal(metrics.overflow,false,label+' horizontal overflow');
    const minGlobeWidth=viewport.width<600?viewport.width*.84:(viewport.width>viewport.height?viewport.height*.52:viewport.width*.68);
    assert.ok(metrics.canvas.w+0.75>=minGlobeWidth,label+' globe too narrow for locked composition: '+metrics.canvas.w+' < '+minGlobeWidth);
    assert.ok(metrics.canvas.h>=Math.min(300,viewport.height*.58),label+' globe too short: '+metrics.canvas.h);
    // A round globe is non-negotiable: CSS and backing bitmap must use the
    // same proportions on iPhone, iPad and landscape desktop Safari.
    assert.ok(Math.abs(metrics.canvas.w-metrics.canvas.h)<=1,
      label+' globe has been visually stretched: '+JSON.stringify(metrics.canvas));
    assert.ok(Math.abs(metrics.canvas.bitmapW/metrics.canvas.bitmapH-metrics.canvas.w/metrics.canvas.h)<.01,
      label+' canvas bitmap ratio disagrees with CSS globe ratio: '+JSON.stringify(metrics.canvas));
    assert.ok(metrics.back.h>=44,label+' globe back control below 44px');
    assert.ok(metrics.mode.h>=44,label+' globe mode control below 44px');
    assert.ok(metrics.zoomIn.h>=44&&metrics.zoomIn.w>=44,label+' zoom-in control below 44px');
    assert.ok(metrics.zoomOut.h>=44&&metrics.zoomOut.w>=44,label+' zoom-out control below 44px');
    assert.ok(metrics.canvas.opacity>=.95,label+' rotating globe canvas must stay visually primary');
    assert.equal(metrics.underlay.includes('globe-map-art-v1.png'),false,label+' must not place static geography behind the rotating globe');
    assert.ok(!metrics.guide||metrics.guide.display==='none',label+' physical explorer must not overlap the locked atlas composition');
    assert.equal(await page.locator('[data-globe-mode="explore"]').isVisible(),true);
    assert.equal(await page.locator('[data-globe-mode="mine"]').isVisible(),true);
    assert.equal(await page.locator('[data-globe-mode="classic"]').isVisible(),true);
    assert.equal(await page.locator('#globe-mode [data-globe-mode]').count(),3,label+' must expose Utforsk, Min verden and Kloden');
    assert.equal(await randomCountry.isVisible(),false,label+' extra actions should start closed');
    assert.equal(await resetGlobe.isVisible(),false,label+' extra actions should start closed');
    // Do not let WebKit's fullscreen locator autoscroll mask an obstructed
    // target. Touch the physical first-fold summary, then exercise Escape
    // from keyboard focus within the disclosure.
    const disclosure=await moreSummary.evaluate(el=>{
      const r=el.getBoundingClientRect(),x=Math.round((r.left+r.right)/2),y=Math.round((r.top+r.bottom)/2);
      const hit=document.elementFromPoint(x,y);
      return {x,y,ready:r.width>=44&&r.height>=44&&r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight&&
        (hit===el||el.contains(hit))};
    });
    if(label==='webkit-iphone-embedded'){
      // In-app Safari chrome intentionally scrolls secondary actions.
      await moreSummary.click();
    }else{
      assert.ok(disclosure.ready,label+' Flere valg must be touchable without scrolling '+JSON.stringify(disclosure));
      await page.touchscreen.tap(disclosure.x,disclosure.y);
    }
    assert.equal(await randomCountry.isVisible(),true,label+' Tilfeldig land not available in Flere valg');
    assert.equal(await resetGlobe.isVisible(),true,label+' Startposisjon not available in Flere valg');
    await moreSummary.focus();
    await page.keyboard.press('Escape');
    assert.equal(await more.evaluate(details=>details.open),false,label+' Escape did not close Flere valg');
    assert.equal(await page.locator('#globe-zoom-in').isVisible(),true,label+' zoom-in hidden');
    assert.equal(await page.locator('#globe-zoom-out').isVisible(),true,label+' zoom-out hidden');

    const projectionSync=await page.evaluate(()=>{
      const canvas=document.getElementById('globe-canvas'),w=canvas._cssW,h=canvas._cssH,s=Math.min(w,h);
      const previous={lon:globeLon,lat:globeLat,zoom:globeZoom};
      globeLon=15;globeLat=18;globeZoom=1.25;
      window.drawGlobe();
      const x=w*.57,y=h*.46,anchor=globeInverse(x,y);
      globeZoom=3.2;
      keepGlobeAnchor(anchor,x,y);
      window.drawGlobe();
      const after=globeInverse(x,y);
      const lonDiff=Math.abs(((after.lon-anchor.lon+540)%360)-180),latDiff=Math.abs(after.lat-anchor.lat);
      globeLon=previous.lon;globeLat=previous.lat;globeZoom=previous.zoom;window.drawGlobe();
      return {lonDiff,latDiff,renderSource:window.__LARIA_GLOBE_RENDER_SOURCE};
    });
    assert.ok(projectionSync.lonDiff<.12,label+' pinch anchor longitude drifted: '+projectionSync.lonDiff);
    assert.ok(projectionSync.latDiff<.12,label+' pinch anchor latitude drifted: '+projectionSync.latDiff);

    assert.equal(projectionSync.renderSource,'country-geometry',label+' must draw visible land from real country polygons');
    for(const mode of ['explore','mine','classic']){
      await tapGlobeMode(page,mode,label);
      if(mode==='classic'){
        await page.waitForFunction(()=>{
          const c=document.getElementById('globe-canvas'),r=c?.getBoundingClientRect();
          return r&&r.width>Math.min(250,innerHeight*.55)&&Math.abs(r.width-r.height)<3&&Number(getComputedStyle(c).opacity)>.95;
        },null,{timeout:12000});
      }else{
        // First wait for actual country-geometry rendering without repeatedly
        // forcing Safari canvas readbacks on each polling frame.
        // The previous waitForFunction loop timed out even while diagnostic
        // screenshots proved 195 polygons and actual warm/golden land colours.
        try{
          // WebKit can finish a long canvas paint just as Playwright's
          // locator polling deadline fires. A timeout alone is not proof of
          // blank geography. Inspect the actual ready/source/pixels below,
          // and fail unless the full geographic rendering has completed.
          let locatorDeadlineReached=false;
          try{
            await page.locator('#atlas-canvas[data-map-ready="true"][data-render-source="country-geometry"]')
              .waitFor({state:'attached',timeout:18000});
          }catch(_){locatorDeadlineReached=true}
          // Inspect an independent, fixed 8x8 spatial grid ONCE, after paint.
          // Blue/cyan-only frames cannot pass; pale highlighted real land can.
          const atlasProbe=await page.evaluate(requestedMode=>{
            const c=document.getElementById('atlas-canvas');
            const ctx=c?.getContext('2d',{willReadFrequently:true});
            if(!c||!ctx)return {error:'missing rendered atlas context'};
            const pixels=ctx.getImageData(0,0,c.width,c.height).data;
            let opaque=0,land=0,water=0;
            const sample=[];
            for(let iy=0;iy<8;iy++)for(let ix=0;ix<8;ix++){
              const x=Math.floor(c.width*(ix+.5)/8);
              const y=Math.floor(c.height*(iy+.5)/8);
              const i=(y*c.width+x)*4;
              const [r,g,b,a]=pixels.slice(i,i+4);
              if(a<=200)continue;
              opaque++;
              // Every scheme intentionally paints the ocean cyan/blue, but
              // country polygons have cream, gold, ochre or green pigmentation.
              const colouredLand=requestedMode==='mine'
                ?(r>130&&r>b*1.045&&r>g*.92)||(g>125&&g>b*1.06&&g>r*1.05)
                :(r>130&&r>b*1.04&&r>g*.91);
              if(colouredLand)land++;else water++;
              if(sample.length<8)sample.push([r,g,b,a]);
            }
            return {opaque,land,water,source:c.dataset.renderSource,
              ready:c.dataset.mapReady,size:[c.width,c.height],sample};
          },mode);
          assert.equal(atlasProbe.ready,'true',
            label+' '+mode+' atlas was not fully painted: '+JSON.stringify(atlasProbe));
          assert.equal(atlasProbe.source,'country-geometry',
            label+' '+mode+' atlas did not use real country geometry: '+JSON.stringify(atlasProbe));
          assert.ok(atlasProbe.opaque>=20&&atlasProbe.land>=4,
            label+' '+mode+' atlas must contain visible painted land, not blue ocean alone: '+JSON.stringify(atlasProbe));
          if(locatorDeadlineReached){
            console.warn('[atlas delayed painted state]',label,mode,
              JSON.stringify({ready:atlasProbe.ready,source:atlasProbe.source,
                opaque:atlasProbe.opaque,land:atlasProbe.land,water:atlasProbe.water}));
          }
        }catch(error){
          // Preserve a factual diagnostic, never turn an unpainted map into a pass.
          const diagnostic=await page.evaluate(requestedMode=>{
            const c=document.getElementById('atlas-canvas');
            const screen=document.getElementById('world-screen');
            const buttons=[...document.querySelectorAll('#globe-mode [data-globe-mode]')];
            const data={requestedMode,globeMode:typeof globeMode!=='undefined'?globeMode:null,
              ready:c?.dataset.mapReady||null,size:c?[c.width,c.height]:null,
              currentPerspective:screen?.dataset.mapPerspective||null,
              activeScreen:!!screen?.classList.contains('active'),
              activeButtons:buttons.filter(b=>b.classList.contains('active')).map(b=>b.dataset.globeMode),
              geometryCount:typeof WORLD_COUNTRIES!=='undefined'?WORLD_COUNTRIES.length:null,
              mapSource:c?.dataset.renderSource||null};
            try{
              if(c&&c.width>0&&c.height>0){
                const ctx=c.getContext('2d');
                const d=ctx.getImageData(0,0,c.width,c.height).data;
                const points=[];
                for(const [fx,fy] of [[.25,.25],[.5,.25],[.75,.25],[.25,.5],[.5,.5],[.75,.5],[.5,.75]]){
                  const i=(Math.floor(c.height*fy)*c.width+Math.floor(c.width*fx))*4;
                  points.push([...d.slice(i,i+4)]);
                }
                data.pixels=points;
              }
            }catch(e){data.readbackError=String(e)}
            return data;
          },mode).catch(e=>({diagnosticError:String(e)}));
          fs.writeFileSync(path.join(out,label+'-'+mode+'-atlas-timeout.json'),
            JSON.stringify({diagnostic,error:String(error),pageErrors:errors,crashes,navigation},null,2));
          console.error('[atlas pixel timeout]',label,mode,JSON.stringify(diagnostic));
          try{await page.screenshot({path:path.join(out,label+'-'+mode+'-atlas-timeout.png'),timeout:3000})}catch(_){}
          throw error;
        }
      }
      // A WebKit failure has shown the mode control disappearing AFTER
      // a successful atlas pixel check. Never hide that with a 30s locator
      // timeout: capture the page lifecycle and exact browser DOM state.
      const modeState=await page.evaluate(requested=>{
        const buttons=[...document.querySelectorAll('#globe-mode [data-globe-mode]')];
        const screen=document.getElementById('world-screen');
        const atlas=document.getElementById('atlas-canvas');
        const b=buttons.find(x=>x.dataset.globeMode===requested);
        return {exists:!!b,active:!!b?.classList.contains('active'),
          modes:buttons.map(x=>({value:x.dataset.globeMode,active:x.classList.contains('active')})),
          screenExists:!!screen,screenActive:!!screen?.classList.contains('active'),
          perspective:screen?.dataset.mapPerspective||null,
          atlasReady:atlas?.dataset.mapReady||null,
          bodyNodes:document.body?.children.length||0,
          url:location.href,readyState:document.readyState};
      },mode).catch(error=>({evaluationError:String(error)}));
      if(!modeState.active){
        try{await page.screenshot({path:path.join(out,label+'-'+mode+'-FAILED.png'),timeout:3000})}catch(_){}
        fs.writeFileSync(path.join(out,label+'-'+mode+'-FAILED.json'),
          JSON.stringify({modeState,errors,navigation,crashes},null,2));
      }
      assert.equal(modeState.active,true,label+' '+mode+' mode did not activate: '+
        JSON.stringify({modeState,errors,navigation,crashes}));
      if(viewport.width>viewport.height&&viewport.height<=649&&mode!=='classic'){
        const rects=await page.evaluate(()=>{
          const rect=q=>{const r=document.querySelector(q)?.getBoundingClientRect();
            return r?{left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}:null};
          const legend=document.querySelector('#globe-legend');
          return {atlas:rect('#atlas-canvas'),card:rect('#globe-status'),
            actions:rect('#world-screen .globe-actions'),
            legend:legend&&getComputedStyle(legend).display!=='none'?rect('#globe-legend'):null};
        });
        assert.ok(rects.atlas&&rects.card,label+' missing landscape atlas/card');
        assert.ok(rects.atlas.width>viewport.width*.45&&rects.atlas.height>viewport.height*.52,
          label+' landscape atlas still too small: '+JSON.stringify(rects));
        assert.ok(apart(rects.atlas,rects.card,6),
          label+' landscape atlas overlaps country card: '+JSON.stringify(rects));
        if(mode==='mine'&&rects.legend){
          assert.ok(apart(rects.atlas,rects.legend,4),
            label+' Mine legend covers the map: '+JSON.stringify(rects));
          assert.ok(apart(rects.card,rects.legend,3)&&apart(rects.actions,rects.legend,3),
            label+' Mine legend covers country information or bottom actions: '+JSON.stringify(rects));
        }
      }
      await page.screenshot({path:path.join(out,label+'-'+mode+'.png'),fullPage:true});
    }
    fs.writeFileSync(path.join(out,label+'.json'),JSON.stringify(metrics,null,2));
    assert.deepEqual(errors,[],label+' page errors: '+errors.join('\n'));
    await ctx.close();
  }finally{await browser.close()}
}

(async()=>{
  const {s,url}=await server();globalThis.__url=url;
  try{
    const rendererSource=fs.readFileSync(path.join(root,'globe-v25-renderer.js'),'utf8');
    for(const token of ["'Europa':'#316FE0'","'Asia':'#E6B544'","'Afrika':'#E87455'","'Nord-Amerika':'#4DAD60'","'Sør-Amerika':'#319F58'"]){
      assert.ok(rendererSource.includes(token),'locked natural-atlas base drift: '+token);
    }
    assert.ok(rendererSource.includes('paintPolarLand(ctx,w,h,s);'),'locked globe polar treatment missing');
    assert.ok(rendererSource.includes('paintStoryBiomes(ctx,w,h,s);'),'locked globe biome relief missing');
    assert.ok(rendererSource.includes('paintAtlasTexture(ctx,w,h,s);'),'locked globe painterly land texture missing');
    assert.ok(rendererSource.includes("['desert',14,25,.220]"),'Sahara biome lost locked atlas scale');
    assert.ok(rendererSource.includes("type==='mountains'?1.38"),'storybook relief scale drifted down');
    assert.ok(rendererSource.includes("const borderAlpha=globeZoom>2.5?.48:globeZoom>1.65?.34:.22"),'political borders became visually dominant again');
    assert.equal(rendererSource.includes("const sparks=[[-.95,-.70"),false,'legacy target-ring/spark marker must stay removed');
    await assertProfileFoxSelection(chromium);
    // Test the largest requested learning surface first to catch a layout
    // regression quickly before the slower iPhone Safari render matrix.
    await capture(webkit,'webkit-ipad-landscape',{width:1180,height:820});
    await capture(chromium,'chromium-iphone',{width:390,height:844});
    await capture(webkit,'webkit-iphone',{width:390,height:844});
    await capture(webkit,'webkit-iphone-embedded',{width:390,height:610});
    await capture(webkit,'webkit-iphone-landscape',{width:844,height:390});
    await capture(webkit,'webkit-ipad',{width:820,height:1180});
    await capture(webkit,'webkit-desktop-landscape',{width:1525,height:864});
    console.log('ok - Prompt 18 globe visual evidence captured');
  }finally{s.close()}
})().catch(err=>{console.error(err);process.exit(1)});
