'use strict';
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const openHomeSubject=require('./helpers/laria-home-open-subject.cjs');
const url=process.env.QA_URL||'http://127.0.0.1:8765/laer-litt-mer/?app=laria';
const subjects={
  norwegian:['#eggenipa-world .eg-hero','.eg-companion-actor'],
  math:['#tallvika-world .tv-scene','.tv-actor'],
  english:['#kinnaklova-world .ki-stage','.ki-companion-actor'],
  geography:['#laria-geography-world .gv-scene','.gv-troll']
};
const chars={storesoster:.0552,lillesoster:.1009,lillebror:.1313};
const sizes=[[1440,900],[1180,820],[820,1180],[390,844],[844,390],[320,568],[667,375]];
const profile={
  grade:2,onboarded:true,name:'Eventyrer',avatar:'girl',setupVersion:2,tallvikaTroll:'storesoster'
};
const seed={
  version:7,progressSchemaVersion:3,profile,mastery:{},mistakes:{},skillMastery:{},skillMistakes:{},
  skillLastSeen:{},masteryEvidence:{},preferences:{sound:false,autoRead:false},
  journey:{nodes:{},gradeWins:{},viewGrades:{}},answerLog:[],sessionLog:[],activeSession:null
};

async function verify(engine,type,width,height){
  const custom=engine==='chromium'&&process.env.LARIA_CHROMIUM_PATH;
  const browser=await type.launch(custom?{
    executablePath:custom,args:['--no-sandbox','--no-zygote','--disable-gpu','--single-process']
  }:{});
  try{
    const page=await browser.newPage({viewport:{width,height},hasTouch:width<1400,serviceWorkers:'block',reducedMotion:'reduce'});
    const errors=[];page.on('pageerror',err=>errors.push(err.message));
    await page.route('**/*',route=>new URL(route.request().url()).origin===new URL(url).origin ? route.continue():route.abort());
    await page.addInitScript(s=>{if(!localStorage.getItem('laerlittmer-v2'))localStorage.setItem('laerlittmer-v2',JSON.stringify(s));},seed);
    await page.goto(url);
    const origins={};
    for(const [character,solePad] of Object.entries(chars)){
      await page.evaluate(id=>window.LARIA_TROLL_ACTOR.persistChoice(id),character);
      for(const [subject,[stage,selector]] of Object.entries(subjects)){
        const label=[engine,width+'×'+height,subject,character].join(' ');
        await openHomeSubject(page,subject);
        const actor=page.locator(stage+' '+selector+':visible');
        if(subject==='english')await page.waitForFunction(()=>window.LARIA_KINNAKLOVA?.ready?.());
        await actor.waitFor();
        assert.equal(await actor.count(),1,label+' must keep one live actor');
        const image=actor.locator('img[src$="'+character+'.webp"]');
        await image.evaluate(img=>img.decode());
        assert.match(await image.getAttribute('src'),/\/troll-b\/gangemagi-troll\//,label+' must keep approved troll art');
        const position=await actor.evaluate((el,{stage,solePad})=>{
          const scene=el.closest(stage),a=el.getBoundingClientRect(),i=el.querySelector('img').getBoundingClientRect();
          const s=scene.getBoundingClientRect(),style=getComputedStyle(el,'::before');
          const controls=[...scene.querySelectorAll('nav button,.laria-reference-heading,.ki-painted-hit,.tv-home-btn,.eg-home-btn,.gv-home-btn,.tv-sign,.gv-sign')]
            .filter(c=>{const b=c.getBoundingClientRect();return getComputedStyle(c).visibility==='visible'&&b.width&&b.height&&
              Math.min(b.right,a.right)-Math.max(b.left,a.left)>2&&Math.min(b.bottom,a.bottom)-Math.max(b.top,a.top)>2;});
          return {left:a.left,top:a.top,right:a.right,bottom:a.bottom,sceneHeight:s.height,
            sole:i.bottom-i.height*solePad-s.top,shadow:i.bottom-parseFloat(style.bottom)-s.top,
            overlap:controls.map(c=>c.textContent.trim())};
        },{stage,solePad});
        assert.deepEqual(position.overlap,[],label+' actor obscures scene controls');
        assert.ok(position.left>=-1&&position.top>=-1&&position.right<=width+1&&position.bottom<=height+1,label+' actor extends outside the viewport '+JSON.stringify(position));
        assert.ok(Math.abs(position.sole-position.shadow)<=2,label+' contact shadow must follow the visible feet');
        if(origins[subject]===undefined)origins[subject]=position.sole;
        assert.ok(Math.abs(origins[subject]-position.sole)<=4,label+' characters must stand on the same surface '+JSON.stringify(position));
        if(subject==='math'&&width<768&&width<height){
          assert.ok(position.sole/position.sceneHeight<.82,label+' portrait actor is still by the water instead of on the headland');
        }
        await page.evaluate(()=>setTab('home'));
        await page.locator('#home-screen.active').waitFor();
      }
    }
    assert.deepEqual(errors,[]);
    console.log('PASS subject ground:',engine,width,height,'four subjects × three characters');
  }finally{await browser.close()}
}

(async()=>{
  for(const [engine,type] of [['chromium',chromium],['webkit',webkit]]){
    if(process.env.LARIA_TROLL_ENGINE&&process.env.LARIA_TROLL_ENGINE!==engine)continue;
    for(const [w,h] of sizes){
      if(!process.env.LARIA_TROLL_VIEWPORT||process.env.LARIA_TROLL_VIEWPORT===w+'x'+h)await verify(engine,type,w,h);
    }
  }
})().catch(e=>{console.error(e);process.exitCode=1});
