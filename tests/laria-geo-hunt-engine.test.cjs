'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const game=require('../laer-litt-mer/laria-geo-hunt-engine.js');

const rows=[
  ['no','Norge','Oslo','Europa','norden',[10.75,59.91]],
  ['se','Sverige','Stockholm','Europa','norden',[18.07,59.33]],
  ['dk','Danmark','København','Europa','norden',[12.57,55.68]],
  ['fi','Finland','Helsingfors','Europa','norden',[24.94,60.17]],
  ['is','Island','Reykjavík','Europa','norden',[-21.94,64.15]],
  ['fr','Frankrike','Paris','Europa','europa',[2.35,48.86]],
  ['nl','Nederland','Amsterdam','Europa','europa',[4.90,52.37]],
  ['de','Tyskland','Berlin','Europa','europa',[13.41,52.52]],
  ['be','Belgia','Brussel','Europa','europa',[4.35,50.85]],
  ['ie','Irland','Dublin','Europa','europa',[-6.26,53.35]],
  ['it','Italia','Roma','Europa','europa',[12.48,41.90]],
  ['at','Østerrike','Wien','Europa','europa',[16.37,48.21]],
  ['pl','Polen','Warszawa','Europa','europa',[21.01,52.23]],
  ['jp','Japan','Tokyo','Asia','verden',[139.69,35.69]],
  ['kr','Sør-Korea','Seoul','Asia','verden',[126.98,37.57]],
  ['ng','Nigeria','Abuja','Afrika','verden',[7.40,9.07]],
  ['ca','Canada','Ottawa','Nord-Amerika','verden',[-75.70,45.42]],
  ['au','Australia','Canberra','Oseania','verden',[149.13,-35.28]],
  ['nz','New Zealand','Wellington','Oseania','verden',[174.78,-41.29]],
  ['pz','Prøvelandet','Prøvebyen','Asia','verden',null]
];
const countries=rows.map(([id,name,capital,continent,region,capitalPoint],i)=>({
  id,name,capital,continent,region,capitalPoint,flagSrc:'./assets/geo-hunt-flags/'+id+'.svg',
  hint:'Dette er et land i '+continent+'.',
  geometry:id==='pz'?null:{type:'Polygon',coordinates:[[[i,0],[i+1,0],[i,1],[i,0]]]}
}));
function options(seed=2,extra={}){
  return {grade:5,count:8,random:()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;},...extra};
}
function start(mode,region='nordic',o=options(),source=countries,stored=null){
  return game.apply(game.initial(mode,source,stored,o),{type:'start',region},source,o);
}
const action=(s,type,extra={},source=countries,o=options())=>game.apply(s,{type,...extra},source,o);
const q=(s,source=countries)=>game.current(s,source);
function right(s,source=countries){
  const item=q(s,source);
  if(item.type==='capital-pairs')return item.pairs.reduce((next,p)=>action(next,'pair',{countryId:p.countryId,capitalId:p.capitalId},source),s);
  return action(s,'answer',{choiceId:item.answerId},source);
}
function finish(started,source=countries,assist=false){
  let s=started;
  for(let loop=0;loop<50&&s.phase!=='complete';loop++){
    if(s.phase==='question')s=right(assist?action(s,'hint',{},source):s,source);
    else s=action(s,'next',{},source);
  }
  assert.equal(s.phase,'complete','all prepared questions must be answerable');
  return s;
}
const clone=value=>JSON.parse(JSON.stringify(value));

test('each hunt uses 6–10 unique contextual questions and plausible options in Norden',()=>{
  for(const mode of ['flag','capital']){
    for(const count of [6,8,10]){
      const s=start(mode,'norden',options(count,{count}));
      assert.equal(s.phase,'question');
      assert.equal(s.plan.length,count);
      assert.equal(new Set(s.plan.map(p=>p.id)).size,s.plan.length);
      const pairGroups=s.plan.filter(p=>p.type==='capital-pairs').map(p=>p.choices.slice().sort().join(','));
      assert.equal(new Set(pairGroups).size,pairGroups.length,'reordering the same pairs is not a new task');
      const flagGroups=s.plan.filter(p=>['country-flag','similar-flags'].includes(p.type)).map(p=>p.countryId+':'+p.choices.slice().sort().join(','));
      assert.equal(new Set(flagGroups).size,flagGroups.length,'identical named flag choice with a new title is not a new task');
      const usedTypes=new Set(s.plan.map(p=>p.type));
      assert.ok(usedTypes.has(mode==='flag'?'flag-country':'country-capital'));
      assert.ok(usedTypes.has(mode==='flag'?'country-flag':'capital-country'));
      assert.ok(usedTypes.has(mode==='flag'?'similar-flags':'capital-pairs'));
      for(let i=0;i<count;i++){
        const question=q({...s,index:i});
        assert.ok(question.choices.length>=3&&question.choices.length<=4);
        assert.ok(question.choices.some(c=>c.id===question.answerId));
        assert.equal(new Set(question.choices.map(c=>c.label)).size,question.choices.length);
        assert.ok(question.choices.every(c=>['no','se','dk','fi','is'].includes(c.id)));
        assert.ok(question.prompt&&question.hint&&question.explanation);
        if(question.type==='similar-flags')assert.ok(question.prompt.includes(question.countryName),'target country is named, not guessed from color alone');
      }
    }
  }
});
test('unassisted play unlocks Europa and Verden; assisted practice still completes',()=>{
  for(const mode of ['flag','capital']){
    const baseline=start(mode);
    assert.equal(action(baseline,'start',{region:'world'}).notice,'locked');
    const assisted=finish(baseline,countries,true);
    assert.equal(game.summary(assisted).correct,8);
    assert.equal(game.summary(assisted).firstTry,0);
    assert.deepEqual(game.summary(assisted).unlocked,['nordic']);
    const wonNorth=finish(baseline);
    assert.deepEqual(game.summary(wonNorth).unlocked,['nordic','europe']);
    assert.equal(game.summary(wonNorth).completed.nordic,1);
    const europe=action(wonNorth,'start',{region:'europe'});
    assert.ok(europe.plan.some(p=>p.type===(mode==='flag'?'flag-map':'map-capital')));
    assert.ok(europe.plan.some(p=>!['no','se','dk','fi','is'].includes(p.countryId)));
    assert.deepEqual(game.summary(finish(europe)).unlocked,['nordic','europe','world']);
  }
});
test('map tasks have only supported choices, and absence of geometry/coordinates does not block a round',()=>{
  for(const mode of ['flag','capital']){
    const won=finish(start(mode));
    const enabled=action(won,'start',{region:'europe'});
    const type=mode==='flag'?'flag-map':'map-capital', i=enabled.plan.findIndex(row=>row.type===type);
    assert.ok(i>=0);
    const question=q({...enabled,index:i});
    assert.ok(question.choices.every(c=>mode==='flag'?c.geometry?.type==='Polygon':c.capitalPoint?.length===2));
    const without=countries.map(c=>({...c,geometry:null,capitalPoint:null}));
    const alternate=action(won,'start',{region:'europe'},without);
    assert.equal(alternate.plan.length,8);
    assert.ok(!alternate.plan.some(x=>x.type===type));
    assert.equal(finish(alternate,without).phase,'complete');
    const disabled=action(won,'start',{region:'europe'},countries,options(8,{map:false}));
    assert.ok(!disabled.plan.some(x=>x.type===type));
  }
});
test('younger capital discovers all tested places first; discovery state resumes after reload',()=>{
  const o=options(2,{grade:2});
  const s=start('capital','nordic',o);
  assert.equal(s.phase,'discover');
  assert.equal(game.discovery(s,countries).index,1);
  assert.equal(game.discovery(s,countries).canSkip,false);
  assert.equal(action(s,'skip-discovery',{},countries,o),s);
  const moved=action(s,'next',{},countries,o);
  let reopened=game.initial('capital',countries,JSON.stringify(moved),o);
  assert.deepEqual(game.discovery(reopened,countries),game.discovery(moved,countries));
  assert.equal(reopened.phase,'discover');
  const encountered=new Set([game.discovery(s,countries).countryId]);
  while(reopened.phase==='discover'){
    const card=game.discovery(reopened,countries);
    assert.ok(card.capital);
    encountered.add(card.countryId);reopened=action(reopened,'next',{},countries,o);
  }
  for(const item of reopened.plan)for(const id of item.type==='capital-pairs'?item.choices:[item.countryId])assert.ok(encountered.has(id));
  assert.equal(reopened.phase,'question');
  const older=start('capital','nordic',options(2,{grade:6,discover:true}));
  assert.equal(game.discovery(older,countries).canSkip,true);
  assert.equal(action(older,'skip-discovery').phase,'question');
});
test('wrong attempts stay in the question and can be retried; a later review respects that exact skill',()=>{
  const base=start('flag'),item=q(base),wrong=item.choices.find(x=>x.id!==item.answerId);
  const failed=action(base,'answer',{choiceId:wrong.id});
  assert.equal(failed.phase,'question');
  assert.equal(failed.feedback,'wrong');
  assert.deepEqual(failed.attempts,[wrong.id]);
  assert.equal(game.summary(failed).correct,0);
  assert.equal(action(failed,'next'),failed,'a wrong answer is never pushed to next automatically');
  assert.equal(action(failed,'answer',{choiceId:wrong.id}),failed,'a double tap on the same wrong choice is not counted twice');
  const restored=game.initial('flag',countries,JSON.stringify(failed));
  assert.deepEqual(restored,failed);
  const corrected=right(restored);
  assert.equal(corrected.phase,'correct');
  assert.equal(game.summary(corrected).firstTry,0);
  assert.equal(game.overview(corrected,countries).missed[0].id,item.countryId);
  const finished=finish(action(corrected,'next'));
  assert.equal(game.summary(finished).correct,8);
  const reviewed=action(finished,'review');
  assert.equal(reviewed.round,'review');
  assert.equal(reviewed.plan[0].id,item.id,'wrong direction is revisited in a later round');
  const reviewedRight=right(reviewed);
  assert.equal(game.overview(reviewedRight,countries).missed.length,0);
  assert.ok(game.overview(reviewedRight,countries).learned.some(x=>x.id===item.countryId));
});
test('real pair task learns each shown country/capital and persists each partial match',()=>{
  let s=start('capital');
  while(q(s).type!=='capital-pairs')s=action(right(s),'next');
  const item=q(s),a=item.pairs[0],b=item.pairs[1];
  assert.equal(item.pairs.length,3);
  assert.deepEqual(new Set(item.pairChoices.map(c=>c.label)),new Set(item.pairs.map(x=>x.capital)));
  assert.ok(item.choices.every(c=>item.pairs.some(x=>x.capitalId===c.id&&x.capital===c.label)));
  assert.equal(action(s,'answer',{choiceId:item.answerId}),s,'not possible to bypass pairing');
  s=action(s,'pair',{countryId:a.countryId,capitalId:b.capitalId});
  assert.equal(s.feedback,'wrong');
  assert.equal(s.pairs.length,0);
  s=action(s,'pair',{countryId:a.countryId,capitalId:a.capitalId});
  assert.equal(s.phase,'question');
  assert.equal(s.pairs.length,1);
  s=game.initial('capital',countries,clone(s));
  assert.equal(s.pairs.length,1);
  assert.equal(action(s,'pair',{countryId:b.countryId,capitalId:a.capitalId}),s);
  s=item.pairs.slice(1).reduce((next,p)=>action(next,'pair',{countryId:p.countryId,capitalId:p.capitalId}),s);
  assert.equal(s.phase,'correct');
  assert.ok(item.pairs.every(x=>game.overview(s,countries).learned.some(y=>y.id===x.countryId)));
  assert.equal(game.overview(s,countries).missed[0].id,a.countryId);
});
test('normalization protects independent progress, handles old rules/assets, validates plans, and keeps no media bytes',()=>{
  const original=start('flag');
  const lostQuestionData=clone(original);
  lostQuestionData.plan[0].choices=['no','se','xx','dk'];
  lostQuestionData.progress.learned.no={count:2,firstTry:1,types:['flag-country'],lastRound:1};
  const retained=game.initial('flag',countries,lostQuestionData);
  assert.equal(retained.phase,'menu');
  assert.equal(game.overview(retained,countries).learned[0].count,2);
  assert.equal(game.overview(game.initial('capital',countries,lostQuestionData),countries).learned.length,0,'cross-game storage never leaks');
  assert.equal(game.initial('flag',countries,'not JSON').phase,'menu');
  assert.equal(game.initial('flag',countries,{...original,version:90}).phase,'menu');
  assert.equal(game.initial('flag',countries,{...original,phase:'complete'}).phase,'question','unearned completion not imported');
  assert.ok(!/coordinates|flagSrc|\.svg/.test(JSON.stringify(original)),'only IDs and learning state are persisted');
  assert.equal(action(original,'answer',{choiceId:'__proto__'}),original);
  const paused=action(original,'menu');
  assert.equal(game.summary(paused).canResume,true);
  assert.deepEqual(action(game.initial('flag',countries,paused),'resume'),original);
});
test('options shuffle reproducibly and do not mutate input; multiple countries cover the world tier',()=>{
  const before=clone(countries);
  const north=finish(start('flag'));
  const eu=finish(action(north,'start',{region:'europe'}));
  const seeds=Array.from({length:12},(_,i)=>action(eu,'start',{region:'world'},countries,options(i+7)));
  const seen=new Set(seeds.flatMap(s=>s.plan.map(p=>p.countryId)));
  assert.ok(['jp','kr','ng','ca','au','nz'].every(id=>seen.has(id)),'world does not mean Europe only');
  assert.notDeepEqual(seeds[0].plan,seeds[1].plan,'different random choices vary ordinary sessions');
  assert.deepEqual(seeds[0].plan,action(eu,'start',{region:'world'},countries,options(7)).plan,'stable in deterministic QA');
  assert.deepEqual(countries,before);
});

test('the actual scored catalogue drives both games across all three regions',()=>{
  const fs=require('node:fs');
  const path=require('node:path');
  const dataPath=path.resolve(__dirname,'../laer-litt-mer');
  const raw=fs.readFileSync(path.join(dataPath,'index.html'),'utf8');
  const begin=raw.indexOf('const WORLD_COUNTRIES = ');
  const end=raw.indexOf('const countries = ',begin);
  assert.ok(begin>=0&&end>begin,'actual Læria country source not found');
  const catalogue=JSON.parse(raw.slice(begin+'const WORLD_COUNTRIES = '.length,end).trim().replace(/;$/,''));
  const curated=require('../laer-litt-mer/laria-geo-hunt-data.js').from(catalogue);
  assert.ok(curated.length>=100,'keep the promised scored country range');
  for(const mode of ['flag','capital']){
    const unlocked=finish(action(finish(start(mode,'nordic',options(313),curated),curated),'start',{region:'europe'},curated),curated);
    assert.deepEqual(game.summary(unlocked).unlocked,['nordic','europe','world']);
    const seen=new Set(),types=new Set();
    for(const region of ['nordic','europe','world'])for(let seed=1;seed<=45;seed++){
      const built=action(unlocked,'start',{region},curated,options(seed));
      assert.equal(built.plan.length,8);
      assert.equal(new Set(built.plan.map(row=>row.id)).size,8);
      for(let i=0;i<built.plan.length;i++){
        const question=q({...built,index:i},curated);
        assert.ok(question.choices.length>=3);
        assert.equal(new Set(question.choices.map(c=>c.label.toLocaleLowerCase('nb'))).size,question.choices.length);
        if(question.type==='map-capital')assert.ok(question.choices.every(c=>c.capitalPoint?.length===2));
        if(question.type==='flag-map')assert.ok(question.choices.every(c=>c.geometry?.coordinates?.length));
        seen.add(question.countryId);types.add(question.type);
      }
    }
    assert.equal(types.size,4,'each planned question direction is reachable');
    assert.ok(seen.size>=100,'the planner samples widely across the actual catalogue');
  }
});
