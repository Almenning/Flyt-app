'use strict';

const assert=require('node:assert/strict');
const {mkdir}=require('node:fs/promises');
const {chromium,webkit}=require('playwright');
const url=process.env.QA_URL||'http://127.0.0.1:8765/laer-litt-mer/?app=laria';
const out=process.env.MIDDLE_YEARS_SHOTS;
const activities=[
  ['norwegian','reading','#eggenipa-world',':is(.eg-scene-reading,.eg-portal[data-eg="reading"])'],
  ['english','words','#kinnaklova-world',':is(.ki-painted-words,.ki-card[data-ki="words"])'],
  ['english','reading','#kinnaklova-world',':is(.ki-painted-reading,.ki-card[data-ki="reading"],[data-ki="reading"])']
];
async function inspect(browser,engine,viewport,grade){
  const ctx=await browser.newContext({viewport,isMobile:viewport.width<500,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'});
  await ctx.route(u=>u.origin!==new URL(url).origin,route=>route.abort());
  await ctx.addInitScript(g=>{
    if(localStorage.getItem('laerlittmer-v2'))return;
    localStorage.setItem('laerlittmer-v2',JSON.stringify({version:7,progressSchemaVersion:3,
      profile:{name:'QA',grade:g,onboarded:true,avatar:'girl',tallvikaTroll:'lillesoster',setupVersion:2},
      preferences:{sound:false,autoRead:false}
    }));
  },grade);
  const page=await ctx.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(15000);
  try{
    await page.goto(url,{waitUntil:'domcontentloaded'});
    const home=page.locator('#home-screen.active');
    await home.waitFor();
    for(const [subject,module,root,action] of activities){
      await page.goto(url,{waitUntil:'domcontentloaded'});
      await home.locator('.bc14-subject[data-camp="subject-'+subject+'"]:visible').first().tap();
      await page.locator(root+':visible').locator(action+':visible').first().tap();
      const session=page.locator('#session-screen.active');
      await session.locator('.question').first().waitFor();
      const data=await page.evaluate(()=>({grade:currentGrade(),scope:sessionScope,items:sessionQuestions}));
      const first=data.items[0];
      assert.equal(data.grade,grade);
      assert.equal(data.scope.subject,subject);
      assert.equal(data.scope.module,module);
      assert.equal(data.items.length,5);
      assert.equal(first.gradeFocus,grade);
      assert.ok(data.items.filter(q=>q.gradeFocus===grade).length>=2,subject+' '+module+' should show real level-specific questions');
      assert.ok(data.items.every(q=>!q.gradeFocus||q.gradeFocus===grade));
      assert.equal(await session.locator('.learning-passage').first().getAttribute('lang'),first.passageLang);
      if(subject==='english'){
        const textBox=await session.locator('.task-level-copy').boundingBox();
        const actorBox=await session.locator('.task-level-story .task-troll-companion').boundingBox();
        assert.ok(textBox&&actorBox&&textBox.x+textBox.width<=actorBox.x,subject+' actor obscures clue or prompt');
      }
      if(out)await page.screenshot({path:out+'/'+engine+'-'+viewport.width+'x'+viewport.height+'-'+grade+'-'+subject+'-'+module+'.jpg',type:'jpeg',quality:84,animations:'disabled'});
      const wrong=first.options.find(x=>x!==first.answer);
      await session.getByRole('button',{name:wrong,exact:true}).tap();
      assert.ok((await session.locator('#feedback-copy').textContent()).includes(first.learningFeedback.retry));
      await session.locator('#next-question').tap();
      await session.locator('.question').first().waitFor();
      if(data.items[1].type==='learning-choice'){
        const second=data.items[1];
        await session.getByRole('button',{name:second.answer,exact:true}).tap();
        assert.equal(await session.locator('#feedback-title').textContent(),'Riktig!');
      }
      assert.deepEqual(errors,[]);
    }
    console.log('PASS middle-years actual routes '+engine+' '+viewport.width+'x'+viewport.height+' grade '+grade);
  }finally{await ctx.close();}
}
(async()=>{
 if(out)await mkdir(out,{recursive:true});
 for(const [engine,launcher] of [['webkit',webkit],['chromium',chromium]]){
  if(process.env.LEVEL_ENGINE&&process.env.LEVEL_ENGINE!==engine)continue;
  const executablePath=engine==='chromium'?process.env.LARIA_CHROMIUM_PATH:undefined;
  const browser=await launcher.launch(executablePath?{executablePath,args:['--no-sandbox','--disable-dev-shm-usage']}:{});
  try{
   for(const viewport of [{width:390,height:844},{width:1180,height:820}]){
    if(process.env.LEVEL_WIDTH&&String(viewport.width)!==process.env.LEVEL_WIDTH)continue;
    for(const grade of [3,4])await inspect(browser,engine,viewport,grade);
   }
  }finally{await browser.close()}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
