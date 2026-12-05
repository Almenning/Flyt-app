/* Shared pure engine. Each hunt saves its own JSON state; assets and map
 * geometry are resolved from the trusted local dataset at render time. */
((root,factory)=>{
  const engine=factory();
  if(typeof module==='object'&&module.exports)module.exports=engine;
  else root.LARIA_GEO_HUNT_ENGINE=engine;
})(typeof globalThis==='object'?globalThis:this,()=>{
  'use strict';
  const VERSION=1;
  const REGIONS=['nordic','europe','world'];
  const REGION_LABELS={nordic:'Norden',europe:'Europa',world:'Verden'};
  const MODES=['flag','capital'];
  const TYPES={
    flag:['flag-country','country-flag','similar-flags','flag-map'],
    capital:['country-capital','capital-country','capital-pairs','map-capital']
  };
  const NORDIC=new Set(['no','se','dk','fi','is']);
  const SIMILAR=[
    ['no','dk','is','se','fi'],
    ['at','lv','pl','id','mc','sg','ch','ca','jp','bh','qa'],
    ['nl','lu','ru','sk','si','hr','rs','fr','cz','py'],
    ['ie','it','hu','bg','ro','md','td','be','de'],
    ['au','nz','fj','tv','gb'],
    ['co','ve','ec','bo','gh','et','sn','ml','gn','cm','bj','tg','bf'],
    ['uy','ar','gt','sv','hn','ni','so','il','gr','fi'],
    ['eg','iq','sy','sd','ye','jo','ps','ae','kw'],
    ['my','us','lr','cu','pr','cl','cr','th'],
    ['ci','ie','it','gn','ml','ne','in','hu','ir','bg'],
    ['bd','jp','pw','la','pk','tr','tn','az','uz'],
    ['ng','pk','sa','dz','mr','mv'],
    ['nz','au','ck','fj','tv']
  ];
  const PHASES=['menu','discover','question','correct','complete'];
  const MAX_HISTORY=20;
  const MAX_METRIC=999999;
  const SOURCE_REGION={norden:'nordic',nordic:'nordic',europa:'europe',europe:'europe',verden:'world',world:'world'};
  const PHRASES={
    'flag-country':'Hvilket land har dette flagget?',
    'country-flag':c=>'Hvilket flagg tilhører '+c.name+'?',
    'similar-flags':c=>'Flaggene ligner. Hvilket av dem tilhører '+c.name+'?',
    'flag-map':'Hvilket land på kartet har dette flagget?',
    'country-capital':c=>'Hva heter hovedstaden i '+c.name+'?',
    'capital-country':c=>c.capital+' er hovedstaden i hvilket land?',
    'capital-pairs':'Hvilke land og hovedsteder hører sammen?',
    'map-capital':c=>'Hvor ligger '+c.capital+' på kartet?'
  };

  const array=v=>Array.isArray(v)?v:[];
  const dict=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
  const text=(v,max=120)=>typeof v==='string'?v.trim().slice(0,max):'';
  const keyText=v=>text(v).toLocaleLowerCase('nb');
  const code=v=>typeof v==='string'&&/^[a-z]{2}$/i.test(v)?v.toLowerCase():'';
  const number=(v,limit=MAX_METRIC)=>Number.isSafeInteger(v)&&v>0?Math.min(v,limit):0;
  const increment=v=>Math.min(MAX_METRIC,number(v)+1);
  const typeIn=(mode,type)=>TYPES[mode]?.includes(type);
  const mapType=type=>type==='map-capital'||type==='flag-map';
  const regionOf=v=>{
    const key=text(v,20).toLowerCase();
    return Object.prototype.hasOwnProperty.call(SOURCE_REGION,key)?SOURCE_REGION[key]:'';
  };
  const capitalChoice=type=>type==='country-capital'||type==='map-capital';
  const flagChoice=type=>type==='country-flag'||type==='similar-flags';
  const questionId=(type,id)=>type+':'+id;
  const challengeKey=q=>{
    const options=q.choices.slice().sort().join(',');
    if(q.type==='capital-pairs')return q.type+':'+options;
    if(flagChoice(q.type))return 'find-flag:'+q.countryId+':'+options;
    return q.id;
  };

  function point(value) {
    let v=value;
    if(!Array.isArray(v)&&v&&typeof v==='object')v=[v.lon??v.lng,v.lat];
    if(Array.isArray(v)&&v.length===2&&v.every(Number.isFinite)&&Math.abs(v[0])<=180&&Math.abs(v[1])<=90)return [v[0],v[1]];
    return null;
  }
  function dataset(rows) {
    const result=new Map();
    for(const raw of array(rows)){
      const id=code(raw?.id);
      const name=text(raw?.name);
      if(!id||!name||result.has(id))continue;
      const continent=text(raw.continent,50);
      const region=NORDIC.has(id)?'nordic':regionOf(raw.region)||(keyText(continent)==='europa'||keyText(continent)==='europe'?'europe':'world');
      const geometry=raw.geometry&&['Polygon','MultiPolygon'].includes(raw.geometry.type)&&Array.isArray(raw.geometry.coordinates)?raw.geometry:null;
      result.set(id,{id,name,continent,region,geometry,capital:text(raw.capital),hint:text(raw.hint,200),
        flagSrc:text(raw.flagSrc,220),flagDescription:text(raw.flagDescription,180),capitalPoint:point(raw.capitalPoint)});
    }
    return result;
  }
  function playable(c,mode,type) {
    if(!c)return false;
    if(mode==='flag'&&(!c.flagSrc||(type==='flag-map'&&!c.geometry)))return false;
    if(mode==='capital'&&(!c.capital||(type==='map-capital'&&!c.capitalPoint)))return false;
    return true;
  }
  function inRegion(c,region) {
    return region==='world'||region==='nordic'&&c.region==='nordic'||region==='europe'&&c.region!=='world';
  }
  function labelFor(c,type) {
    return capitalChoice(type)?c.capital:flagChoice(type)?c.flagSrc:c.name;
  }
  function sample(values,random) {
    const a=values.slice();
    for(let i=a.length-1;i>0;i--){
      const n=Number(random());
      const j=Math.floor((Number.isFinite(n)?Math.max(0,Math.min(.999999999,n)):.5)*(i+1));
      [a[i],a[j]]=[a[j],a[i]];
    }
    return a;
  }
  const getRandom=o=>typeof o?.random==='function'?o.random:typeof o?.rng==='function'?o.rng:Math.random;
  const getCount=o=>Math.min(10,Math.max(6,number(o?.count??o?.questionCount,10)||8));
  const variants=(mode,region,capability={})=>{
    if(mode==='flag'){
      if(region==='nordic')return ['flag-country','country-flag','flag-country','country-flag','similar-flags','flag-country','similar-flags','country-flag'];
      return ['flag-country','country-flag','similar-flags','flag-country','country-flag','similar-flags',
        capability.map===false?'flag-country':'flag-map','country-flag','similar-flags','flag-country'];
    }
    if(region==='nordic')return ['country-capital','capital-country','country-capital','capital-country','capital-pairs','country-capital','capital-country','capital-pairs'];
    return ['country-capital','capital-country','capital-pairs','country-capital','capital-country','capital-pairs',
      capability.map===false?'country-capital':'map-capital','country-capital','capital-country','capital-pairs'];
  };
  function buildQuestion(type,target,pool,random,mode) {
    const eligible=pool.filter(c=>playable(c,mode,type)&&c.id!==target.id);
    if(type==='capital-pairs'){
      const pairs=[target];
      for(const c of sample(eligible,random)){
        if(pairs.some(x=>keyText(x.capital)===keyText(c.capital)||keyText(x.name)===keyText(c.name)))continue;
        pairs.push(c);
        if(pairs.length===3)break;
      }
      if(pairs.length<3)return null;
      return {id:questionId(type,target.id),type,countryId:target.id,choices:sample(pairs.map(c=>c.id),random),pairOrder:sample(pairs.map(c=>c.id),random)};
    }
    const similarFor=type==='similar-flags'?new Set(SIMILAR.filter(g=>g.includes(target.id)).flat()):null;
    const near=sample(eligible,random).sort((a,b)=>{
      const score=c=>(similarFor?.has(c.id)?4:0)+(c.continent&&c.continent===target.continent?2:0)+(c.region===target.region?1:0);
      return score(b)-score(a);
    });
    if(similarFor&&!near.some(c=>similarFor.has(c.id)))return null;
    const choices=[target];
    for(const c of near){
      if(choices.some(x=>keyText(labelFor(x,type))===keyText(labelFor(c,type))))continue;
      // A question based on truly identical flags or capital names has no unique answer.
      if((type==='flag-country'||type==='flag-map')&&choices.some(x=>x.flagSrc===c.flagSrc))continue;
      if(type==='capital-country'&&choices.some(x=>keyText(x.capital)===keyText(c.capital)))continue;
      if(type==='map-capital'&&choices.some(x=>JSON.stringify(x.capitalPoint)===JSON.stringify(c.capitalPoint)))continue;
      choices.push(c);
      if(choices.length===4)break;
    }
    if(choices.length<3)return null;
    return {id:questionId(type,target.id),type,countryId:target.id,choices:sample(choices.map(c=>c.id),random)};
  }
  function planQuestion(raw,mode,data,region){
    const type=raw?.type,anchor=code(raw?.countryId),target=data.get(anchor);
    if(!typeIn(mode,type)||!playable(target,mode,type)||!inRegion(target,region))return null;
    const choices=[...new Set(array(raw.choices).map(code))];
    if(choices.length<3||choices.length>(type==='capital-pairs'?3:4)||!choices.includes(anchor))return null;
    if(choices.some(id=>!playable(data.get(id),mode,type)||!inRegion(data.get(id),region)))return null;
    if(new Set(choices.map(id=>keyText(labelFor(data.get(id),type)))).size!==choices.length)return null;
    if((type==='capital-country'||type==='capital-pairs')&&new Set(choices.map(id=>keyText(data.get(id).capital))).size!==choices.length)return null;
    if((type==='flag-country'||type==='flag-map')&&new Set(choices.map(id=>data.get(id).flagSrc)).size!==choices.length)return null;
    const q={id:questionId(type,anchor),type,countryId:anchor,choices};
    if(type==='capital-pairs'){
      const pairOrder=[...new Set(array(raw.pairOrder).map(code))];
      q.pairOrder=pairOrder.length===choices.length&&pairOrder.every(id=>choices.includes(id))?pairOrder:choices;
    }
    return q;
  }
  function progressFrom(raw,mode) {
    const progress={serial:0,unlocked:['nordic'],learned:{},missed:{},completed:{nordic:0,europe:0,world:0},recent:{},history:[]};
    const o=dict(raw);
    progress.serial=number(o.serial);
    for(const region of REGIONS){
      progress.completed[region]=number(o.completed?.[region]);
      if(region!=='nordic'&&array(o.unlocked).map(regionOf).includes(region)&&progress.unlocked.includes(REGIONS[REGIONS.indexOf(region)-1]))progress.unlocked.push(region);
      const recent=[...new Set(array(o.recent?.[region]).map(code).filter(Boolean))].slice(0,20);
      if(recent.length)progress.recent[region]=recent;
    }
    for(const [id,entry] of Object.entries(dict(o.learned)).slice(0,676)){
      if(!code(id)||id!==id.toLowerCase())continue;
      const count=number(entry?.count),firstTry=number(entry?.firstTry,count);
      if(!count)continue;
      progress.learned[id]={count,firstTry,lastRound:number(entry?.lastRound,progress.serial),types:[...new Set(array(entry?.types).filter(t=>typeIn(mode,t)))]};
    }
    for(const entry of Object.values(dict(o.missed)).slice(0,4*676)){
      const id=code(entry?.countryId),type=entry?.type;
      if(!id||!typeIn(mode,type))continue;
      progress.missed[questionId(type,id)]={countryId:id,type,count:number(entry.count)||1,lastRound:number(entry.lastRound,progress.serial)};
    }
    progress.history=array(o.history).slice(-MAX_HISTORY).filter(x=>x&&REGIONS.includes(x.region)).map(h=>{
      const total=number(h.total,10);
      return {region:h.region,round:h.round==='review'?'review':'hunt',total,firstTry:number(h.firstTry,total),serial:number(h.serial,progress.serial)};
    });
    return progress;
  }
  function freshQuestion(s) {
    return {...s,attempts:[],pairs:[],pairSelection:null,selectedId:null,hintUsed:false,feedback:null};
  }
  function blank(mode,progress) {
    return freshQuestion({version:VERSION,mode,phase:'menu',returnPhase:null,region:'nordic',round:'hunt',plan:[],index:0,marks:[],discoveryIds:[],discoverIndex:0,canSkipDiscovery:false,notice:null,progress});
  }
  function initMode(mode) {
    if(!MODES.includes(mode))throw new TypeError('Unknown geography hunt mode: '+mode);
    return mode;
  }
  function initial(mode,countries,stored=null,options={}) {
    mode=initMode(mode);
    if(typeof stored==='string')try{stored=JSON.parse(stored)}catch(_){stored=null}
    if(!stored||typeof stored!=='object'||stored.mode!==mode)return blank(mode,progressFrom(null,mode));
    const progress=progressFrom(stored.progress,mode), base=blank(mode,progress);
    if(stored.version!==VERSION)return base;
    const region=regionOf(stored.region);
    if(!progress.unlocked.includes(region))return base;
    const data=dataset(countries);
    const rawPlan=array(stored.plan).slice(0,10);
    const plan=rawPlan.map(q=>planQuestion(q,mode,data,region));
    if(plan.some(q=>!q)||new Set(plan.map(q=>q.id)).size!==plan.length||new Set(plan.map(challengeKey)).size!==plan.length||plan.length<6)return {...base,region};
    let phase=PHASES.includes(stored.phase)?stored.phase:'menu';
    let returnPhase=phase==='menu'&&['discover','question','correct','complete'].includes(stored.returnPhase)?stored.returnPhase:null;
    const index=number(stored.index,plan.length-1);
    const q=plan[index];
    const marks=array(stored.marks).slice(0,plan.length).map((m,i)=>{
      if(!m||m.id!==plan[i].id)return null;
      return {id:m.id,firstTry:m.firstTry===true,misses:number(m.misses,30)};
    }).filter(Boolean);
    const hasCurrentMark=marks.some(m=>m.id===q.id);
    if(phase==='correct'&&!hasCurrentMark)phase='question';
    if(returnPhase==='correct'&&!hasCurrentMark)returnPhase='question';
    if(phase==='complete'&&marks.length!==plan.length)phase='question';
    if(returnPhase==='complete'&&marks.length!==plan.length)returnPhase='question';
    const discoveryIds=[...new Set(array(stored.discoveryIds).map(code).filter(id=>mode==='capital'&&playable(data.get(id),mode,'country-capital')&&inRegion(data.get(id),region)))].slice(0,22);
    if(phase==='discover'&&!discoveryIds.length)phase='question';
    if(returnPhase==='discover'&&!discoveryIds.length)returnPhase='question';
    const pairs=q.type==='capital-pairs'?[...new Set(array(stored.pairs).filter(m=>m?.countryId===m?.capitalId&&q.choices.includes(m.countryId)).map(m=>m.countryId))].map(id=>({countryId:id,capitalId:id})):[];
    const p=stored.pairSelection;
    return {...base,phase,returnPhase,region,round:stored.round==='review'?'review':'hunt',plan,index,marks,
      discoveryIds,discoverIndex:number(stored.discoverIndex,Math.max(0,discoveryIds.length-1)),canSkipDiscovery:stored.canSkipDiscovery===true,pairs,
      pairSelection:q.type==='capital-pairs'&&q.choices.includes(p?.countryId)&&q.choices.includes(p?.capitalId)?{countryId:p.countryId,capitalId:p.capitalId}:null,
      attempts:array(stored.attempts).map(code).filter(id=>q.choices.includes(id)).slice(0,32),
      selectedId:q.choices.includes(stored.selectedId)?stored.selectedId:null,hintUsed:stored.hintUsed===true,
      feedback:['wrong','hint','correct'].includes(stored.feedback)?stored.feedback:null};
  }
  function typeSchedule(mode,region,count,options) {
    const v=variants(mode,region,options);
    return Array.from({length:count},(_,i)=>v[i%v.length]);
  }
  function buildPlan(s,data,region,review,options) {
    const random=getRandom(options),count=getCount(options),mode=s.mode;
    const pool=[...data.values()].filter(c=>inRegion(c,region)&&playable(c,mode,TYPES[mode][0]));
    if(pool.length<3)return [];
    const used=new Set(),challenges=new Set(),anchors=new Set(),plan=[];
    const recent=new Set(s.progress.recent[region]||[]);
    const countryOrder=sample(pool,random).sort((a,b)=>Number(recent.has(a.id))-Number(recent.has(b.id)));
    const missed=Object.values(s.progress.missed).filter(x=>pool.some(c=>c.id===x.countryId)&&x.lastRound<=s.progress.serial)
      .sort((a,b)=>a.lastRound-b.lastRound||b.count-a.count);
    const demand=typeSchedule(mode,region,count,options);
    const usedAsPair=new Set();
    const among=(first,target,exact)=>{
      if(mapType(first)&&options.map===false)return null;
      const order=exact?[first]:[...new Set([first,...TYPES[mode].filter(t=>!mapType(t)&&t!=='capital-pairs'&&t!=='similar-flags')])];
      for(const type of order){
        if(!playable(target,mode,type)||used.has(questionId(type,target.id)))continue;
        for(let attempt=0;attempt<(type==='capital-pairs'||flagChoice(type)?3:1);attempt++){
          const q=buildQuestion(type,target,pool,random,mode);
          if(q&&!challenges.has(challengeKey(q)))return q;
        }
      }
      return null;
    };
    for(let i=0;i<count;i++){
      let q=null;
      if(review||i===1||i===4){
        for(const m of missed){
          const target=data.get(m.countryId);
          if(!target||(anchors.has(target.id)&&!review))continue;
          q=among(m.type,target,true);
          if(q)break;
        }
      }
      if(!q){
        // Give Nordic mode six independent questions even with only five sovereign
        // countries. Reuse a country only with a different question direction.
        const order=countryOrder.slice().sort((a,b)=>
          (Number(anchors.has(a.id))*2+Number(usedAsPair.has(a.id)))-(Number(anchors.has(b.id))*2+Number(usedAsPair.has(b.id))));
        // Search all countries for the planned type (particularly map points),
        // before replacing the type with another language-appropriate task.
        for(const c of order){
          q=among(demand[i],c,true);
          if(q)break;
        }
        if(!q)for(const c of order){
          q=among(demand[i],c,false);
          if(q)break;
        }
      }
      if(!q)break;
      plan.push(q);used.add(q.id);challenges.add(challengeKey(q));anchors.add(q.countryId);
      if(q.type==='capital-pairs')q.choices.forEach(id=>usedAsPair.add(id));
    }
    return plan.length>=6?plan:[];
  }
  function shouldDiscover(s,options) {
    if(s.mode!=='capital'||options.discover===false)return false;
    if(options.discover===true)return true;
    const level=number(options.grade,12)||3;
    return level<=4;
  }
  function start(s,data,region,review,options) {
    if(!s.progress.unlocked.includes(region))return {...s,notice:'locked'};
    const plan=buildPlan(s,data,region,review,options);
    if(!plan.length)return {...s,notice:'not-enough-questions'};
    const discoveryIds=shouldDiscover(s,options)&&!review?
      [...new Set(plan.flatMap(q=>q.type==='capital-pairs'?q.choices:[q.countryId]))]:[];
    const serial=increment(s.progress.serial);
    return freshQuestion({...s,region,round:review?'review':'hunt',phase:discoveryIds.length?'discover':'question',returnPhase:null,
      plan,index:0,marks:[],discoveryIds,discoverIndex:0,canSkipDiscovery:options.allowSkipDiscovery===true||number(options.grade,12)>4,notice:null,
      progress:{...s.progress,serial,recent:{...s.progress.recent,[region]:[...new Set(plan.map(q=>q.countryId))]}}});
  }
  const FLAG_DESCRIPTIONS={
    no:'Rød bunn med blått kors og en smal hvit kant rundt korset.',
    se:'Gult kors på blå bunn.',
    dk:'Hvitt kors på rød bunn.',
    fi:'Blått kors på hvit bunn.',
    is:'Blå bunn med rødt kors og en smal hvit kant rundt korset.',
    fr:'Tre loddrette striper: blå, hvit og rød.',
    nl:'Tre vannrette striper: rød, hvit og blå.',
    it:'Tre loddrette striper: grønn, hvit og rød.',
    ie:'Tre loddrette striper: grønn, hvit og oransje.',
    de:'Tre vannrette striper: svart, rød og gullfarget.',
    be:'Tre loddrette striper: svart, gul og rød.',
    pl:'En hvit stripe over en rød stripe.',
    at:'En hvit stripe mellom to røde striper.',
    ch:'Et hvitt kors midt på et rødt kvadrat.',
    jp:'En rød sirkel på hvit bunn.',
    ca:'Et rødt lønneblad mellom to røde felt.',
    br:'En gul rombe med blå sirkel på grønn bunn.',
    gr:'Blå og hvite striper; hvitt kors i det blå hjørnet.',
    au:'Blå bunn, britisk flagg i hjørnet og seks hvite stjerner.',
    nz:'Blå bunn, britisk flagg i hjørnet og fire røde stjerner med hvit kant.'
  };
  const flagDescription=c=>c.flagDescription||FLAG_DESCRIPTIONS[c.id]||'';
  function hintFor(type,c) {
    if(type==='capital-pairs')return 'Begynn med ett land du kjenner. Hvilken by hører til det landet?';
    if(type==='country-capital')return 'Navnet på hovedstaden begynner på «'+[...c.capital][0].toLocaleUpperCase('nb')+'».';
    if(type==='capital-country'||type==='map-capital')return c.hint||('Se etter et land i '+(c.continent||'riktig verdensdel')+'.');
    if(type==='similar-flags'||type==='country-flag')return flagDescription(c)||'Se etter farger, rekkefølge og tegnet på flagget.';
    return c.hint||(c.region==='nordic'?'Dette er et land i Norden.':'Se etter et land i '+(c.continent||'riktig verdensdel')+'.');
  }
  function current(state,countries) {
    const q=state?.plan?.[state.index];
    if(!q)return null;
    const data=dataset(countries);
    const c=data.get(q.countryId);
    if(!c)return null;
    const type=q.type,choiceObjects=(type==='capital-pairs'?q.pairOrder:q.choices).map(id=>data.get(id));
    if(choiceObjects.some(z=>!z))return null;
    const prompt=typeof PHRASES[type]==='function'?PHRASES[type](c):PHRASES[type];
    const choices=choiceObjects.map(z=>({id:z.id,label:capitalChoice(type)||type==='capital-pairs'?z.capital:z.name,flagSrc:z.flagSrc,flagDescription:flagDescription(z),
      geometry:mapType(type)?z.geometry:null,capitalPoint:mapType(type)?z.capitalPoint:null}));
    const pairing=type==='capital-pairs';
    const pairs=pairing?q.choices.map(id=>{const z=data.get(id);return {countryId:id,countryName:z.name,capitalId:id,capital:z.capital};}):[];
    const pairChoices=pairing?q.pairOrder.map(id=>({id,label:data.get(id).capital})):[];
    const title=state.mode==='capital'?c.name+' har '+c.capital+' som hovedstad.':c.name+' har dette flagget.';
    const explanation=pairing?'Du fant landene og hovedstedene som hører sammen.':title;
    return {id:q.id,mode:state.mode,type,countryId:c.id,countryName:c.name,capital:c.capital,answerId:c.id,
      answerLabel:capitalChoice(type)?c.capital:c.name,flagSrc:c.flagSrc,flagDescription:flagDescription(c),geometry:c.geometry,capitalPoint:c.capitalPoint,
      choices,pairs,pairChoices,prompt,hint:hintFor(type,c),explanation,
      tryAgain:state.mode==='flag'?'Ikke helt. Se på flagget én gang til.':'Ikke helt. Tenk på hvilket land og hvilken by som hører sammen.',
      visual:{flagSrc:c.flagSrc,countryId:c.id,geometry:c.geometry,capitalPoint:c.capitalPoint}};
  }
  function discovery(state,countries) {
    const c=dataset(countries).get(state?.discoveryIds?.[state.discoverIndex]);
    if(!c)return null;
    return {index:state.discoverIndex+1,total:state.discoveryIds.length,canSkip:state.canSkipDiscovery===true,countryId:c.id,countryName:c.name,
      capital:c.capital,flagSrc:c.flagSrc,geometry:c.geometry,capitalPoint:c.capitalPoint};
  }
  function missedRecord(s,type,id) {
    const prior=s.progress.missed[questionId(type,id)];
    return {...s.progress,missed:{...s.progress.missed,[questionId(type,id)]:{countryId:id,type,count:increment(prior?.count),lastRound:s.progress.serial}}};
  }
  function record(s,q){
    const firstTry=!s.hintUsed&&s.attempts.length===0;
    const learned={...s.progress.learned},missed={...s.progress.missed};
    for(const id of q.type==='capital-pairs'?q.choices:[q.countryId]){
      const record=learned[id];
      learned[id]={count:increment(record?.count),firstTry:firstTry?increment(record?.firstTry):number(record?.firstTry),
        lastRound:s.progress.serial,types:[...new Set([...(record?.types||[]),q.type])]};
      if(!firstTry)continue;
      // A later unassisted success in the same direction retires that skill's
      // review item. General exposure in the other direction is not mastery.
      const key=questionId(q.type,id);
      if(missed[key]?.lastRound<s.progress.serial)delete missed[key];
    }
    return {...s,phase:'correct',feedback:'correct',marks:[...s.marks,{id:q.id,firstTry,misses:s.attempts.length}],
      progress:{...s.progress,learned,missed}};
  }
  function next(s) {
    if(s.phase==='discover')return s.discoverIndex+1<s.discoveryIds.length?{...s,discoverIndex:s.discoverIndex+1}:{...s,phase:'question'};
    if(s.phase!=='correct')return s;
    if(s.index+1<s.plan.length)return freshQuestion({...s,phase:'question',index:s.index+1});
    const firstTry=s.marks.filter(m=>m.firstTry).length;
    const total=s.plan.length,unlocked=s.progress.unlocked.slice();
    const nextRegion=REGIONS[REGIONS.indexOf(s.region)+1];
    if(s.round==='hunt'&&firstTry>=Math.ceil(total*2/3)&&nextRegion&&!unlocked.includes(nextRegion))unlocked.push(nextRegion);
    const completed={...s.progress.completed,[s.region]:s.round==='hunt'?increment(s.progress.completed[s.region]):s.progress.completed[s.region]};
    const history=[...s.progress.history,{region:s.region,round:s.round,total,firstTry,serial:s.progress.serial}].slice(-MAX_HISTORY);
    return {...s,phase:'complete',progress:{...s.progress,unlocked,completed,history}};
  }
  function apply(s,action,countries,options={}) {
    if(!s||!MODES.includes(s.mode)||!action||typeof action.type!=='string')return s;
    if(action.type==='start'||action.type==='review'||action.type==='restart'){
      const data=dataset(countries),review=action.type==='review'||action.type==='restart'&&s.round==='review';
      if(review&&!summary(s).canReview)return {...s,notice:'nothing-to-review'};
      const explicit=regionOf(action.region);
      const reviewRegion=REGIONS.filter(r=>s.progress.unlocked.includes(r)).find(r=>Object.values(s.progress.missed).some(x=>data.has(x.countryId)&&inRegion(data.get(x.countryId),r)));
      return start(s,data,explicit||(review?reviewRegion:null)||s.region,review,options);
    }
    if(action.type==='menu')return s.phase==='menu'?s:{...s,phase:'menu',returnPhase:s.phase,notice:null};
    if(action.type==='resume')return s.phase==='menu'&&s.returnPhase?{...s,phase:s.returnPhase,returnPhase:null,notice:null}:s;
    if(action.type==='next')return next(s);
    if(action.type==='skip-discovery')return s.phase==='discover'&&(s.canSkipDiscovery===true||options.allowSkipDiscovery===true||number(options.grade,12)>4)?{...s,phase:'question'}:s;
    if(s.phase!=='question')return s;
    const q=s.plan[s.index];
    if(!q)return s;
    if(action.type==='hint')return {...s,hintUsed:true,feedback:'hint'};
    if(action.type==='answer'&&q.type!=='capital-pairs'){
      const id=code(action.choiceId??action.id);
      if(!q.choices.includes(id))return s;
      if(id===q.countryId)return record({...s,selectedId:id},q);
      if(s.attempts.includes(id))return s;
      return {...s,selectedId:id,attempts:[...s.attempts,id],feedback:'wrong',progress:missedRecord(s,q.type,q.countryId)};
    }
    if(action.type==='pair'&&q.type==='capital-pairs'){
      const id=code(action.countryId),capitalId=code(action.capitalId);
      if(!q.choices.includes(id)||!q.choices.includes(capitalId)||s.pairs.some(p=>p.countryId===id||p.capitalId===capitalId))return s;
      const pairSelection={countryId:id,capitalId};
      if(id!==capitalId){
        const attempts=s.attempts.length<32?[...s.attempts,id]:s.attempts;
        return {...s,pairSelection,selectedId:id,attempts,feedback:'wrong',progress:missedRecord(s,'capital-pairs',id)};
      }
      const pairs=[...s.pairs,pairSelection];
      const partial={...s,pairs,pairSelection,selectedId:id,feedback:'correct'};
      return pairs.length===q.choices.length?record(partial,q):partial;
    }
    return s;
  }
  function summary(state) {
    const s=state,marks=array(s?.marks),p=s?.progress||{};
    const index=s?.plan?.length?s.index+1:0;
    return {phase:s?.phase||'menu',mode:s?.mode||null,region:s?.region||'nordic',round:s?.round||'hunt',index,total:s?.plan?.length||0,
      correct:marks.length,firstTry:marks.filter(m=>m.firstTry).length,
      misses:marks.reduce((a,m)=>a+m.misses,0)+(s?.phase==='question'?s.attempts.length:0),
      canReview:Object.keys(p.missed||{}).length>0,canResume:!!s?.returnPhase,
      unlocked:(p.unlocked||['nordic']).slice(),completed:{...(p.completed||{})},
      learned:Object.keys(p.learned||{}).length,unlockThreshold:Math.ceil((s?.plan?.length||0)*2/3)};
  }
  function overview(s,countries) {
    const data=dataset(countries),p=s?.progress||{},byName=(a,b)=>a.name.localeCompare(b.name,'nb');
    const view=id=>{const c=data.get(id);return c?{id,name:c.name,capital:c.capital,flagSrc:c.flagSrc}:null;};
    const learned=Object.entries(p.learned||{}).flatMap(([id,row])=>{
      const c=view(id);
      return c?[{...c,count:row.count,firstTry:row.firstTry,types:row.types.slice()}]:[];
    }).sort(byName);
    const missed=Object.values(p.missed||{}).flatMap(row=>{
      const c=view(row.countryId);
      return c?[{...c,type:row.type,count:row.count}]:[];
    }).sort((a,b)=>b.count-a.count||byName(a,b));
    return {learned,missed,history:array(p.history).map(x=>({...x})),unlocked:(p.unlocked||['nordic']).slice()};
  }
  return Object.freeze({version:VERSION,regions:Object.freeze(REGIONS.slice()),regionLabels:Object.freeze({...REGION_LABELS}),
    initial,apply,current,discovery,summary,overview});
});
