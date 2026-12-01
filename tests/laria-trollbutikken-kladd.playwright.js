'use strict';
const assert = require('node:assert/strict');
const {chromium,webkit} = require('playwright');
const openHomeSubject = require('./helpers/laria-home-open-subject.cjs');

const url = process.env.QA_URL || 'http://127.0.0.1:9190/laer-litt-mer/?app=laria';
const profiles = [['ipad-wide',1180,820],['phone-portrait',390,844],['phone-short',568,320]];
async function verify(browser, engine, [name,width,height]) {
  const context = await browser.newContext({viewport:{width,height},hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(16000);
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    await context.addInitScript(() => localStorage.setItem('laerlittmer-v2',JSON.stringify({
      version:7,progressSchemaVersion:3,profile:{grade:2,onboarded:true,name:'Prøvebarn',avatar:'girl',tallvikaTroll:'storesoster',setupVersion:2},
      mastery:{},mistakes:{},skillMastery:{},skillMistakes:{},skillLastSeen:{},masteryEvidence:{},skillEvidence:{},preferences:{sound:false,autoRead:false},
      lastActivity:null,journey:{nodes:{},gradeWins:{},viewGrades:{},chapterProgress:{}},answerLog:[],sessionLog:[],activeSession:null
    })));
    await page.goto(url,{waitUntil:'domcontentloaded'});
    await openHomeSubject(page,'math',{keyboard:name==='phone-short'&&engine==='webkit'});
    const sign = page.locator('#tallvika-world [data-tv=shop]');
    if (name==='phone-short'&&engine==='webkit') await sign.press('Enter');
    else await sign.click();
    const shop = page.locator('#trollbutikken-screen.active');
    const action = (id, detail='') => shop.locator('[data-tb-action="'+id+'"]'+detail);
    const memo = shop.getByRole('button',{name:'Kladdelapp',exact:true});
    const confirm = shop.getByRole('button',{name:'Ta betalt',exact:true});
    const price = shop.getByLabel('Varene koster, hele kroner');
    const modal = shop.getByRole('dialog',{name:'Kladdelapp'});
    const paper = modal.locator('svg');
    const stroke = paper.locator('path');
    const close = modal.getByRole('button',{name:'Lukk kladdelappen'});
    const input = modal.getByLabel('Skriv på kladdelappen');
    const state = () => page.evaluate(() => localStorage.getItem('laria-trollbutikken-v1'));
    const noScrollHit = target => target.evaluate(element => {
      const r = element.getBoundingClientRect();
      return r.width >= 44 && r.height >= 44 && r.y >= 0 && r.bottom <= innerHeight+1 &&
        element.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)) &&
        document.querySelector('#trollbutikken-screen').scrollTop === 0;
    });
    const goods = async list => {
      for (const [id,n] of list) for(let k=0;k<n;k++) await action('add','[data-tb-id="'+id+'"]').click();
      await action('basket').click();
      await price.waitFor();
    };
    assert.equal(await memo.count(),0);
    await action('start').click();
    assert.equal(await memo.count(),0);
    await goods([['apple',3],['bread',2]]);
    assert.ok(await noScrollHit(memo),'scratch action is reachable before scroll');
    await action('keypad','[data-tb-key="3"]').click();
    const before = await state();
    await memo.tap();
    await modal.waitFor();
    assert.ok(await noScrollHit(close),'dialog exit reachable without scrolling');
    const showGoods = modal.getByRole('button',{name:'Varene',exact:true});
    await showGoods.click();
    assert.deepEqual(await modal.locator('#tb-scratch-context li').allTextContents(),['3 epler: 5 kr per stykk','2 brød: 10 kr per stykk']);
    assert.ok(await noScrollHit(close),'showing the unit prices keeps the exit visible');
    await showGoods.click();
    const b = await paper.boundingBox();
    if (engine === 'chromium') {
      const cdp = await context.newCDPSession(page);
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:b.x+28,y:b.y+38}]});
      await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:b.x+78,y:b.y+55}]});
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      await cdp.detach();
      assert.match(await stroke.first().getAttribute('d'),/L/,'finger drag adds a line');
    } else {
      await page.touchscreen.tap(b.x+28,b.y+38);
    }
    assert.equal(await stroke.count(),1,'one finger stroke');
    await page.mouse.move(b.x+28,b.y+62);
    await page.mouse.down();
    await page.mouse.move(b.x+85,b.y+93,{steps:4});
    await page.mouse.up();
    assert.equal(await stroke.count(),2);
    await modal.getByRole('button',{name:'Angre siste strek'}).click();
    assert.equal(await stroke.count(),1);
    if(process.env.TB_SCRATCH_SHOTS)await page.screenshot({path:process.env.TB_SCRATCH_SHOTS+'/'+engine+'-'+name+'-kladd.png'});
    await modal.getByRole('button',{name:'Skriv',exact:true}).click();
    await input.fill('5 + 5 + 5 = 15');
    assert.equal(await price.inputValue(),'3');
    assert.equal(await state(),before);
    await close.click();
    await modal.waitFor({state:'hidden'});
    assert.equal(await memo.evaluate(el=>el===document.activeElement),true);
    await memo.press('Enter');
    await modal.waitFor();
    assert.equal(await input.inputValue(),'5 + 5 + 5 = 15');
    await modal.getByRole('button',{name:'Tegn',exact:true}).click();
    assert.equal(await stroke.count(),1);
    await page.keyboard.press('Escape');
    await modal.waitFor({state:'hidden'});
    await action('keypad','[data-tb-key="5"]').click();
    assert.equal(await price.inputValue(),'35');
    await confirm.click();
    assert.ok(await noScrollHit(memo),'scratch action still fits while making change');
    await memo.click();
    await modal.getByRole('button',{name:'Beløpene',exact:true}).click();
    assert.deepEqual(await modal.locator('#tb-scratch-context li').allTextContents(),['Varene koster: 35 kr','Kunden betalte: 50 kr']);
    await modal.getByRole('button',{name:'Skriv',exact:true}).click();
    assert.equal(await input.inputValue(),'5 + 5 + 5 = 15','same customer note can be used for change');
    await close.click();
    for (const v of [1000,500]) await action('coin','[data-tb-coin="'+v+'"]').click();
    await action('settle').click();
    await action('next').click();
    await goods([['milk',1],['carrot',2],['berry',2]]);
    await memo.press('Enter');
    await modal.waitFor();
    assert.equal(await input.inputValue(),'','new customer gets a blank slip');
    await modal.getByRole('button',{name:'Tegn',exact:true}).click();
    assert.equal(await stroke.count(),0);
    assert.deepEqual(errors,[]);
    console.log(engine,name,width+'×'+height,'touch/mouse, undo, focus, keyboard, per-customer isolation, no-scroll controls passed');
  } finally { await context.close(); }
}
(async () => {
  for (const [engine,impl] of [['chromium',chromium],['webkit',webkit]]) {
    if(process.env.TB_SCRATCH_ENGINE && process.env.TB_SCRATCH_ENGINE!==engine)continue;
    const browser = await impl.launch({headless:true});
    try {
      for (const profile of profiles) if(!process.env.TB_SCRATCH_VIEW || process.env.TB_SCRATCH_VIEW===profile[0]) await verify(browser,engine,profile);
    } finally { await browser.close(); }
  }
})().catch(err => { console.error(err); process.exitCode=1; });
