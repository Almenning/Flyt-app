/* Finn ordene and Find the Words use the direct picture hunt. Keep an explicit
 * classic route for rollback testing without touching either save key. */
((root)=>{
'use strict';
const doc=root.document;
const KEY='laria-bildejakt-pilot-v1';
const enabled=()=>new URLSearchParams(root.location.search).get('bildejakt')!=='classic';
const art='./assets/bildejakt-pilot/';
const O=(id,x,y,nb,en,hint,w=10,h=12)=>({id,x,y,nb,en,hint,w,h});
const scenes=[
 {id:'putehytta',name:'Putehytta',image:art+'putehytta.webp',alt:'Ei putehytte med stjernestoff og leker på teppet.',
  words:[
   O('bear',36.5,44,'bamse','teddy bear','Se under stjernestoffet, til venstre for det røde toget.',15,18),
   O('book',51,75,'åpen bok','open book','Se på teppet rett foran åpningen.',19,17),
   O('train',74.5,53,'tog','train','Se rett foran den stripete puta.',14,13),
   O('torch',16.5,72.5,'lommelykt','torch','Se på teppet ved den venstre stolpen.',16,12),
   O('popcorn',84.5,74.5,'popkorn','popcorn','Se til høyre for boka, oppi den blå skåla.',14,15),
   O('striped',58.5,36,'pute','cushion','Se innerst i hytta. Den største er blå og hvit.',13,13),
   O('window',83,15,'vindu','window','Se øverst til høyre, der dagslyset kommer inn.',14,20),
   O('lamp',23.8,5,'lampe','lamp','Se høyt oppe til venstre, over stjernestoffet.',10,10),
   O('rug',57,85,'gulvteppe','rug','Se rett nedenfor boka, der teppet møter gulvet.',23,10)],
  alternates:[{...O('star',19.5,46,'pute','cushion','Se inne ved teltduken.',8,9),for:'striped'}],
  legacyOrder:{nb:[[0,1,2],[3,4,5],[7,8,6]],en:[[1,2,4],[0,5,3],[6,7,8]]},
  order:{nb:[[0,1,2,3,4,7],[0,1,2,3,4,5],[7,8,6,3,4,5]],en:[[1,2,4,0,3,7],[1,2,4,0,5,3],[6,7,8,5,3,4]]}},
 {id:'bursdag',name:'Bursdagsfesten',image:art+'bursdagsfesten.webp',alt:'Et bursdagsbord i en hage med pynt og fargede stoler.',
  words:[
   O('cake',42.5,50.5,'kake','cake','Se midt på bordet, litt til venstre, på det høye fatet.',14,15),
   O('balloon',82.5,18,'ballong','balloon','Se opp over ryggen på den grønne stolen.',13,18),
   O('gift',70,62.5,'gave','present','Se på bordet foran den grønne stolen.',14,14),
   O('hat',12.5,71,'festhatt','party hat','Se helt til venstre på bordet, foran blomstene.',9,11),
   O('whistle',53.6,72,'fløyte','whistle','Se på duken mellom kakefatet og gaven.',10,9),
   O('straw',28.05,55.5,'sugerør','straw','Se i glasset til venstre for kakefatet.',7,9),
   O('gate',61,40,'hageport','gate','Se bak kakefatet, der stien fører ut av hagen.',16,16),
   O('bunting',58,18,'vimpler','bunting','Se etter små trekanter på snora over bordet.',29,11),
   O('seat-cushion',82,87,'sittepute','seat cushion','Se på benken til høyre, rett under bordkanten.',25,15)],
  legacyOrder:{nb:[[0,1,2],[3,4,5],[8,6,7]],en:[[0,2,1],[3,5,4],[6,8,7]]},
  order:{nb:[[0,1,2,3,4,7],[0,1,2,8,6,7],[3,4,5,8,6,7]],en:[[0,2,1,3,4,7],[0,2,1,8,6,7],[3,5,4,8,6,7]]}},
 {id:'gaard',name:'Gårdstunet',image:art+'gaardstunet.png',alt:'Gårdstun med rød låve, frukthage og et tregjerde.',
  words:[
   O('hen',84,61,'høne','hen','Se i gresset ved gjerdet til høyre.',10,14),
   O('bucket',37.6,51.4,'bøtte','bucket','Se på steintrappa i låvedøra.',8,10),
   O('basket',67.8,66.5,'kurv','basket','Se oppå stubben.',10,13),
   O('wheelbarrow',25,71,'trillebår','wheelbarrow','Se på stien foran låven.',18,14),
   O('rake',52.8,53,'rive','rake','Se ved låveveggen mellom døra og frukthagen.',6,17),
   O('lantern',74,34.4,'lykt','lantern','Se under kroken på trestolpen.',7,13),
   O('window',19,33,'vindu','window','Se til venstre for låvedøra.',15,18),
   O('roof',47,14,'låvetak','barn roof','Se opp på låven, over den røde veggen.',26,13),
   O('fence',90,53,'tregjerde','fence','Se helt til høyre, bak høna.',13,19)],
  legacyOrder:{nb:[[0,1,2],[3,4,5],[8,7,6]],en:[[1,2,0],[5,4,3],[6,8,7]]},
  order:{nb:[[0,1,2,3,5,7],[0,1,2,3,4,5],[8,7,6,3,4,5]],en:[[1,2,0,3,5,7],[1,2,0,5,4,3],[6,8,7,5,4,3]]}}
];
let pictureRelease=null;
let dlg,origin,onReturn,lang='nb',scene=null,run=null,all,errors=0,hinted=false,last=null,storageFailed=false,speechRevision=0,selected=null;
const el=(s)=>dlg.querySelector(s);
const title=()=>lang==='nb'?'Finn ordene':'Find the Words';
const safeGrade=()=>{try{return typeof currentGrade==='function'?currentGrade():2}catch(_){return 2}};
const read=()=>{
 const safe={version:4,nb:{},en:{},recent:{}};
 try{
  const raw=JSON.parse(root.localStorage.getItem(KEY));
  if([1,2,3,4].includes(raw?.version))for(const locale of ['nb','en'])for(const s of scenes){
   if(raw[locale]?.[s.id])safe[locale][s.id]=clean(raw[locale][s.id],s,locale,raw.version<4);
  }
  for(const locale of ['nb','en'])if(scenes.some(s=>s.id===raw?.recent?.[locale]))safe.recent[locale]=raw.recent[locale];
 }catch(_){}
 return safe;
};
const roundWords=(s,locale,r)=>s.order[locale][r].map(i=>s.words[i]);
function clean(data,s,locale,legacySave=false){
 const total=s.order[locale].length;
 const oldRound=Number.isInteger(data?.r)&&data.r>=0&&data.r<total?data.r:0;
 // The approved birthday layout moves the old table-detail words to the third round.
 const r=legacySave&&s.id==='bursdag'&&oldRound===1?2:oldRound;
 const allowed=roundWords(s,locale,r).map(w=>w.id);
 const legacy=[0,1,2,3].includes(data?.i)?data.i:0;
 const found=Array.isArray(data?.found)?[...new Set(data.found)].filter(id=>allowed.includes(id)):(legacySave?s.legacyOrder[locale][oldRound].map(i=>s.words[i].id):allowed).slice(0,legacy).filter(id=>allowed.includes(id));
 const done=Array.from({length:total},(_,i)=>data?.done?.[i]===true);
 if(found.length===allowed.length)done[r]=true;
 return {r,found,done};
}
function save(){
 (all[lang]??={})[scene.id]={...run,found:[...run.found],done:[...run.done]};
 try{root.localStorage.setItem(KEY,JSON.stringify(all));storageFailed=false}catch(_){storageFailed=true}
}
const words=()=>scene?roundWords(scene,lang,run.r):[];
const countWords=()=>words().length;
const roundComplete=()=>run.found.length===countWords();
const pending=()=>words().filter(w=>!run.found.includes(w.id));
function stop(){
 speechRevision++;
 try{if(typeof root.stopSpeech==='function')root.stopSpeech();else root.speechSynthesis?.cancel?.()}catch(_){}
}
function feedback(text,mood='idle',word){
 const p=el('.bjp-say');
 if(!p)return;
 p.replaceChildren();
 if(word){const quoted=doc.createElement('em');quoted.lang=lang;quoted.textContent=word[lang];p.append(quoted,': ');}
 p.append(text+(storageFailed?' Fremgangen kunne ikke lagres.':''));
 const actor=el('.bjp-actor');
 if(actor&&mood!=='idle')root.LARIA_TROLL_ACTOR?.mood?.(actor,mood,{say:false});
}
function speakLocal(text,speechLang,onError){
 try{
  const s=root.speechSynthesis;
  if(!s||typeof root.SpeechSynthesisUtterance!=='function')throw 0;
  const tag=speechLang==='en'?'en-GB':'nb-NO';
  const list=s.getVoices?.()||[];
  const langOK=v=>(speechLang==='en'?/^en(?:-|_|$)/i:/^(?:nb|no|nn)(?:-|_|$)/i).test(v.lang);
  const voices=list.filter(v=>v.localService&&langOK(v));
  if(list.length&&!voices.length)throw 0;
  const u=new root.SpeechSynthesisUtterance(text);u.lang=tag;u.rate=safeGrade()<=2?.86:.94;
  const voice=voices.find(v=>v.lang.toLowerCase()===tag.toLowerCase())||voices[0];if(voice)u.voice=voice;
  const revision=speechRevision;
  u.onerror=()=>{if(dlg.open&&speechRevision===revision)onError?.()};
  s.speak(u);
 }catch(_){onError?.()}
}
function readWord(id){
 const word=words().find(w=>w.id===id);if(!word)return;
 if(!run.found.includes(id)){
  if(selected!==id){selected=id;errors=0;hinted=false;refresh()}
  feedback('Finn den i bildet.','idle',word);
 }
 stop();
 speakLocal(word[lang],lang,()=>feedback('Opplesing på dette språket er ikke tilgjengelig her. Du kan lese ordet på skjermen.'));
}
function help(){
 const w=pending().find(x=>x.id===selected);
 if(!w){if(!roundComplete())feedback(invitation);return}
 hinted=true;feedback(w.hint,'hint',w);
}
function actorMarkup(celebration=false){
 const actor=root.LARIA_TROLL_ACTOR;
 const id=actor?.choice?.()||'storesoster';
 const src=actor?.source?.(id)||'./assets/troll-b/gangemagi-troll/storesoster.webp';
 const label=actor?.label?.(id)||'Storesøster';
 const figure='<div class="bjp-actor laria-troll-host laria-troll-actor" data-troll="'+id+'" data-laria-troll-mood="idle" aria-hidden="true"><img class="laria-premium-troll-art" alt="" src="'+src+'"></div>';
 return celebration?figure:'<div class="bjp-companion">'+figure+'<div class="bjp-dialogue"><span class="bjp-speaker">'+label+'</span><p class="bjp-say" role="status" aria-live="polite"></p></div></div>';
}
const winHeadline=()=>lang==='en'?'You did it!':'Du klarte det!';
const winDetails=()=>lang==='en'?'You found all six words.':'Du fant alle seks ordene.';
const winLine=()=>winHeadline()+' '+winDetails();
const lastRound=()=>run.r===scene.order[lang].length-1;
const nextLabel=()=>lang==='en'?(lastRound()?'Next picture':'Next round'):(lastRound()?'Neste bilde':'Neste runde');
function finishMarkup(){
 return '<div class="bjp-finale" hidden lang="'+lang+'"><div class="bjp-winCompanion"><span class="bjp-winSpark s1" aria-hidden="true"></span><span class="bjp-winSpark s2" aria-hidden="true"></span><span class="bjp-winSpark s3" aria-hidden="true"></span>'+actorMarkup(true)+'</div>'+
  '<div class="bjp-winCard"><p id="bjp-win-line" class="bjp-win-line" role="status"><strong></strong> <span></span></p>'+
  '<button type="button" class="bjp-primary bjp-next" aria-describedby="bjp-win-line" data-act="next"></button></div></div>';
}
function celebrate(){
 const host=el('.bjp-finale .bjp-actor');
 root.LARIA_TROLL_ACTOR?.mood?.(host,'celebrate',{say:false});
 // The picture and written line still celebrate when sound is turned off or
 // the device has no suitable local voice.
 if(root.LARIA_TALLVIKA_BRIDGE?.state?.()?.preferences?.sound!==false)speakLocal(winLine(),lang);
}
function top(trail){
 return '<header class="bjp-top"><button type="button" class="bjp-back" data-act="back" aria-label="Tilbake til spillet">‹ <span>Tilbake</span></button>'+
  '<div><p class="bjp-kicker">'+(lang==='nb'?'Norsk':'Engelsk')+' · Bildejakt</p><h2 id="bjp-title">'+title()+'</h2>'+trail+'</div></header>';
}
function chooser(focusId){
 stop();last=null;selected=null;
 dlg.classList.remove('bjp-in-round','bjp-round-done');
 dlg.innerHTML='<div class="bjp-chooser">'+top('')+
 '<p class="bjp-intro">Hvor vil du lete?</p><div class="bjp-cards">'+scenes.map(s=>{
  const flags=clean(all[lang]?.[s.id],s,lang).done;
  const done=flags.filter(Boolean).length;
  return '<button type="button" data-scene="'+s.id+'" class="bjp-card"><img src="'+s.image+'" alt="" width="1448" height="1086">'+
   '<span>'+s.name+' <small>'+done+' av '+flags.length+' runder<span class="bjp-card-stamps" aria-hidden="true">'+flags.map(done=>'<i'+(done?' class="is-complete"':'')+'></i>').join('')+'</span></small></span></button>';
 }).join('')+'</div></div>';
 (focusId?el('[data-scene="'+focusId+'"]'):el('.bjp-back'))?.focus({preventScroll:true});
}
function targets(){
 const active=words();
 return [...active,...(scene.alternates||[]).filter(o=>active.some(w=>w.id===o.for))].map(o=>
  '<button type="button" class="bjp-spot" data-obj="'+o.id+'" data-accept="'+(o.for||o.id)+'"'+
  ' style="--x:'+o.x+'%;--y:'+o.y+'%;--w:'+o.w+'%;--h:'+o.h+'%" lang="'+(lang==='en'?'en':'nb')+'" aria-label="'+o[lang]+'"></button>').join('');
}
const icons={
 sound:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z M16 9c2 2 2 4 0 6 M18 6c4 4 4 8 0 12"/></svg>',
 check:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>'
};
const invitation='Velg et ord. Finn det i bildet.';
function mount(){
 dlg.classList.add('bjp-in-round');
 dlg.innerHTML='<div class="bjp-frame"><div class="bjp-hud"><button type="button" class="bjp-back" data-act="back" aria-label="Tilbake">‹ <span>Tilbake</span></button>'+
 '<div class="bjp-meter" role="progressbar" aria-valuemin="0" aria-valuemax="3" aria-valuenow="0" aria-label="Funnet"><b aria-hidden="true">★</b><span><i></i></span></div><span class="bjp-round"></span><button type="button" data-act="scenes" class="bjp-switch">Bytt bilde</button></div>'+
 '<section class="bjp-sheet"><header class="bjp-plate"><p class="bjp-kicker">'+(lang==='nb'?'Norsk':'Engelsk')+' · '+scene.name+'</p><h2 id="bjp-title">'+title()+'</h2></header>'+
 '<div class="bjp-game"><figure class="bjp-art" aria-label="Motiv: '+scene.name+'">'+
 '<img class="bjp-photo" src="'+scene.image+'" alt="'+scene.alt+'" width="1448" height="1086" draggable="false">'+targets()+finishMarkup()+'</figure>'+
 '<div class="bjp-panel"><section class="bjp-checklist"><div class="bjp-wordhead"><strong>Finn disse</strong><span class="bjp-count" aria-live="polite"></span></div><div class="bjp-words"></div></section>'+
 '<div class="bjp-help">'+actorMarkup()+'<button type="button" class="bjp-hint" data-act="hint"><b aria-hidden="true">✦</b>Hint</button></div>'+
 '</div></div></section></div>';
 mountWords();refresh();
 feedback(roundComplete()?'Så fint! Du fant alle ordene.':invitation);
 el('.bjp-back')?.focus({preventScroll:true});
}
function mountWords(){
 el('.bjp-words').innerHTML=words().map(w=>'<button type="button" data-read="'+w.id+'" class="bjp-word"'+(w[lang].split(' ').some(token=>token.length>=10)?' data-long-word':'')+'><span lang="'+lang+'">'+w[lang]+'</span><i></i></button>').join('');
}
function mountTargets(){
 const art=el('.bjp-art');
 art.querySelectorAll('.bjp-spot').forEach(n=>n.remove());
 art.insertAdjacentHTML('beforeend',targets());
}
function refresh(){
 const count=run.found.length,done=roundComplete();
 el('.bjp-round').textContent='Runde '+(run.r+1)+' av '+scene.order[lang].length;
 el('.bjp-count').textContent=count+' av '+countWords();
 el('.bjp-wordhead strong').textContent=done?'Alle ordene funnet!':'Finn disse';
 const m=el('.bjp-meter');m.setAttribute('aria-valuemax',countWords());m.setAttribute('aria-valuenow',count);dlg.dataset.wordCount=countWords();m.querySelector('i').style.width=count/countWords()*100+'%';
 el('[data-act="hint"]').hidden=done;
 el('.bjp-help').hidden=done;
 el('.bjp-finale').hidden=!done;
 el('.bjp-win-line strong').textContent=done?winHeadline():'';
 el('.bjp-win-line span').textContent=done?winDetails()+(storageFailed?' '+(lang==='en'?'Progress could not be saved.':'Fremgangen kunne ikke lagres.'):''):'';
 dlg.classList.toggle('bjp-round-done',done);
 const nextButton=el('[data-act="next"]');nextButton.textContent=nextLabel();nextButton.setAttribute('aria-label',nextLabel());
 for(const b of dlg.querySelectorAll('.bjp-spot')){
  b.disabled=done||!selected;b.classList.toggle('bjp-found',b.dataset.obj===last);
 }
 for(const b of dlg.querySelectorAll('.bjp-word')){
  const w=words().find(w=>w.id===b.dataset.read),parsed=run.found.includes(w.id);
  b.classList.toggle('is-found',parsed);
  const active=!parsed&&w.id===selected;
  b.classList.toggle('is-selected',active);b.setAttribute('aria-pressed',String(active));
  b.setAttribute('aria-label',(parsed?'Hør ':'Velg ')+w[lang]+(parsed?', funnet':''));
  b.querySelector('i').innerHTML=parsed?icons.check:icons.sound;
 }
}
function choose(id,advance=true){
 const s=scenes.find(x=>x.id===id);if(!s)return;
 stop();scene=s;run=clean(all[lang]?.[scene.id],scene,lang);errors=0;hinted=false;last=null;selected=null;
 if(advance&&roundComplete()){run.r=(run.r+1)%s.order[lang].length;run.found=[]}
 all.recent[lang]=s.id;save();mount();dlg.scrollTop=0;
}
function next(){
 if(!roundComplete())return;
 if(lastRound()){choose(scenes[(scenes.indexOf(scene)+1)%scenes.length].id);el('.bjp-word')?.focus({preventScroll:true});return}
 stop();run.r++;run.found=[];errors=0;hinted=false;last=null;selected=null;
 save();mountWords();mountTargets();refresh();feedback(invitation);el('.bjp-word').focus({preventScroll:true});
}
function miss(){
 if(!pending().length)return;
 if(!selected){feedback(invitation);return}
 errors++;
 if(errors>=2&&!hinted){help();return}
 if(!hinted)feedback('Ikke helt. Prøv igjen.','support');
}
function pick(b){
 if(roundComplete())return;
 const w=pending().find(x=>x.id===selected);
 if(!w||b.dataset.accept!==w.id){miss();return}
 const hadFocus=doc.activeElement===b;
 stop();last=b.dataset.obj;run.found.push(w.id);errors=0;hinted=false;selected=null;
 const done=roundComplete();
 if(done)run.done[run.r]=true;
 save();refresh();
 if(done)celebrate();
 else feedback('Riktig! Velg et nytt ord.');
 if(hadFocus)el(done?'[data-act="next"]':'.bjp-word:not(.is-found)')?.focus({preventScroll:true});
}
function close(){if(dlg?.open)dlg.close()}
function back(){
 if(!dlg.classList.contains('bjp-in-round')&&scene){
  mount();el('.bjp-switch')?.focus({preventScroll:true});return;
 }
 close();
}
function startingScene(){
 const preferred=all.recent[lang];
 const saves=all[lang];
 const prior=scenes.find(s=>saves[s.id]?.found.length)||scenes.find(s=>saves[s.id]?.done.some(Boolean));
 return preferred||prior?.id||scenes[0].id;
}
function open(options={}){
 if(dlg?.open)return false;
 if(!dlg){
  dlg=doc.createElement('dialog');dlg.id='laria-bildejakt-pilot';dlg.className='bjp';dlg.setAttribute('aria-labelledby','bjp-title');
  // WebKit can send the compatibility click to a nearby button even
  // when the finger lifted on another object or on blank artwork.
  dlg.addEventListener('pointerdown',()=>{pictureRelease=null},true);
  dlg.addEventListener('pointercancel',()=>{pictureRelease=null},true);
  dlg.addEventListener('pointerup',e=>{
   if(!e.isPrimary||e.button!==0)return;
   const art=el('.bjp-art');
   if(!art)return;
   const hit=doc.elementFromPoint(e.clientX,e.clientY);
   const spot=hit?.closest('.bjp-spot');
   pictureRelease={art,spot,when:root.performance.now()};
  },true);
  dlg.addEventListener('click',e=>{
   const release=pictureRelease;pictureRelease=null;
   const b=e.target.closest('button');
   if(!b){if(e.target.closest('.bjp-art'))miss();return}
   if(!dlg.contains(b))return;
   if(b.dataset.scene){choose(b.dataset.scene);return}
   if(b.dataset.obj){
    // Enter, Space and assistive activation have no pointer-derived click count.
    if(e.detail>0&&release?.art===b.closest('.bjp-art')&&
       root.performance.now()-release.when<700&&release.spot!==b){miss();return}
    pick(b);return;
   }
   if(b.dataset.read){readWord(b.dataset.read);return}
   switch(b.dataset.act){
    case 'back':back();break;
    case 'scenes':if(scene)chooser(scene.id);break;
    case 'next':next();break;
    case 'hint':help();break;
   }
  });
  dlg.addEventListener('cancel',e=>{e.preventDefault();back()});
  dlg.addEventListener('close',()=>{
   stop();pictureRelease=null;scene=null;run=null;const target=origin,callback=onReturn;origin=null;onReturn=null;
   callback?.();if(target?.isConnected&&target.getClientRects().length)target.focus({preventScroll:true});
  });
  doc.body.append(dlg);
 }
 lang=options.lang==='en'?'en':'nb';dlg.dataset.lang=lang;origin=options.origin||doc.activeElement;onReturn=options.onReturn;
 stop();all=read();storageFailed=false;choose(startingScene());dlg.showModal();el('.bjp-back').focus({preventScroll:true});return true;
}
root.LARIA_BILDEJAKT_PILOT=Object.freeze({open,close,enabled});
})(window);
