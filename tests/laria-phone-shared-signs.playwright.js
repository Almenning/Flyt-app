'use strict';
const assert=require('node:assert/strict');
const {mkdir}=require('node:fs/promises');
const {join}=require('node:path');
const {chromium,webkit}=require('playwright');
const openHomeSubject=require('./helpers/laria-home-open-subject.cjs');
const base=process.env.QA_URL||'http://127.0.0.1:8765/laer-litt-mer/?app=laria';
const out=process.env.LARIA_PHONE_SIGN_SHOTS;
const worlds=[
 ['norwegian','#eggenipa-world .eg-hero','eg',['words','find','reading']],
 ['math','#tallvika-world .tv-scene','tv',['multiply','fraction','table','shop','clock']],
 ['english','#kinnaklova-world .ki-stage','ki',['words','sentences','reading','picture-hunt','word-hunt']],
 ['geography','#laria-geography-world .gv-scene','gv',['globe','flag-hunt','capital-hunt']]
];
const seed={version:7,progressSchemaVersion:3,profile:{grade:2,onboarded:true,name:'Test',avatar:'girl',setupVersion:2,tallvikaTroll:'lillesoster'},mastery:{},mistakes:{},skillMastery:{},skillMistakes:{},skillLastSeen:{},masteryEvidence:{},skillEvidence:{},preferences:{sound:false,autoRead:false},lastMilestone:null,recentCountryWin:null,lastActivity:null,journey:{nodes:{},gradeWins:{},viewGrades:{}},answerLog:[],sessionLog:[],activeSession:null};
async function run(browser,engine,viewport){
 const context=await browser.newContext({viewport,isMobile:true,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'});
 try{
  await context.addInitScript(s=>{if(!localStorage.getItem('laerlittmer-v2'))localStorage.setItem('laerlittmer-v2',JSON.stringify(s));},seed);
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://raw.githubusercontent.com/**',r=>r.abort());
  await page.route('https://api.worldbank.org/**',r=>r.abort());
  for(const [subject,scene,action,expected] of worlds){
   await page.goto(base,{waitUntil:'domcontentloaded',timeout:70000});
   await openHomeSubject(page,subject,{keyboard:true});
   const rail=page.locator(scene+' > nav.laria-scene-navigation[data-laria-premium-sign-art="ready"]');
   await rail.waitFor({state:'visible',timeout:25000});
   if(subject==='geography')await page.locator('.gv-landscape').evaluate(img=>img.decode());
   const terrain=await rail.evaluate(nav=>[getComputedStyle(nav,'::before').clipPath,getComputedStyle(nav,'::after').backgroundImage]);
   assert.match(terrain[0],/^polygon\(/);assert.match(terrain[1],/^radial-gradient\(/);
   const buttons=await rail.locator('button.laria-premium-sign:visible').evaluateAll((nodes,key)=>nodes.map(el=>{
    const face=el.querySelector('.laria-premium-sign-face'),label=face.querySelector('b'),r=el.getBoundingClientRect(),l=label.getBoundingClientRect();
    const target=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
    const range=document.createRange();range.selectNodeContents(label);
    const t=range.getBoundingClientRect();
    return {id:el.dataset[key],width:r.width,height:r.height,right:r.right,top:r.top,bottom:r.bottom,left:r.left,hit:el===target||el.contains(target),
      label:label.textContent,textFits:t.width<=l.width+1&&t.height<=l.height+1,
      verifiedFace:getComputedStyle(face).backgroundImage.startsWith('url("data:image/png;'),
      motif:face.querySelector('.laria-enamel')?.innerHTML,accessible:!!el.getAttribute('aria-label')};
   }),action);
   const tag=engine+'-'+viewport.width+'x'+viewport.height+'-'+subject;
   assert.deepEqual(buttons.map(b=>b.id),expected,tag+' changed routes');
   assert.equal(new Set(buttons.map(b=>b.motif).filter(Boolean)).size,expected.length,tag+' missing distinct motifs');
   for(const {motif,...b} of buttons)assert.ok(b.hit&&b.verifiedFace&&b.textFits&&b.accessible&&b.width>=44&&b.height>=44&&b.left>=0&&b.right<=viewport.width+1&&b.top>=0&&b.bottom<=viewport.height+1,tag+' '+JSON.stringify(b));
   if(out){await mkdir(out,{recursive:true});await page.screenshot({path:join(out,tag+'.png'),animations:'disabled'});}
   console.log(tag,buttons.map(b=>b.label).join(' / '));
  }
  assert.deepEqual(errors,[]);
 }finally{await context.close()}
}
(async()=>{
 for(const [engine,type] of [['chromium',chromium],['webkit',webkit]].filter(([name])=>!process.env.LARIA_PHONE_SIGN_ENGINE||name===process.env.LARIA_PHONE_SIGN_ENGINE)){
  const browser=await type.launch({headless:true,args:engine==='chromium'?['--no-sandbox']:[]});
  try{for(const viewport of [{width:390,height:660},{width:740,height:323}])await run(browser,engine,viewport)}
  finally{await browser.close()}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
