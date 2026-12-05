/* Nordlysleirens to jakter. Ren presentasjon; rundelogikk og data har egne eiere. */
(function(root){
  'use strict';
  const doc=root.document;
  const GAME={
    flag:{name:'Flaggjakten',label:'Flaggenes verden',lead:'Kjenn igjen flagg, se hva som skiller dem og finn landene på kartet.',helper:'Se på former og farger før du velger.',station:'Speiderbordet'},
    capital:{name:'Hovedstadsjakten',label:'Postkort fra verden',lead:'Bli kjent med hovedsteder. Koble byen til landet og se hvor den ligger.',helper:'Se etter spor som kobler byen til landet.',station:'Postkortet'}
  };
  const levels=[['nordic','Norden'],['europe','Europa'],['world','Verden']];
  const levelAlias={norden:'nordic',europa:'europe',verden:'world'};
  const types={
    'flag-country':'Finn landet', 'country-flag':'Finn flagget','similar-flags':'Se forskjellen','flag-map':'Finn landet på kartet',
    'country-capital':'Finn hovedstaden','capital-country':'Finn landet','capital-pairs':'Koble land og by','map-capital':'Finn byen på kartet'
  };
  const signs={
    flag:'<path d="M5 21V3m0 1c4-4 9 3 14-1v11c-5 4-10-3-14 1"/>',
    capital:'<path d="M3 7l5-3 7 3 6-3v13l-6 3-7-3-5 3zM8 4v13m7-10v13"/><path d="M16 4v3"/>',
    back:'<path d="m14 18-6-6 6-6"/>', next:'<path d="m9 18 6-6-6-6"/>',
    help:'<path d="M12 2l2.7 7.3L22 12l-7.3 2.7L12 22l-2.7-7.3L2 12l7.3-2.7z"/>',
    audio:'<path d="M3 10v4h4l4 4V6l-4 4zm11-2a6 6 0 010 8m3-11a10 10 0 010 14"/>',
    found:'<path d="m5 12 4 4 10-10"/>',
    region:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18m-9-9c5 4 5 14 0 18-5-4-5-14 0-18z"/>',
    stamp:'<path d="M4 4h16v16H4zM4 8H2m2 4H2m2 4H2m22-8h-4m4 4h-4m4 4h-4M8 4V2m4 2V2m4 2V2M8 22v-2m4 2v-2m4 2v-2"/><path d="m7 15 3-4 3 3 2-3 2 4"/>'
  };
  const sym=name=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(signs[name]||'')+'</svg>';
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const safeSrc=x=>/^(?:\.\/)?assets\/[\w./-]+\.(?:svg|webp|png|jpg)$/i.test(x||'')&&!String(x).includes('..')?x:'';
  const isId=x=>/^[a-z][a-z0-9-]{0,30}$/i.test(x||'');
  const regionName=r=>levels.find(([id])=>id===(levelAlias[r]||r))?.[1]||'Norden';
  const action=(a,x,cls='',extra='')=>'<button type="button" class="gh-btn '+cls+'" data-geo-hunt-action="'+a+'" '+extra+'>'+x+'</button>';
  const next=label=>action('next','<span>'+label+'</span>'+sym('next'),'gh-primary');
  function flag(id,src,alt='',cls='',description=''){
    const image=safeSrc(src),fallback=description||'Flaggbildet mangler';
    return '<span class="gh-flag '+cls+'"'+(alt?' role="img" aria-label="'+esc(alt)+'"':' aria-hidden="true"')+'>'+
      '<span class="gh-flag-fallback" aria-hidden="true">'+esc(fallback)+'</span>'+
      (image?'<img src="'+esc(image)+'" alt="" draggable="false">':'')+'</span>';
  }

  let dlg=null, state=null, mode=null, data=[], byId=new Map(), origin=null, bridge=null, engine=null;
  let selectedPair='', lastStorageError=false, focusOnClose=false, staticMode=false;
  const country=id=>byId.get(String(id||'').toLowerCase())||{};
  const qFlag=q=>q.flagSrc||q.visual?.flagSrc||country(q.countryId).flagSrc;
  const labelOf=q=>q.countryName||country(q.countryId).name||'';
  const capitalOf=q=>q.capital||country(q.countryId).capital||'';
  const ask=(q)=>q?.prompt||'';
  const labels={nordic:'Start i nabolaget',europe:'Utforsk flere land',world:'Se hele verden'};
  const options=()=>({grade:Number(bridge.grade?.()||0)||undefined});
  const afford=()=>root.matchMedia?.('(prefers-reduced-motion: reduce)').matches!==true;

  function loadData(){
    const source=bridge.countries?.()||[];
    data=Array.isArray(source)?source:Object.values(source);
    byId=new Map(data.filter(c=>isId(c.id)).map(c=>[String(c.id).toLowerCase(),c]));
  }
  function setup(){
    if(dlg)return dlg;
    dlg=doc.createElement('dialog');
    dlg.className='laria-geo-hunt';
    dlg.id='laria-geo-hunt';
    dlg.setAttribute('aria-labelledby','gh-title');
    dlg.addEventListener('click',onClick);
    dlg.addEventListener('error',event=>{
      const img=event.target;
      if(!img?.matches('.gh-flag>img'))return;
      img.hidden=true;
      const host=img.parentElement;
      if(host?.getAttribute('role')==='img'){
        host.setAttribute('aria-label',host.querySelector('.gh-flag-fallback').textContent);
      }
    },true);
    dlg.addEventListener('cancel',event=>{
      event.preventDefault();
      close();
    });
    dlg.addEventListener('close',()=>{
      if(!dlg.open)finishClose();
    });
    doc.body.append(dlg);
    return dlg;
  }
  function open(kind,entryButton){
    engine=root.LARIA_GEO_HUNT_ENGINE;bridge=root.LARIA_GEO_HUNT_BRIDGE;
    if(!engine?.initial||!bridge?.countries||!(Object.hasOwn(GAME,kind)))return false;
    mode=kind;
    origin=entryButton?.focus?entryButton:doc.activeElement;
    loadData();
    if(!data.length)return false;
    lastStorageError=false;selectedPair='';staticMode=false;focusOnClose=true;
    state=engine.initial(mode,data,bridge.state?.(mode),options());
    const modal=setup();
    render('title');
    if(!modal.open)modal.showModal();
    modal.querySelector('#gh-title')?.focus({preventScroll:true});
    return true;
  }
  function finishClose(){
    if(!focusOnClose)return;
    bridge?.stopSpeech?.();
    const former=origin;
    origin=null;selectedPair='';focusOnClose=false;
    if(former?.isConnected)former.focus({preventScroll:true});
  }
  function close(){
    if(!dlg?.open)return;
    dlg.close();
    finishClose();
  }
  function store(){
    try{lastStorageError=bridge.save?.(mode,state)===false}catch(_){lastStorageError=true}
  }

  function troll(){
    const actor=root.LARIA_TROLL_ACTOR;
    let id=bridge.selectedTroll?.()||actor?.choice?.()||'lillesoster';
    if(!isId(id))id='lillesoster';
    const src=safeSrc(actor?.source?.(id))||'./assets/troll-b/gangemagi-troll/'+
      (['storesoster','lillesoster','lillebror'].includes(id)?id:'lillesoster')+'.webp';
    return '<span class="gh-troll laria-troll-host laria-troll-actor" data-troll="'+esc(id)+'" data-laria-troll-mood="idle">'+
      '<img class="laria-premium-troll-art" src="'+esc(src)+'" alt="" width="52" height="88" draggable="false"></span>';
  }

  function hud(view){
    const playing=['question','correct','discover'].includes(view.phase);
    const card=view.phase==='discover'?engine.discovery?.(state,data,options()):null;
    const index=Number(card?.index||view.index)||0,total=Number(card?.total||view.total)||0;
    const progress=playing&&total>0
      ?'<div class="gh-progress" role="progressbar" aria-label="Fremdrift" aria-valuemin="0" aria-valuemax="'+total+
       '" aria-valuenow="'+Math.min(index,total)+'"><span class="gh-count">'+Math.min(index,total)+' av '+total+
       '</span><span class="gh-meter" aria-hidden="true"><i style="--gh-meter:'+Math.min(100,Math.round(index*100/total))+'%"></i></span></div>'
      :'<span class="gh-zone">'+(playing?esc(regionName(view.region)):'Nordlysleiren')+'</span>';
    return '<header class="gh-hud">'+action('close',sym('back')+'<span>Tilbake</span>','gh-back','aria-label="Tilbake til Geografi"')+
      '<div class="gh-title-wrap"><span aria-hidden="true">'+sym(mode)+'</span><h1 id="gh-title" tabindex="-1">'+GAME[mode].name+'</h1></div>'+progress+'</header>';
  }
  function iconFeature(kind){
    return '<div class="gh-feature gh-feature-'+kind+'" aria-hidden="true">'+
      '<div class="gh-compass">✦</div><div class="gh-feature-icon">'+sym(kind)+'</div>'+
      '<div class="gh-orbit gh-orbit-a"></div><div class="gh-orbit gh-orbit-b"></div>'+
      '<div class="gh-spark gh-spark-a">✧</div><div class="gh-spark gh-spark-b">✧</div></div>';
  }
  function menu(view){
    const unlocked=(view.unlocked||state.progress?.unlocked||['nordic']).map(v=>levelAlias[v]||v);
    return '<main class="gh-menu"><div class="gh-intro">'+iconFeature(mode)+
      '<div><p class="gh-eyebrow">'+GAME[mode].label+'</p><h2>Velg hvor du vil lete</h2><p>'+GAME[mode].lead+'</p></div></div>'+
      '<div class="gh-levels" aria-label="Velg område">'+levels.map(([id,name],i)=>{
        const locked=!unlocked.includes(id)&&i!==0;
        const before=levels[i-1]?.[1]||'';
        return action('start','<span class="gh-level-number" aria-hidden="true">'+(i+1)+'</span><span><b>'+name+
          '</b><small>'+esc(locked?'Øv i '+before+' først':labels[id])+'</small></span>'+sym('next'),
          'gh-level '+(i===0?'gh-level-first':''),'data-region="'+id+'"'+(locked?' disabled':''));
      }).join('')+'</div>'+
      (view.canResume||view.canReview?'<div class="gh-menu-actions">'+
        (view.canResume?action('resume','Fortsett jakten','gh-primary'):'')+
        (view.canReview?action('review','Øv på det som var vanskelig','gh-quiet'):'')+'</div>':'')+
      (state.notice==='not-enough-questions'?'<p role="status">Dette området er ikke klart ennå. Velg et annet område.</p>':'')+'</main>';
  }
  function scoutCard(q,view){
    const region=esc(regionName(view.region));
    const phase=view.phase;
    const goal=['flag-country','flag-map'].includes(q.type);
    const title=mode==='capital'
      ?(q.type==='capital-country'?capitalOf(q):q.type==='capital-pairs'?'Land og by':q.type==='map-capital'?capitalOf(q):labelOf(q))
      :(['country-flag','similar-flags'].includes(q.type)?labelOf(q):'Hvilket land?');
    const reveal=['country-flag','similar-flags'].includes(q.type)||phase==='correct';
    const target=phase==='correct'?labelOf(q):title;
    let centerpiece='';
    if(mode==='flag'){
      const showImage=goal||phase==='correct';
      centerpiece=showImage
        ?'<div class="gh-foldout"><div class="gh-pin"></div>'+flag(q.countryId,qFlag(q),
          reveal?'Flagget til '+labelOf(q):(q.flagDescription||country(q.countryId).flagDescription||'Flagget du skal kjenne igjen.'),'gh-hero-flag',q.flagDescription||country(q.countryId).flagDescription)+'</div>'
        :'<div class="gh-country-ticket">'+sym('flag')+'<strong>'+esc(title)+'</strong></div>';
    }else{
      const showCity=q.type==='capital-country'||q.type==='map-capital'||phase==='correct';
      const main=phase==='correct'?capitalOf(q):target;
      centerpiece='<div class="gh-postcard"><div class="gh-postmark" aria-hidden="true">'+sym('stamp')+'</div>'+
        '<strong>'+esc(main)+'</strong><span>'+esc(showCity?'Hovedstad':'Land')+'</span>'+
        '<i aria-hidden="true"></i><i aria-hidden="true"></i></div>';
    }
    return '<div class="gh-scoutcard"><div class="gh-vignette-label"><span>'+esc(GAME[mode].station)+'</span><span>'+region+'</span></div>'+
      centerpiece+'</div>';
  }

  const rings=g=>g?.type==='Polygon'?g.coordinates:g?.type==='MultiPolygon'?g.coordinates.flat():[];
  const valid=p=>p?.length>=2&&Number.isFinite(Number(p[0]))&&Number.isFinite(Number(p[1]));
  const point=c=>Array.isArray(c.capitalPoint)&&valid(c.capitalPoint)?c.capitalPoint:
    Number.isFinite(c.capitalPoint?.lon)&&Number.isFinite(c.capitalPoint?.lat)
    ?[c.capitalPoint.lon,c.capitalPoint.lat]:null;
  const related=(c,r)=>r==='world'||(r==='europe'&&c.continent==='Europa')||(r==='nordic'&&(c.region==='norden'||c.region==='nordic'));
  const safeNum=n=>Number.isFinite(n)?Number(n.toFixed(2)):0;
  function miniMap(q,view,{cities=false,label=false,pin=false}={}){
    const region=levelAlias[view.region]||view.region||'nordic';
    const source=(q.choices||[]).map(c=>country(c.id)).filter(c=>c.id);
    const show=new Set(source.map(c=>c.id));
    const actual=country(q.countryId);
    if(pin&&actual.id){source.length=0;source.push(actual);show.clear();show.add(actual.id);}
    const all=data.filter(c=>related(c,region)||show.has(c.id));
    const extent=source.flatMap(c=>[...(cities&&point(c)?[point(c)]:[]),...rings(c.geometry).flat().filter(valid)]);
    if(!extent.length)return '';
    const geographic=region==='nordic'?[-29,33,52.8,73.5]:region==='europe'?[-29,46,30,72]:[-180,180,-62,81];
    let [left,right,bottom,top]=geographic;
    // Nordic territories north of 73° and distant overseas rings don't set the
    // zoom. Retain all relevant boundaries (the SVG viewport clips the rest).
    if(cities&&source.every(c=>point(c))&&region==='world'){
      const longs=source.map(c=>point(c)[0]),lats=source.map(c=>point(c)[1]);
      if(Math.max(...longs)-Math.min(...longs)<120){
        left=Math.max(-180,Math.min(...longs)-10);right=Math.min(180,Math.max(...longs)+10);
        bottom=Math.max(-70,Math.min(...lats)-8);top=Math.min(86,Math.max(...lats)+8);
      }
    }
    const W=500,H=262;
    const strength=region==='nordic'?.47:region==='europe'?.68:1;
    const scale=Math.min((W-28)/Math.max(12,(right-left)*strength),(H-24)/Math.max(8,top-bottom));
    const cx=(left+right)/2,cy=(bottom+top)/2;
    const project=([x,y])=>[safeNum(W/2+(Number(x)-cx)*scale*strength),safeNum(H/2+(cy-Number(y))*scale)];
    const dPath=geometry=>rings(geometry).map(r=>r.filter(valid).map((p,i)=>{
      const [x,y]=project(p);return (i?'L':'M')+x+' '+y;
    }).join(' ')+' Z').join(' ');
    const useInteractive=['question','correct'].includes(view.phase)&&!pin;
    const drawn=all.filter(c=>c.geometry).map(c=>{
      const choice=show.has(c.id)&&!cities;
      const cls='gh-country'+(choice?' gh-country-choice':'')+(choice&&state.selectedId===c.id?(view.phase==='correct'?' gh-correct':' gh-wrong'):'');
      return '<path class="'+cls+'" d="'+dPath(c.geometry)+'"'+(choice&&useInteractive&&view.phase==='question'?
        ' data-geo-hunt-action="answer" data-id="'+esc(c.id)+'"':'')+'></path>';
    }).join('');
    const dots=cities?source.filter(c=>point(c)).map((c,i)=>{
      const [x,y]=project(point(c));
      if(x<0||x>W||y<0||y>H)return '';
      const cls='gh-city'+(state.selectedId===c.id?(view.phase==='correct'?' gh-correct':' gh-wrong'):'');
      const title=pin||label?'<title>'+esc(c.capital)+'</title>':'';
      return '<g class="'+cls+'" transform="translate('+x+' '+y+')"'+(!pin&&view.phase==='question'?
        ' data-geo-hunt-action="answer" data-id="'+esc(c.id)+'"':'')+'>'+title+
        '<circle class="gh-map-hit" r="18"/><circle r="8"/>'+
        (pin?'':'<text x="0" y=".34em">'+(i+1)+'</text>')+'</g>';
    }).join(''):'';
    const grid=[1,2,3,4,5,6].map(i=>'<path d="M0 '+(i*36)+'H500 M'+(i*72)+' 0V262"/>').join('');
    return '<figure class="gh-map"><svg viewBox="0 0 500 262" aria-hidden="true"><g class="gh-map-grid">'+grid+
      '</g><g fill-rule="evenodd">'+drawn+'</g>'+dots+'</svg><figcaption>'+
      (pin?'Kartpunkt for '+esc(actual.capital||'byen'):'Kartutsnitt · bruk kartet eller knappene')+'</figcaption></figure>';
  }

  function flagChoice(q,c,i,disabled){
    const clean=country(c.id);
    const index=i+1;
    const desc=c.flagDescription||clean.flagDescription;
    const text='Flagg '+index+(desc?': '+desc:'');
    return action('answer',flag(c.id,c.flagSrc||clean.flagSrc,'','gh-pick-flag',desc)+
      '<span class="gh-flag-number" aria-hidden="true">'+index+'</span>',
      answerClass(c.id,'gh-choice-flag'),'data-id="'+esc(c.id)+'" aria-label="'+esc(text)+'"'+(disabled?' disabled':''));
  }
  function answerClass(id, extra=''){
    if(state.selectedId===id)return 'gh-answer '+extra+(state.phase==='correct'?' gh-correct':' gh-wrong');
    if(state.attempts?.includes?.(id)&&state.phase==='question')return 'gh-answer '+extra+' gh-tried';
    return 'gh-answer '+extra;
  }
  function ordinaryAnswers(q,view){
    const map=q.type==='flag-map'||q.type==='map-capital';
    const lock=view.phase==='correct', flags=['country-flag','similar-flags'].includes(q.type);
    return '<div class="gh-answers'+(flags?' gh-flag-answers':'')+'" role="group" aria-label="Svaralternativer">'+
      (q.choices||[]).map((c,i)=>{
        if(flags)return flagChoice(q,c,i,lock);
        const prefix=q.type==='map-capital'?'<span class="gh-answer-letter">'+(i+1)+'</span>':'';
        const name=q.type==='map-capital'?(country(c.id).name||'Punkt '+(i+1)):(c.label||country(c.id).name);
        return action('answer',prefix+'<span>'+esc(name)+'</span>'+((lock&&state.selectedId===c.id)?sym('found'):''),
          answerClass(c.id,map?'gh-map-choice':''),'data-id="'+esc(c.id)+'"'+(lock?' disabled':''));
      }).join('')+'</div>';
  }
  function pairAnswers(q,view){
    const pairs=q.pairs||[];
    const places=(q.pairChoices||[]).length?q.pairChoices:pairs.map(p=>({id:p.capitalId||p.countryId,label:p.capital})).reverse();
    const fixed=Array.isArray(state.pairs)?state.pairs:[];
    const doneId=i=>fixed.some(x=>(x.countryId||x[0]||x)===i);
    const doneCity=i=>fixed.some(x=>(x.capitalId||x[1]||x)===i);
    const latest=state.pairSelection||{};
    return '<div class="gh-pairs"><div class="gh-pair-col" role="group" aria-label="Land"><span>Land</span>'+
      pairs.map(p=>{
        const paired=doneId(p.countryId);
        const active=selectedPair===p.countryId;
        return action('pair-country','<span>'+esc(p.countryName||country(p.countryId).name)+'</span>'+(paired?sym('found'):''),
          'gh-answer '+(active?'gh-linked':'')+(paired?' gh-correct':''),
          'data-id="'+esc(p.countryId)+'" aria-pressed="'+String(active)+'"'+(paired?' disabled':''));
      }).join('')+'</div><div class="gh-pair-col" role="group" aria-label="Hovedsteder"><span>Hovedstad</span>'+
      places.map(p=>{
        const id=p.id||p.capitalId||p.countryId;
        const matched=doneCity(id);
        const wrong=state.feedback==='wrong'&&latest.capitalId===id;
        return action('pair-capital','<span>'+esc(p.label||p.capital)+'</span>'+(matched?sym('found'):''),
          'gh-answer '+(wrong?'gh-wrong':'')+(matched?' gh-correct':''),
          'data-id="'+esc(id)+'"'+(!selectedPair||matched||view.phase==='correct'?' disabled':''));
      }).join('')+'</div></div>';
  }
  function feedback(q,view){
    if(staticMode)return 'Lyd er ikke tilgjengelig her. Du kan lese oppgaven på skjermen.';
    const note=state.hintUsed?q.hint:'';
    if(view.phase==='correct'){
      if(q.type==='capital-pairs')return 'Alle landene har fått sin hovedstad!';
      const land=labelOf(q),city=capitalOf(q);
      return q.explanation||(mode==='flag'?'Det var '+land+'!':city+' er hovedstaden i '+land+'.');
    }
    if(state.feedback==='wrong'){
      if(note)return note;
      return q.type==='capital-pairs'?'Ikke det paret. Prøv en annen by.':q.tryAgain||'Ikke helt. Prøv en gang til.';
    }
    if(state.hintUsed&&note)return note;
    if(q.type==='capital-pairs'&&state.feedback==='correct'&&!selectedPair)return 'Det paret stemte! Finn et til.';
    if(q.type==='capital-pairs')return selectedPair?'Velg byen som hører til landet.':'Velg et land, og så byen som hører til.';
    return mode==='flag'?'Velg det du tror passer.':'Ta deg god tid.';
  }
  function controlRail(q,view){
    const hint=q.hint&&view.phase==='question';
    const playing=view.phase==='question'||view.phase==='correct';
    return '<div class="gh-rail">'+troll()+'<div class="gh-feedback" role="status" aria-live="polite">'+
      esc(feedback(q,view))+'</div><div class="gh-round-controls">'+
      (view.phase==='correct'?next(view.index>=view.total?'Se hva du lærte':'Neste'):
      hint?action('hint',sym('help')+'<span>Hint</span>','gh-quiet','aria-pressed="'+String(Boolean(state.hintUsed))+'"'):'')+
      (playing&&typeof bridge.speak==='function'?action('listen',sym('audio'),'gh-audio','aria-label="Les opp spørsmålet"'):'')+
      '</div></div>';
  }
  function question(q,view){
    if(!q)return menu({...view,phase:'menu'});
    const mapKind=q.type==='flag-map'||q.type==='map-capital';
    const pair=q.type==='capital-pairs';
    const map=mapKind?miniMap(q,view,{cities:q.type==='map-capital'}):'';
    return '<main class="gh-play'+(map?' gh-play-map':'')+(pair?' gh-play-pairs':'')+
      '"><aside class="gh-vignette">'+scoutCard(q,view)+(map||'')+'</aside><section class="gh-question">'+
      '<p class="gh-eyebrow">'+esc(types[q.type]||GAME[mode].label)+(view.round==='review'?' · Øving':'')+'</p>'+
      '<h2 id="gh-prompt" tabindex="-1">'+esc(ask(q))+'</h2>'+
      (pair?pairAnswers(q,view):ordinaryAnswers(q,view))+controlRail(q,view)+'</section></main>';
  }
  function discovery(view){
    const card=engine.discovery?.(state,data,options());
    if(!card)return menu(view);
    const land=card.countryName||country(card.countryId).name,city=card.capital||country(card.countryId).capital;
    const step=(Number(card.index)||Number(view.index)||1),total=(Number(card.total)||Number(view.total)||1);
    return '<main class="gh-play gh-discover"><aside class="gh-vignette">'+
      '<div class="gh-postcard"><div class="gh-postmark" aria-hidden="true">'+sym('stamp')+'</div>'+
      flag(card.countryId,card.flagSrc||country(card.countryId).flagSrc,'Flagget til '+land,'gh-discover-flag')+
      '<strong>'+esc(city)+'</strong><span>'+esc(land)+'</span></div>'+
      (miniMap({countryId:card.countryId},view,{cities:true,pin:true})||'')+'</aside><section class="gh-question">'+
      '<p class="gh-eyebrow">Bli kjent · '+step+' av '+total+'</p>'+
      '<h2 id="gh-prompt" tabindex="-1">'+esc(city)+' er hovedstaden i '+esc(land)+'.</h2>'+
      '<div class="gh-discover-actions">'+next(step>=total?'Start jakten':'Neste postkort')+
      (typeof bridge.speak==='function'?action('listen',sym('audio')+'<span>Les opp</span>','gh-quiet'):'')+
      ((card.canSkip===true||options().grade>4)?action('skip-discovery','Hopp til jakten','gh-quiet'):'')+'</div></section></main>';
  }
  function complete(view){
    const result=engine.overview?.(state,data)||{};
    const entries=Array.isArray(result)?result:Array.isArray(result.entries)?result.entries:
      [...(Array.isArray(result.learned)?result.learned:[]),...(Array.isArray(result.missed)?result.missed:[])];
    const learned=entries.reduce((acc,item)=>{
      const id=typeof item==='string'?item:(item.countryId||item.id);
      if(isId(id)&&!acc.has(id)){
        const lookup=country(id),name=item?.countryName||item?.name||lookup.name;
        if(name)acc.set(id,{id,name,capital:item?.capital||lookup.capital,flagSrc:item?.flagSrc||lookup.flagSrc});
      }
      return acc;
    },new Map());
    const later=levels[levels.findIndex(([id])=>id===view.region)+1];
    const lockedNext=view.round!=='review'&&later&&!view.unlocked?.includes(later[0])&&view.unlockThreshold>0;
    return '<main class="gh-complete">'+iconFeature(mode)+'<div class="gh-result-copy"><p class="gh-eyebrow">'+esc(regionName(view.region))+
      ' · '+(view.round==='review'?'Øving':'Oppsummering')+'</p><h2 id="gh-prompt" tabindex="-1">Jakten er fullført!</h2>'+
      '<p>'+ (Number(view.firstTry)||0)+' av '+(Number(view.total)||0)+' på første forsøk. Godt jobbet!</p>'+
      (lockedNext?'<p class="gh-unlock">Spill igjen for å åpne '+esc(later[1])+'. Prøv å klare '+view.unlockThreshold+' på første forsøk uten hint.</p>':'')+
      (learned.size?'<div class="gh-learned" aria-label="Det du jobbet med">'+[...learned.values()].map(c=>
        '<span>'+flag(c.id,c.flagSrc)+'<b>'+esc(c.name)+'</b>'+(mode==='capital'&&c.capital?'<small>'+esc(c.capital)+'</small>':'')+'</span>').join('')+'</div>':'')+
      '<div class="gh-result-controls">'+(view.canReview?action('review','Øv på det som var vanskelig','gh-primary'):'')+
      action('restart','Spill igjen',view.canReview?'gh-quiet':'gh-primary')+action('menu','Velg område','gh-quiet')+'</div></div></main>';
  }
  function render(focus){
    const view=engine.summary(state,data);
    const q=['question','correct'].includes(view.phase)?engine.current(state,data):null;
    dlg.dataset.mode=mode;
    dlg.dataset.phase=view.phase;
    const content=view.phase==='menu'?menu(view):view.phase==='discover'?discovery(view):
      view.phase==='complete'?complete(view):question(q,view);
    dlg.innerHTML='<div class="gh-shell">'+hud(view)+content+
      (lastStorageError?'<p class="gh-storage" role="status">Fremgangen kan ikke lagres akkurat nå.</p>':'')+
      '</div>';
    const target=focus==='title'?dlg.querySelector('#gh-title'):focus==='prompt'?dlg.querySelector('#gh-prompt'):
      typeof focus==='string'?Array.from(dlg.querySelectorAll('button')).find(b=>!b.disabled&&
        [b.dataset.geoHuntAction,b.dataset.geoHuntAction+':'+b.dataset.id].includes(focus)):null;
    target?.focus({preventScroll:true});
    if(afford()&&q){
      const reaction=view.phase==='correct'?'celebrate':state.feedback==='wrong'?'support':state.hintUsed?'hint':'idle';
      root.LARIA_TROLL_ACTOR?.mood?.(dlg.querySelector('.gh-troll'),reaction,{say:false});
    }
  }
  function onClick(event){
    const target=event.target.closest?.('[data-geo-hunt-action]');
    if(!target||!dlg.contains(target)||target.disabled)return;
    let type=target.dataset.geoHuntAction, id=target.dataset.id;
    const previous=engine.summary(state,data);
    if(type==='close'){close();return;}
    if(type==='listen'){
      const q=engine.current(state,data), card=engine.discovery?.(state,data,options());
      const spoken=previous.phase==='discover'?(card?.capital+' er hovedstaden i '+(card?.countryName||country(card?.countryId).name)+'.'):ask(q);
      bridge.stopSpeech?.();
      try{
        const result=bridge.speak?.(spoken);
        if(result===false){staticMode=true;render('listen');}
      }catch(_){staticMode=true;render('listen');}
      return;
    }
    bridge.stopSpeech?.();staticMode=false;
    if(type==='pair-country'){
      selectedPair=selectedPair===id?'':id;
      render(selectedPair&&event.detail===0?'pair-capital':'pair-country:'+id);
      return;
    }
    let eventData={type};
    if(type==='start')eventData.region=target.dataset.region;
    if(type==='answer')eventData.choiceId=id;
    if(type==='pair-capital'){
      if(!selectedPair)return;
      eventData={type:'pair',countryId:selectedPair,capitalId:id};
    }
    const result=engine.apply(state,eventData,data,options());
    if(!result||result===state)return;
    state=result;
    const after=engine.summary(state,data);
    store();
    if(type==='pair-capital')selectedPair=state.feedback==='wrong'?eventData.countryId:'';
    else if(type!=='hint'||after.phase!=='question')selectedPair='';
    if(type==='hint')render('hint');
    else if(after.phase==='correct')render('next');
    else if(type==='answer'&&target.tagName==='BUTTON')render('answer:'+id);
    else if(type==='pair-capital')render(selectedPair?'pair-capital':'pair-country');
    else render(after.phase==='menu'?'title':'prompt');
  }
  root.LARIA_GEO_HUNT=Object.freeze({open,close});
})(window);
