'use strict';

const assert = require('node:assert/strict');
const {createServer} = require('node:http');
const {readFile, mkdir, writeFile} = require('node:fs/promises');
const path = require('node:path');
const {chromium, webkit} = require('playwright');
const openSubject = require('./helpers/laria-home-open-subject.cjs');

const dir = path.resolve(__dirname, '..');
const output = process.env.FIND_WORDS_SCREENSHOTS || '/tmp/laria-find-words-direct';
const app = '/laer-litt-mer/?app=laria';
const selector = '#laria-bildejakt-pilot[open]';
const mime = {html:'text/html', js:'text/javascript', css:'text/css', json:'application/json',
  svg:'image/svg+xml', webp:'image/webp', png:'image/png', jpg:'image/jpeg', avif:'image/avif'};
const seed = {
  version:7, progressSchemaVersion:3,
  profile:{grade:2,onboarded:true,name:'Spilltest',avatar:'girl',setupVersion:2},
  mastery:{}, mistakes:{}, skillMastery:{}, skillMistakes:{}, skillLastSeen:{},
  masteryEvidence:{}, skillEvidence:{}, preferences:{sound:false,autoRead:false},
  journey:{nodes:{},gradeWins:{},viewGrades:{}}, answerLog:[], sessionLog:[], activeSession:null
};
const matrix = [[320,568],[390,660],[390,844],[667,375],[740,323],[820,1180],[1180,820],[1440,900]];
const scenes = ['putehytta','bursdag','gaard'];
const firstWord = {nb:['bear','cake','hen'],en:['book','cake','bucket']};

function serve(){
  return new Promise((resolve,reject)=>{
    const server=createServer(async(req,res)=>{
      try{
        let pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
        if(pathname.endsWith('/'))pathname+='index.html';
        const file=path.resolve(dir,'.'+pathname);
        if(!file.startsWith(dir+path.sep))throw new Error('outside test server');
        const bytes=await readFile(file);
        res.writeHead(200,{'Content-Type':mime[path.extname(file).slice(1)]||'application/octet-stream',
          'Cache-Control':'no-store'});
        res.end(bytes);
      }catch{res.writeHead(404);res.end();}
    });
    server.once('error',reject);
    server.listen(0,'127.0.0.1',()=>resolve({server,url:'http://127.0.0.1:'+server.address().port}));
  });
}

async function setup(browser,url,width,height,trial){
  const context=await browser.newContext({viewport:{width,height},hasTouch:true,
    isMobile:width<768||height<500,deviceScaleFactor:1,reducedMotion:'reduce',serviceWorkers:'block'});
  const page=await context.newPage();page.setDefaultTimeout(13000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://**/*',r=>r.abort());
  await page.addInitScript(profile=>{
    if(!localStorage.getItem('laerlittmer-v2'))localStorage.setItem('laerlittmer-v2',JSON.stringify(profile));
    window.__trialSpeech=[];
    // Check delivery to the browser API; output audio is a physical-device check.
    Object.defineProperties(window,{
      speechSynthesis:{configurable:true,value:{
        speak:u=>window.__trialSpeech.push({text:u.text,lang:u.lang}),
        getVoices:()=>[],cancel:()=>{}
      }},
      SpeechSynthesisUtterance:{configurable:true,value:class {constructor(text){this.text=text}}}
    });
  },{...seed,preferences:{...seed.preferences,sound:width===820}});
  await page.goto(url+app+(trial?'':'&bildejakt=classic'),{waitUntil:'domcontentloaded'});
  return {context,page,errors};
}
const by = (id,value)=>'.bjp-'+id+'[data-'+(id==='word'?'read':'obj')+'="'+value+'"]';
function hit(page,loc,width){return width===1440 ? loc.click() : loc.tap()}

async function playsVisibleRound(page,label,lang,first,record){
  const game=page.locator(selector);
  await game.locator('.bjp-photo').evaluate(im=>im.decode());
  await game.locator(by('word',first)).focus();
  // Tap exactly where the object is *before* choosing a word. It must not count.
  const dormant=await game.locator(by('spot',first)).boundingBox();
  assert.ok(dormant,label+': missing target');
  await page.touchscreen.tap(dormant.x+dormant.width/2,dormant.y+dormant.height/2);
  assert.equal(await game.locator('.bjp-meter').getAttribute('aria-valuenow'),'0',label+' tap without word counts');
  assert.equal(await game.locator('.bjp-word').count(),6,label+' six visible words');
  assert.equal(await game.locator('.bjp-meter').getAttribute('aria-valuemax'),'6');
  await hit(page,game.locator(by('word',first)),page.viewportSize().width);
  assert.equal(await game.locator(by('word',first)).getAttribute('aria-pressed'),'true');
  const chosenText=await game.locator(by('word',first)+' span').textContent();
  assert.deepEqual(await page.evaluate(()=>window.__trialSpeech.at(-1)),{text:chosenText,lang:lang==='en'?'en-GB':'nb-NO'});
  const boxes=await game.evaluate(el=>{
    const measure=node=>{
      const b=node.getBoundingClientRect();
      const h=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2);
      return {id:node.dataset.read||node.dataset.obj||node.className,w:b.width,h:b.height,
        x:b.left,y:b.top,right:b.right,bottom:b.bottom,hit:node===h||node.contains(h)};
    };
    return {width:innerWidth,height:innerHeight,client:el.clientHeight,scroll:el.scrollHeight,
      photo:measure(el.querySelector('.bjp-photo')),points:[...el.querySelectorAll('.bjp-word,.bjp-spot')].map(measure)};
  });
  if(record){
    await mkdir(output,{recursive:true});
    await page.screenshot({path:path.join(output,label+'.png'),animations:'disabled'});
    await writeFile(path.join(output,label+'.json'),JSON.stringify(boxes,null,2)+'\n');
  }
  assert.ok(boxes.scroll<=boxes.client+1,label+': game requires vertical scrolling');
  assert.ok(boxes.photo.x>=0&&boxes.photo.y>=0&&boxes.photo.right<=boxes.width+1&&boxes.photo.bottom<=boxes.height+1,
    label+': image clipped');
  for(const t of boxes.points)assert.ok(t.w>=44&&t.h>=44&&t.hit&&t.x>=0&&t.y>=0&&t.right<=boxes.width+1&&t.bottom<=boxes.height+1,
    label+': target unavailable at center or below 44 CSS px: '+JSON.stringify(t));
  const spots=boxes.points.slice(6);
  for(let a=0;a<spots.length;a++)for(let b=a+1;b<spots.length;b++){
    const first=spots[a],next=spots[b];
    assert.ok(Math.min(first.right,next.right)-Math.max(first.x,next.x)<=.25 ||
      Math.min(first.bottom,next.bottom)-Math.max(first.y,next.y)<=.25,
      label+': hit areas overlap: '+first.id+' and '+next.id);
  }
}

async function trial(browser,url,name,width,height,lang){
  const {context,page,errors}=await setup(browser,url,width,height,true);
  const phone=width<768||height<950;
  try{
    await openSubject(page,lang==='nb'?'norwegian':'english');
    const entry=page.locator(lang==='nb'?'[data-eg=find]:visible':'.ki-stage [data-ki=picture-hunt]:visible');
    if(lang==='en'){
      const grid=page.locator('.ki-stage [data-ki=word-hunt]:visible');
      await grid.waitFor({state:'visible'});
      assert.equal(await grid.count(),1,name+': missing the dedicated Word Hunt sign');
      await hit(page,grid,width);
      const wordHunt=page.locator('#english-word-hunt-overlay[open]');
      await wordHunt.locator('.word-hunt-shell .word-hunt-board-card .ewg-grid').waitFor();
      assert.equal(await wordHunt.locator('.word-hunt-cell').count(),25);
      assert.equal(await page.locator(selector).count(),0);
      const checks=async()=>{
        const sizes=await wordHunt.evaluate(el=>({
          height:el.clientHeight,scroll:el.scrollHeight,
          items:[...el.querySelectorAll('button:not([hidden])')].filter(b=>b.getClientRects().length).map(b=>{
            const r=b.getBoundingClientRect();
            return {w:r.width,h:r.height,y:r.top,bottom:r.bottom,hit:b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))};
          })
        }));
        assert.ok(sizes.scroll<=sizes.height+2,JSON.stringify({height:sizes.height,scroll:sizes.scroll}));
        for(const b of sizes.items)assert.ok(b.w>=43.8&&b.h>=43.8&&b.y>=-1&&b.bottom<=sizes.height+1&&b.hit,JSON.stringify(b));
      };
      const clickCell=async(r,c)=>hit(page,wordHunt.locator('[data-r="'+r+'"][data-c="'+c+'"]'),width);
      for(const name of ['cat','dog','sun','fish']){
        const {GRIDS,locate}=require('../laer-litt-mer/english-word-games-v1.js');
        const line=locate(GRIDS[0],name);
        await clickCell(...line[0]);await clickCell(...line.at(-1));
      }
      assert.equal(await wordHunt.locator('.ewg-count').textContent(),'4 av 4');
      await checks();
      await wordHunt.locator('.ewg-back').click();
      await hit(page,grid,width);
      assert.equal(await wordHunt.locator('.ewg-count').textContent(),'4 av 4');
      await wordHunt.locator('.ewg-back').click();
    }
    const game=page.locator(selector);
    await hit(page,entry,width);
    await game.locator('.bjp-art').waitFor();
    assert.equal(await game.locator('.bjp-card').count(),0,name+': child reached a menu instead of playing');
    for(let i=0;i<scenes.length;i++){
      const id=scenes[i];
      if(i){
        await game.locator('[data-act=scenes]').click();
        await game.locator('[data-scene='+id+']').click();
      }
      const label=name+'-'+lang+'-'+id;
      const first=firstWord[lang][i];
      await playsVisibleRound(page,label,lang,first,true);
      await game.locator('[data-act=hint]').click();
      assert.match(await game.locator('.bjp-say').textContent(),/Se /);
      assert.ok(await game.evaluate(el=>el.scrollHeight<=el.clientHeight+1),label+': hint requires vertical scrolling');
      const other=await game.locator('.bjp-spot:not([data-accept='+first+'])').first().boundingBox();
      await page.touchscreen.tap(other.x+other.width/2,other.y+other.height/2);
      assert.equal(await game.locator('.bjp-meter').getAttribute('aria-valuenow'),'0',label+' wrong item counts');
      if(id==='putehytta'){
        assert.equal(await game.locator(by('word','book')+' span').textContent(),
          lang==='en'?'open book':'åpen bok','The clue must distinguish the book on the carpet from books on the shelf');
      }
      if(id==='putehytta'&&width===740){
        // Model a WebKit compatibility click retargeted from the raw release
        // on a different spot to the currently selected, correct button.
        await game.locator(by('spot',first)).evaluate((spot,point)=>{
          const doc=spot.ownerDocument, raw=doc.elementFromPoint(point.x,point.y);
          if(!raw||spot.contains(raw))throw new Error('Invalid raw release fixture');
          raw.dispatchEvent(new PointerEvent('pointerup',{...point,pointerType:'touch',
            button:0,isPrimary:true,bubbles:true}));
          spot.dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1}));
        },{clientX:other.x+other.width/2,clientY:other.y+other.height/2,
          x:other.x+other.width/2,y:other.y+other.height/2});
        assert.equal(await game.locator('.bjp-meter').getAttribute('aria-valuenow'),'0',
          label+': retargeted click counted a different raw touch as correct');
      }
      await hit(page,game.locator(by('spot',first)),width);
      assert.equal(await game.locator('.bjp-meter').getAttribute('aria-valuenow'),'1');
      if(i===0){
        await game.locator('[data-act=scenes]').click();
        await game.locator('[data-act=back]').click();
        assert.equal(await game.locator('.bjp-meter').getAttribute('aria-valuenow'),'1');
        if(phone||width!==1440){
          await page.setViewportSize({width:height,height:width});
          assert.equal(await game.locator('.bjp-meter').getAttribute('aria-valuenow'),'1');
          await page.setViewportSize({width,height});
        }
        await game.locator('[data-act=back]').click();
        await game.waitFor({state:'hidden'});
        await hit(page,entry,width);
        assert.equal(await game.locator('.bjp-meter').getAttribute('aria-valuenow'),'1',label+' progress lost returning from subject');
      }
      const remaining=await game.locator('.bjp-word:not(.is-found)').evaluateAll(list=>list.map(b=>b.dataset.read));
      for(const word of remaining){
        await hit(page,game.locator(by('word',word)),width);
        if(word==='lamp'&&id==='putehytta'){
          // Tap the visible woven lamp, not the author's invisible target center.
          const photo=await game.locator('.bjp-photo').boundingBox();
          await page.touchscreen.tap(photo.x+photo.width*.245,photo.y+photo.height*.044);
          assert.ok(await game.locator(by('word',word)).evaluate(b=>b.classList.contains('is-found')),
            label+': tapping the drawn lamp does not count');
        }else await hit(page,game.locator(by('spot',word)),width);
      }
      assert.equal(await game.locator('.bjp-meter').getAttribute('aria-valuenow'),'6',label+': last target did not finish the round');
      const finale=game.locator('.bjp-art .bjp-finale');
      const next=finale.getByRole('button',{name:lang==='en'?'Next round':'Neste runde',exact:true});
      await next.waitFor();
      const line=lang==='en'?'You did it! You found all six words.':'Du klarte det! Du fant alle seks ordene.';
      assert.equal(await finale.getByRole('status').textContent(),line);
      const actor=finale.locator('.bjp-actor img');
      await actor.evaluate(img=>img.decode());
      assert.ok((await actor.boundingBox()).height>=130,label+': the chosen troll must be prominently sized');
      const screen=await game.evaluate(el=>({height:el.clientHeight,scroll:el.scrollHeight}));
      const hitBox=await next.boundingBox(),artBox=await game.locator('.bjp-art').boundingBox();
      assert.ok(screen.scroll<=screen.height+1,label+': completion requires vertical scrolling');
      assert.ok(hitBox.height>=44&&hitBox.y+hitBox.height<=Math.min(screen.height,artBox.y+artBox.height)+1,label+': the next button is clipped');
      assert.equal(await game.locator('.bjp-meter').getAttribute('aria-valuenow'),'6');
      const speech=await page.evaluate(()=>window.__trialSpeech);
      assert.equal(speech.some(call=>call.text===line&&call.lang===(lang==='en'?'en-GB':'nb-NO')),width===820,
        label+': celebration speech should obey the profile sound setting and language');
      if(i===0)await page.screenshot({path:path.join(output,label+'-complete.png')});
      await hit(page,next,width);
      assert.equal(await finale.isVisible(),false);
      assert.match(await game.locator('.bjp-round').textContent(),/Runde 2/);
      assert.ok(!(await game.locator('.bjp-word.is-found').count()));
      if(i===scenes.length-1){
        // Distinct #2 and #3 content on the actual farm entry, not in an isolated module.
        for(let round=2;round<=3;round++){
          const terms=await game.locator('.bjp-word').evaluateAll(list=>list.map(b=>b.dataset.read));
          assert.equal(new Set(terms).size,6);
          for(const word of terms){
            await hit(page,game.locator(by('word',word)),width);
            await hit(page,game.locator(by('spot',word)),width);
          }
          assert.equal(await game.locator('.bjp-meter').getAttribute('aria-valuenow'),'6');
          const actionLabel=lang==='en'?(round===3?'Next picture':'Next round'):(round===3?'Neste bilde':'Neste runde');
          await hit(page,game.getByRole('button',{name:actionLabel,exact:true}),width);
        }
        assert.match(await game.locator('.bjp-kicker').innerText(),/putehytta/i);
        assert.equal(await game.locator('.bjp-meter').getAttribute('aria-valuenow'),'0');
      }
    }
    assert.deepEqual(errors,[],name+' '+lang+' runtime errors');
    console.log('PASS direct game',name,lang);
  }finally{await context.close()}
}
async function paintedWindow(browser,url,width,height,lang){
  const {context,page,errors}=await setup(browser,url,width,height,true);
  try{
    const storage='laria-bildejakt-pilot-v1';
    await page.evaluate(({storage,lang})=>localStorage.setItem(storage,JSON.stringify({
      version:4,nb:{},en:{},recent:{[lang]:'putehytta'},
      [lang]:{putehytta:{r:2,found:[],done:[true,true,false]}}
    })),{storage,lang});
    const enter=async()=>{
      await openSubject(page,lang==='nb'?'norwegian':'english');
      await hit(page,page.locator(lang==='nb'?'[data-eg=find]:visible':'.ki-stage [data-ki=picture-hunt]:visible'),width);
    };
    await enter();
    const game=page.locator(selector),photo=game.locator('.bjp-photo');
    const meter=()=>game.locator('.bjp-meter').getAttribute('aria-valuenow');
    const coordinate=async(x,y)=>{const b=await photo.boundingBox();return {x:b.x+b.width*x,y:b.y+b.height*y}};
    await photo.evaluate(img=>img.decode());
    const word=game.locator(by('word','window')),spot=game.locator(by('spot','window'));
    await hit(page,word,width);
    const curtain=await coordinate(.953,.300);
    await page.touchscreen.tap(curtain.x,curtain.y);
    assert.equal(await meter(),'0','Curtain tap was credited as window');
    const glass=await coordinate(.83,.15);
    const activeSpot=await spot.evaluate((b,p)=>b.contains(document.elementFromPoint(p.x,p.y)),glass);
    assert.ok(activeSpot,'Painted window could not be hit');
    await spot.evaluate((b,p)=>{
      const raw={bubbles:true,pointerType:'touch',isPrimary:true,pointerId:41,
        clientX:p.x,clientY:p.y};
      b.dispatchEvent(new PointerEvent('pointerdown',raw));
      b.dispatchEvent(new PointerEvent('pointercancel',raw));
    },glass);
    assert.equal(await meter(),'0','Canceled touch was credited');
    if(width===820){
      await spot.focus();
      await page.keyboard.press('Enter');
      assert.equal(await game.locator('.bjp-word:not(.is-found)').first().evaluate(b=>document.activeElement===b),true,
        'Keyboard focus did not return to the word list');
    }else await page.touchscreen.tap(glass.x,glass.y);
    assert.equal(await meter(),'1');
    await page.reload({waitUntil:'domcontentloaded'});
    await enter();
    assert.equal(await meter(),'1','Real match was lost after reload');
    assert.equal(await game.locator(by('word','window')+'.is-found').count(),1);
    assert.deepEqual(errors,[]);
    console.log('PASS painted window, curtain, touch cancel and reload',width,height,lang);
  }finally{await context.close()}
}
async function classicFallback(browser,url){
  const {context,page}=await setup(browser,url,390,660,false);
  try{
    await openSubject(page,'english');
    await page.locator('.ki-stage [data-ki=word-games]:visible').waitFor();
    assert.equal(await page.locator('.ki-stage [data-ki=picture-hunt]').count(),0);
    await page.locator('.ki-stage [data-ki=word-games]').tap();
    await page.locator('dialog[open] .ewg-back').waitFor();
    assert.equal(await page.locator(selector).count(),0);
  }finally{await context.close()}
}

(async()=>{
  const {server,url}=await serve();
  const requested=process.env.FIND_WORDS_DIRECT_BROWSER;
  try{
    for(const [name,engine] of [['webkit',webkit],['chromium',chromium]]){
      if(requested&&requested!==name)continue;
      const executablePath=engine===chromium?process.env.LARIA_CHROMIUM_PATH:undefined;
      const browser=await engine.launch({headless:true,executablePath});
      try{
        await classicFallback(browser,url);
        const cases=process.env.FIND_WORDS_DIRECT_SIZE
          ?matrix.filter(([w,h])=>w+'x'+h===process.env.FIND_WORDS_DIRECT_SIZE)
          :matrix;
        assert.ok(cases.length,'empty viewport matrix');
        for(const [w,h] of cases){
          const viewport=name+'-'+w+'x'+h;
          for(const lang of ['nb','en']){
            await trial(browser,url,viewport,w,h,lang);
            if((w===740&&h===323)||(w===820&&h===1180))await paintedWindow(browser,url,w,h,lang);
          }
          if(!['390x660','390x844','1180x820'].includes(w+'x'+h))continue;
          for(const scene of scenes){
            const [nb,en]=await Promise.all(['nb','en'].map(async lang=>
              JSON.parse(await readFile(path.join(output,viewport+'-'+lang+'-'+scene+'.json'),'utf8'))));
            const rect=({x,y,w,h})=>[x,y,w,h];
            const near=(a,b,label)=>assert.ok(a.every((v,i)=>Math.abs(v-b[i])<=1),label+' '+JSON.stringify({nb:a,en:b}));
            near(rect(nb.photo),rect(en.photo),viewport+' '+scene+' same picture area');
            assert.equal(nb.points.length,12);
            assert.equal(en.points.length,12);
            for(let i=6;i<12;i++)near(rect(nb.points[i]),rect(en.points[i]),viewport+' '+scene+' same word slot '+i);
          }
          console.log('PASS same-scene geometry in Norwegian and English',viewport);
        }
      }finally{await browser.close()}
    }
  }finally{await new Promise(resolve=>server.close(resolve))}
})().catch(e=>{console.error(e);process.exitCode=1});
