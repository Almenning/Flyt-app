(()=>{'use strict';
const screen=document.getElementById('world-screen');
const expedition=window.LARIA_KLODEN_PREVIEW===true;
if(expedition)screen?.setAttribute('data-kloden-premium','true');if(!screen)return;screen.classList.add('globe-v30');
const ART=window.LariaGlobeArtV24;if(!ART)return;
const {clamp,TERRAIN,FEATURES,draw}=ART;

/* v36 locked reference palette: ocean cyan, Europe blue, Africa coral,
   Asia sun-gold and the Americas verdant green. Geography stays authoritative. */
const PALETTE={
  'Europa':'#316FE0','Asia':'#E6B544','Afrika':'#E87455',
  'Nord-Amerika':'#4DAD60','Sør-Amerika':'#319F58','Oseania':'#6DB15E'
};
const mix=(a,b,t)=>{
  const pa=parseInt(a.slice(1),16),pb=parseInt(b.slice(1),16),m=(x,y)=>Math.round(x+(y-x)*t);
  return '#'+[m((pa>>16)&255,(pb>>16)&255),m((pa>>8)&255,(pb>>8)&255),m(pa&255,pb&255)].map(v=>v.toString(16).padStart(2,'0')).join('');
};
const project=(lon,lat,w,h)=>typeof globeProject==='function'?globeProject(lon,lat,w,h):null;

/* A regional layer on the same sphere and input pipeline. USA remains a
   country; neither these records nor their choices enter country mastery. */
const stateZoom=2.15,stateFocusZoom=2.55;
const usaAnchors=[[-124,41],[-97,39],[-81,27],[-71,44],[-152,63],[-157,20],[-173,52],[175,52]];
const districtPoint=[-77.037,38.907];
let stateRecords=null,stateLoad=null,stateSelected=null,stateRetryAt=0;
const isUSARegion=()=>expedition&&screen.classList.contains('active')&&screen.dataset.mapPerspective==='globe'&&
  window.__lariaDiscoveryGlobePreview!==true;
const pointOnSphere=(p,w,h,pad=0)=>p&&Math.hypot(p[0]-w/2,p[1]-h/2)<Math.min(w,h)*.46+pad;
function prepareStates(){
  if(stateRecords||stateLoad||Date.now()<stateRetryAt)return stateLoad;
  const api=window.LARIA_US_STATES;
  if(!api?.getRecords)return null;
  stateLoad=api.getRecords().then(rows=>{
    stateRecords=rows.map(record=>({record,rings:record.rings.map(points=>{
      let left=Infinity,right=-Infinity,top=-Infinity,bottom=Infinity;
      const ref=points[0][0];
      for(const [lon,lat] of points){
        const x=normalizeLon(lon,ref);
        left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,lat);bottom=Math.max(bottom,lat);
      }
      return {points,ref,left,right,top,bottom};
    })}));
    stateLoad=null;
    if(isUSARegion())requestAnimationFrame(()=>window.drawGlobe?.());
  },()=>{stateLoad=null;stateRetryAt=Date.now()+6000;});
  return stateLoad;
}
function stateLayerVisible(){return isUSARegion()&&globeZoom>=stateZoom;}
function usaAction(text,fn){
  const action=document.createElement('button');
  action.type='button';action.className='usa-states-launch';action.textContent=text;
  action.addEventListener('click',event=>{event.stopPropagation();fn(event.currentTarget);});
  return action;
}
function mountUSAActions(box){
  const launch=window.LARIA_US_STATES?.mountButton(box,'us');
  if(!launch||!isUSARegion())return;
  const tools=document.createElement('div');tools.className='usa-globe-actions';
  const zoom=usaAction('Zoom til delstatene',()=>{
    globeLon=-97;globeLat=39;setGlobeZoom(stateFocusZoom);
    // Drop focus into the sphere so a keyboard user can rotate or zoom.
    document.getElementById('globe-canvas')?.focus({preventScroll:true});
    prepareStates();
  });
  zoom.dataset.usaZoom='';
  tools.append(zoom,launch);box.append(tools);prepareStates();
}
function showUSAState(record){
  const box=document.getElementById('globe-status');
  const facts=window.LARIA_US_STATES?.createStateDetails?.(record);
  if(!box||!facts)return false;
  stateSelected=record.id;globeSelected='us';screen.dataset.hasSelectedLand='true';
  box.classList.add('premium-country-selected','kloden-ticket-shell');
  box.style.cursor='';box.onclick=null;
  const leaf=document.createElement('section');leaf.className='usa-globe-state-leaf';leaf.setAttribute('aria-live','polite');
  leaf.append(facts);
  box.replaceChildren(leaf);
  const controls=document.createElement('div');controls.className='usa-globe-actions';
  const back=usaAction('Tilbake til USA',()=>{
    selectGlobeCountry('us');
    box.querySelector('.kloden-ticket')?.focus({preventScroll:true});
  });
  back.dataset.usaCountryBack='';
  const launch=window.LARIA_US_STATES.mountButton(box,'us');
  controls.append(back);if(launch)controls.append(launch);box.append(controls);
  // The main USA shape still anchors geography, only its glow is replaced.
  window.drawGlobe?.();
  return true;
}
function visibleStatePoint(x,y,canvas){
  return pointOnSphere([x,y],canvas._cssW,canvas._cssH);
}
function pickUSAState(lon,lat,x,y,canvas){
  if(!stateLayerVisible()||!stateRecords||!visibleStatePoint(x,y,canvas))return false;
  const dc=project(...districtPoint,canvas._cssW,canvas._cssH);
  if(pointOnSphere(dc,canvas._cssW,canvas._cssH)&&Math.hypot(dc[0]-x,dc[1]-y)<=3.2){
    return showUSAState(stateRecords.find(r=>r.record.id==='DC').record);
  }
  for(const {record,rings} of stateRecords){
    if(record.id==='DC')continue;
    if(rings.some(ring=>{
      if(lat<ring.top||lat>ring.bottom)return false;
      const local=normalizeLon(lon,ring.ref);
      return local>=ring.left&&local<=ring.right&&pointInRing(lon,lat,ring.points);
    }))return showUSAState(record);
  }
  return false;
}
window.LARIA_US_GLOBE=Object.freeze({pick:pickUSAState});
function paintUSAStates(ctx,w,h,moving){
  const canvas=ctx.canvas;
  delete canvas.dataset.usaStates;
  if(!stateLayerVisible())return;
  if(!stateRecords){
    if(!stateLoad&&usaAnchors.some(([lon,lat])=>pointOnSphere(project(lon,lat,w,h),w,h,Math.min(w,h)*.32)))
      prepareStates();
    return;
  }
  if(!usaAnchors.some(([lon,lat])=>pointOnSphere(project(lon,lat,w,h),w,h,Math.min(w,h)*.42)))return;
  ctx.save();
  ctx.lineJoin='round';
  let visible=0,selectedVisible=false;
  const labels=[];
  for(const {record,rings} of stateRecords){
    if(record.id==='DC')continue;
    const selected=stateSelected===record.id;
    let any=false,maxArea=0,anchor=null;
    ctx.beginPath();
    for(const {points} of rings){
      let path=null,left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity,incomplete=false;
      // Use the same real coastlines while moving, but sample the largest
      // rings. At close zoom the viewport is well inside the horizon.
      const step=moving?Math.max(1,Math.ceil(points.length/180)):1;
      for(let i=0;i<points.length;i+=step){
        const p=project(...points[i],w,h);
        if(!p){incomplete=true;break;}
        if(!path)path=[];path.push(p);
        left=Math.min(left,p[0]);right=Math.max(right,p[0]);top=Math.min(top,p[1]);bottom=Math.max(bottom,p[1]);
      }
      if(incomplete||!path||path.length<3||
         !pointOnSphere([Math.max(left,Math.min(right,w/2)),Math.max(top,Math.min(bottom,h/2))],w,h,2))continue;
      any=true;
      ctx.moveTo(path[0][0],path[0][1]);
      for(let i=1;i<path.length;i++)ctx.lineTo(path[i][0],path[i][1]);
      ctx.closePath();
      const area=(right-left)*(bottom-top);
      if(area>maxArea){maxArea=area;anchor={x:(left+right)/2,y:(top+bottom)/2,span:Math.min(right-left,bottom-top)};}
    }
    if(!any)continue;
    visible++;
    if(selected){selectedVisible=true;ctx.fillStyle='rgba(255,204,101,.54)';ctx.fill();}
    ctx.strokeStyle=selected?'#fff0b7':'rgba(48,73,56,.80)';
    ctx.lineWidth=selected?2.6:1.15;ctx.stroke();
    if(anchor?.span>=28&&pointOnSphere([anchor.x,anchor.y],w,h,-15)&&!moving){
      const ll=globeInverse(anchor.x,anchor.y);
      if(ll&&rings.some(({points})=>pointInRing(ll.lon,ll.lat,points)))labels.push({...anchor,id:record.id,selected});
    }
  }
  if(visible){
    canvas.dataset.usaStates=String(visible);
    ctx.font='750 10px system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
    const taken=[];
    for(const item of labels.sort((a,b)=>Number(b.selected)-Number(a.selected)||b.span-a.span)){
      if(taken.some(p=>Math.hypot(p.x-item.x,p.y-item.y)<24))continue;
      taken.push(item);ctx.lineWidth=2.7;ctx.strokeStyle='#294a37';
      ctx.strokeText(item.id,item.x,item.y);ctx.fillStyle='#fff8e2';ctx.fillText(item.id,item.x,item.y);
    }
  }
  const dc=project(...districtPoint,w,h);
  if(pointOnSphere(dc,w,h)){
    const selected=stateSelected==='DC';
    if(selected)selectedVisible=true;
    ctx.beginPath();ctx.arc(dc[0],dc[1],3.2,0,Math.PI*2);ctx.fillStyle=selected?'#ffe0a5':'#373b35';ctx.fill();
    ctx.lineWidth=1;ctx.strokeStyle='#fff6d0';ctx.stroke();
  }
  ctx.restore();
  return selectedVisible;
}
function syncUSAStateCard(visible){
  const hint=screen.querySelector('.globe-hint');
  if(hint&&screen.dataset.mapPerspective==='globe'){
    const statesPainted=Boolean(document.getElementById('globe-canvas')?.dataset.usaStates);
    const text=statesPainted?'Trykk på en delstat · knip for zoom':'Dra for å snurre · knip for zoom';
    if(hint.textContent!==text)hint.textContent=text;
  }
  if(!stateSelected||visible||window.__lariaGlobeInteracting===true)return;
  stateSelected=null;
  if(globeSelected==='us')enhanceSelectedCountryV24('us');
}

const compassSvg='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M15.8 8.2l-2.3 5.3-5.3 2.3 2.3-5.3 5.3-2.3z" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="#fff"/></svg>';
const globeSvg='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.8 12h16.4M12 3.5c2.3 2.3 3.5 5.1 3.5 8.5S14.3 18.2 12 20.5M12 3.5C9.7 5.8 8.5 8.6 8.5 12s1.2 6.2 3.5 8.5" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round"/></svg>';
const bookSvg='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.4c2.7-.7 5.2-.2 8 1.5v12c-2.8-1.7-5.3-2.2-8-1.5v-12zm16 0c-2.7-.7-5.2-.2-8 1.5v12c2.8-1.7 5.3-2.2 8-1.5v-12z" fill="currentColor"/><path d="M12 6.9v12" stroke="#fff" stroke-opacity=".55" stroke-width="1"/></svg>';

const COUNTRY_SCENES={
  'tsjad':{tone:'desert',features:[['camel',.50,.63,.40],['trees',.18,.56,.26]],tag:'Sahel, savanne og store landskap'},
  'norge':{tone:'north',features:[['mountains',.68,.46,.45],['trees',.25,.60,.30],['village',.48,.65,.23]],tag:'Fjorder, fjell og nordlig natur'},
  'egypt':{tone:'desert',features:[['pyramids',.63,.58,.42],['camel',.28,.66,.30]],tag:'Nilen, ørken og pyramider'},
  'japan':{tone:'green',features:[['mountains',.65,.42,.40],['village',.40,.65,.25],['trees',.18,.61,.24]],tag:'Øyer, fjell og levende bykultur'},
  'brasil':{tone:'tropic',features:[['jungle',.58,.55,.40],['trees',.24,.63,.28]],tag:'Amazonas, regnskog og enorme landskap'},
  'australia':{tone:'desert',features:[['mountains',.66,.54,.30],['trees',.24,.64,.25],['island',.46,.72,.24]],tag:'Kyst, ørken og unik natur'},
  'island':{tone:'north',features:[['mountains',.60,.46,.43],['lighthouse',.22,.64,.27]],tag:'Vulkaner, is og dramatisk natur'},
  'kenya':{tone:'savanna',features:[['giraffe',.66,.58,.32],['elephant',.34,.65,.30],['trees',.17,.55,.25]],tag:'Savanne, høyland og rikt dyreliv'},
  'sør-afrika':{tone:'savanna',features:[['giraffe',.66,.58,.30],['mountains',.36,.49,.32],['trees',.18,.64,.25]],tag:'Fjell, kyst og store naturområder'},
  'india':{tone:'warm',features:[['mountains',.72,.40,.38],['village',.42,.64,.24],['trees',.18,.62,.23]],tag:'Himalaya, storbyer og mangfold'},
  'kina':{tone:'green',features:[['mountains',.70,.43,.40],['village',.40,.64,.24],['trees',.18,.61,.24]],tag:'Fjell, elver og store byområder'},
  'frankrike':{tone:'green',features:[['village',.53,.61,.28],['mountains',.76,.47,.28],['trees',.20,.64,.23]],tag:'Byer, landskap og kultur'},
  'usa':{tone:'warm',features:[['mountains',.65,.47,.38],['trees',.22,.62,.27],['lighthouse',.86,.62,.18]],tag:'Store landskap, kyst og storbyer'},
  'canada':{tone:'north',features:[['mountains',.68,.44,.42],['trees',.26,.61,.30]],tag:'Skog, innsjøer og fjell'},
  'peru':{tone:'warm',features:[['mountains',.65,.43,.44],['village',.30,.66,.22]],tag:'Andesfjellene og gamle kultursteder'}
};
const CONTINENT_SCENES={
  'Afrika':{tone:'savanna',features:[['elephant',.62,.62,.30],['giraffe',.36,.59,.28],['trees',.16,.58,.24]],tag:'Store landskap og variert natur'},
  'Europa':{tone:'green',features:[['village',.52,.63,.27],['mountains',.73,.45,.32],['trees',.18,.62,.24]],tag:'Byer, fjell og mange landskap'},
  'Asia':{tone:'warm',features:[['mountains',.70,.44,.38],['village',.43,.64,.24],['trees',.18,.60,.24]],tag:'Store kontraster i natur og byliv'},
  'Nord-Amerika':{tone:'north',features:[['mountains',.68,.44,.39],['trees',.25,.61,.29]],tag:'Fjell, skog og store byområder'},
  'Sør-Amerika':{tone:'tropic',features:[['jungle',.58,.56,.40],['mountains',.74,.45,.30]],tag:'Regnskog, fjell og lange kystlinjer'},
  'Oseania':{tone:'tropic',features:[['island',.58,.67,.31],['trees',.25,.60,.28]],tag:'Øyer, kyst og særegen natur'}
};
function countryKey(name=''){
  return String(name).toLocaleLowerCase('nb').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9æøå-]+/g,'-').replace(/^-|-$/g,'');
}
function sceneForCountry(c){
  const key=countryKey(c?.name);
  return COUNTRY_SCENES[key]||CONTINENT_SCENES[c?.continent]||{tone:'green',features:[['mountains',.68,.45,.34],['trees',.22,.62,.26]],tag:'Oppdag landskapet og kulturen'};
}
/* Share the already approved country mini-landscapes with the encyclopedia.
   The globe remains authoritative; no second country-art system. */
window.LARIA_GLOBE_COUNTRY_SCENE_V25=Object.freeze({
  describe:country=>{
    const scene=sceneForCountry(country);
    return {tag:scene.tag,tone:scene.tone};
  },
  paint:paintCountryScene
});
function paintCountryScene(canvas,c){
  if(!canvas||!c)return;
  const rect=canvas.getBoundingClientRect();
  const w=Math.max(160,Math.round(rect.width||300)),h=Math.max(76,Math.round(rect.height||110)),dpr=Math.min(2,window.devicePixelRatio||1);
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  const ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
  const cfg=sceneForCountry(c);
  const tones={
    desert:['#FFE4A8','#E7B75D','#B97835'],
    savanna:['#FFE7A7','#CDBD64','#78934B'],
    north:['#DDF3F5','#8FC5CE','#4F7A73'],
    tropic:['#DDF7D0','#69B77D','#2F7B57'],
    warm:['#FFE7B8','#D7B36A','#6F9A62'],
    green:['#E3F2C9','#8FC278','#48765D']
  };
  const t=tones[cfg.tone]||tones.green;
  let g=ctx.createLinearGradient(0,0,0,h);g.addColorStop(0,t[0]);g.addColorStop(.58,t[1]);g.addColorStop(1,t[2]);ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  ctx.fillStyle='rgba(255,244,194,.78)';ctx.beginPath();ctx.arc(w*.82,h*.22,Math.max(10,h*.11),0,Math.PI*2);ctx.fill();
  ctx.fillStyle=cfg.tone==='north'?'rgba(121,182,202,.72)':'rgba(97,148,99,.78)';
  ctx.beginPath();ctx.moveTo(0,h*.72);ctx.quadraticCurveTo(w*.24,h*.55,w*.46,h*.70);ctx.quadraticCurveTo(w*.69,h*.84,w,h*.61);ctx.lineTo(w,h);ctx.lineTo(0,h);ctx.closePath();ctx.fill();
  if(['desert','savanna','warm'].includes(cfg.tone)){
    ctx.fillStyle='rgba(220,170,84,.74)';ctx.beginPath();ctx.moveTo(0,h*.78);ctx.quadraticCurveTo(w*.30,h*.68,w*.55,h*.80);ctx.quadraticCurveTo(w*.77,h*.88,w,h*.72);ctx.lineTo(w,h);ctx.lineTo(0,h);ctx.closePath();ctx.fill();
  }
  for(const f of cfg.features||[]){
    const fn=draw[f[0]];if(!fn)continue;
    fn(ctx,w*f[1],h*f[2],Math.min(w,h)*f[3],!!f[4]);
  }
  const wash=ctx.createLinearGradient(0,0,w,0);wash.addColorStop(0,'rgba(255,250,230,.20)');wash.addColorStop(.55,'rgba(255,250,230,0)');wash.addColorStop(1,'rgba(40,70,55,.06)');ctx.fillStyle=wash;ctx.fillRect(0,0,w,h);
}

function selectedProfileAvatar(){
  // Legacy metadata only. Visible identity is the selected TrollActor.
  try{return (typeof state!=='undefined'&&state?.profile?.avatar==='girl')?'girl':'boy'}catch(_){return 'girl'}
}
function selectedProfileFox(){
  try{
    const actor=window.LARIA_TROLL_ACTOR;
    if(actor?.selected?.()?.src)return actor.selected().src;
    const id=(typeof state!=='undefined'&&state?.profile?.tallvikaTroll)||'storesoster';
    if(['storesoster','lillesoster','lillebror'].includes(id))return './assets/gangemagi-troll/'+id+'.webp';
  }catch(_){}
  return './assets/gangemagi-troll/storesoster.webp';
}

const DISCOVERY_STOPS=[
  {id:'no',title:'Norske fjorder',image:'./assets/nordlysleiren/nordlysleiren-bluehour-landscape-v1.webp'},
  {id:'eg',title:'Livet langs Nilen',image:'./assets/country-stories/egypt-nile-story-candidate.webp'},
  {id:'td',title:'Steinbuene i Ennedi',image:'./assets/country-stories/chad-ennedi-story-candidate.webp'}
];
function renderDiscoveryDock(){
  if(!expedition||globeSelected)return;
  const box=document.getElementById('globe-status');
  if(!box||box.querySelector('.kloden-dock'))return;
  box.classList.remove('premium-country-selected','kloden-ticket-shell');
  box.style.cursor='';
  box.onclick=null;
  const dock=document.createElement('section');
  dock.className='kloden-dock';dock.setAttribute('aria-label','Forslag til oppdagelser');
  const heading=document.createElement('h2');
  heading.textContent='Hvor skal vi dra?';
  const list=document.createElement('div');
  list.className='kloden-destinations';
  for(const stop of DISCOVERY_STOPS){
    const country=countries[stop.id];if(!country)continue;
    const button=document.createElement('button');button.type='button';button.className='kloden-destination';
    button.dataset.country=stop.id;button.setAttribute('aria-label',country.name+': '+stop.title);
    const image=document.createElement('img');image.src=stop.image;image.alt='';image.decoding='async';
    const copy=document.createElement('span'),name=document.createElement('strong'),title=document.createElement('small');
    name.textContent=country.name;title.textContent=stop.title;
    copy.append(name,title);button.append(image,copy);
    button.onclick=event=>{
      event.stopPropagation();
      focusCountry(stop.id);
      box.querySelector('.kloden-ticket')?.focus({preventScroll:true});
    };
    list.append(button);
  }
  dock.append(heading,list);box.replaceChildren(dock);
}
function mountAtlasTicket(box,c,st,capital){
  const wasFocused=box.contains(document.activeElement);
  const stop=DISCOVERY_STOPS.find(x=>x.id===c.id);
  const ticket=document.createElement('button');
  ticket.className='kloden-ticket';ticket.type='button';
  ticket.setAttribute('aria-label','Oppdag '+c.name);
  const copy=document.createElement('span');copy.className='kloden-ticket-copy';
  const identity=document.createElement('span');identity.className='kloden-ticket-identity';
  const flag=document.createElement('span');flag.className='kloden-ticket-flag';flag.setAttribute('aria-hidden','true');flag.textContent=c.flag;
  const title=document.createElement('strong');title.textContent=c.name;
  identity.append(flag,title);
  const meta=document.createElement('span');meta.className='kloden-ticket-meta';
  meta.textContent=[c.continent,capital==='–'?null:capital,st.key==='new'?null:st.label].filter(Boolean).join(' · ');
  copy.append(identity,meta);
  const action=document.createElement('span');action.className='kloden-ticket-action';action.setAttribute('aria-hidden','true');
  action.innerHTML=bookSvg+'<span>Oppdag landet</span><b>›</b>';
  if(stop){
    const photo=document.createElement('img');photo.className='kloden-ticket-photo';photo.src=stop.image;photo.alt='';photo.decoding='async';
    ticket.append(photo);
  }
  ticket.append(copy,action);
  ticket.onclick=()=>openDetail(c.id,'world');
  box.style.cursor='';box.onclick=null;
  box.classList.add('premium-country-selected','kloden-ticket-shell');
  box.replaceChildren(ticket);
  if(c.id==='us')mountUSAActions(box);
  if(wasFocused)ticket.focus({preventScroll:true});
}
function ensurePremiumShell(){
  let header=screen.querySelector('.premium-globe-header');
  if(!header){
    header=document.createElement('div');
    header.className='premium-globe-header';
    header.setAttribute('aria-hidden','true');
    header.innerHTML='<div class="premium-globe-kicker">VERDEN OG MENNESKER</div><div class="premium-globe-title">Kloden</div><div class="premium-globe-subtitle" data-premium-globe-subtitle>Utforsk land, folk, dyr og spennende steder fra hele verden!</div><img class="premium-globe-fox" src="'+selectedProfileFox()+'" alt="">';
    screen.prepend(header);
  }

  const avatar=selectedProfileAvatar();
  header.dataset.avatar=avatar;
  const fox=screen.querySelector('.premium-globe-fox');if(fox){fox.src=selectedProfileFox();fox.dataset.troll=window.LARIA_TROLL_ACTOR?.choice?.()||'storesoster';fox.setAttribute('aria-label','Trollet ditt er med på Kloden')}
  let guide=screen.querySelector('.premium-globe-guide');
  if(!guide){
    guide=document.createElement('img');
    guide.className='premium-globe-guide';
    guide.src=selectedProfileFox();
    guide.alt='';
    guide.setAttribute('aria-hidden','true');
    screen.appendChild(guide);
  }
  guide.dataset.profileAvatar=avatar;
  const wrap=screen.querySelector('.globe-wrap');
  if(wrap){
    let ring=wrap.querySelector('.premium-globe-ring');
    if(!ring){ring=document.createElement('i');ring.className='premium-globe-ring';ring.setAttribute('aria-hidden','true');wrap.appendChild(ring)}
    for(const side of ['left','right']){
      let knob=wrap.querySelector('.premium-globe-knob.'+side);
      if(!knob){knob=document.createElement('i');knob.className='premium-globe-knob '+side;knob.setAttribute('aria-hidden','true');wrap.appendChild(knob)}
    }
  }

  const bar=document.getElementById('globe-mode');
  if(bar){
    let classic=bar.querySelector('[data-globe-mode="classic"]');
    if(!classic){
      classic=document.createElement('button');
      classic.type='button';
      classic.dataset.globeMode='classic';
      classic.setAttribute('aria-label','Åpne klassisk interaktiv klode');
      bar.appendChild(classic);
    }
    const explore=bar.querySelector('[data-globe-mode="explore"]');
    const mine=bar.querySelector('[data-globe-mode="mine"]');
    if(explore)explore.innerHTML='<span class="pg-mode-icon">'+compassSvg+'</span>'+(expedition?'Kart':'Utforsk');
    if(mine)mine.innerHTML='<span class="pg-mode-icon">'+globeSvg+'</span>Min verden';
    classic.innerHTML='<span class="pg-mode-icon" aria-hidden="true">◎</span>Kloden';
    if(expedition){
      classic.setAttribute('aria-label','Kloden');bar.prepend(classic);
      if(mine&&!mine.dataset.klodenLayer){
        mine.removeAttribute('data-globe-mode');mine.dataset.klodenLayer='true';
        mine.setAttribute('aria-pressed','false');
        mine.onclick=()=>{window.LARIA_GLOBE_MY_LAYER=!window.LARIA_GLOBE_MY_LAYER;syncPremiumChrome(globeMode);window.LARIA_ATLAS_PERSPECTIVE?.redraw?.();drawGlobe()};
        const reset=document.getElementById('reset-globe');
        if(reset){reset.textContent='Oversikt';reset.setAttribute('aria-label','Tilbake til oversikt');bar.after(reset)}

      }
    }
  }

  const back=document.getElementById('world-back');
  // The actual route is selected by showScreen/openGlobe, not hardcoded here.
  if(back){back.textContent=expedition?'':'←';if(!back.hasAttribute('aria-label'))back.setAttribute('aria-label','Tilbake til Geografi')}
}

function syncPremiumChrome(mode){
  const next=mode==='classic'?'classic':(mode==='mine'?'mine':'explore');
  screen.dataset.premiumGlobeMode=next;
  screen.dataset.globeVersion='30';
  document.querySelectorAll('#globe-mode [data-globe-mode]').forEach(b=>{
    const active=b.dataset.globeMode===next;b.classList.toggle('active',active);
    if(expedition)b.setAttribute('aria-pressed',String(active));
  });
  document.getElementById('globe-legend')?.classList.toggle('show',next==='mine'||(expedition&&!!window.LARIA_GLOBE_MY_LAYER));
  if(expedition){
    const layer=screen.querySelector('[data-kloden-layer]');
    layer?.classList.toggle('active',!!window.LARIA_GLOBE_MY_LAYER);
    layer?.setAttribute('aria-pressed',String(!!window.LARIA_GLOBE_MY_LAYER));
    screen.dataset.hasSelectedLand=globeSelected?'true':'false';
    if(!globeSelected)renderDiscoveryDock();
  }

  const sub=screen.querySelector('[data-premium-globe-subtitle]');
  if(sub)sub.textContent=next==='mine'
    ?'Min verden – se landene du har oppdaget og lært om!'
    :next==='classic'
      ?expedition?'Snurr verden og velg et land.':'Den klassiske snurrbare kloden – dra, zoom og finn land.'
      :'Utforsk land, folk, dyr og spennende steder fra hele verden!';

  const canvas=document.getElementById('globe-canvas');
  if(canvas)canvas.setAttribute('aria-label',next==='mine'
    ?'Min verden på interaktiv klode'
    :next==='classic'
      ?'Klassisk interaktiv klode'
      :'Utforsk verden på interaktiv klode');
}

function enhanceSelectedCountryV24(id){
  const box=document.getElementById('globe-status');
  if(!box||!id||typeof countries==='undefined'||!countries[id])return;
  const c=countries[id];
  const st=typeof globeStatusInfo==='function'?globeStatusInfo(id):{key:'new',symbol:'–',label:'Ikke startet'};
  const capital=c.capitalDisplay||c.capital||'–';

  if(expedition){mountAtlasTicket(box,c,st,capital);return}
  box.classList.add('premium-country-selected');
  box.innerHTML=
    '<div class="globe-country-copy">'+
      '<div class="globe-country-identity">'+
        '<div class="flag" role="img">'+c.flag+'</div>'+
        '<div class="globe-country-line"><strong>'+c.name+'</strong><span class="globe-status-badge '+st.key+'">'+st.symbol+' '+st.label+'</span></div>'+
      '</div>'+
      '<div class="premium-country-facts"><span>🌍 '+c.continent+'</span><span>📍 '+capital+'</span></div>'+
      '<p class="globe-country-tagline"></p>'+
    '</div>'+
    '<button type="button" class="premium-country-learn">'+bookSvg+'<span>Lær mer</span><b aria-hidden="true">›</b></button>';
  box.querySelector('.flag').setAttribute('aria-label','Flagget til '+c.name);

  const teaser=box.querySelector('.globe-country-tagline');
  if(teaser)teaser.textContent=window.LARIA_COUNTRY_DISCOVERIES?.get(id)?.teaser||'Se flagget, hovedstaden og kartet.';
  box.style.cursor='pointer';
  box.onclick=()=>openDetail(id,'world');
  const btn=box.querySelector('.premium-country-learn');
  if(btn){
    btn.setAttribute('aria-label','Lær mer om '+c.name);
    btn.onclick=e=>{e.stopPropagation();openDetail(id,'world')};
  }
  window.LARIA_US_STATES?.mountButton(box,id);
}

function addPath(ctx,c,w,h){
  if(!c.geometry||typeof geometryPolygons!=='function'||typeof drawProjectedLine!=='function')return false;
  for(const poly of geometryPolygons(c.geometry))for(const ring of poly)drawProjectedLine(ctx,ring,w,h);
  return true;
}
function countryBase(c){
  let base=PALETTE[c.continent]||'#78A47B';
  if(typeof globeMode==='string'&&globeMode==='mine'&&typeof countryStatus==='function'){
    const st=countryStatus(c.id);
    if(st==='new')base=mix(base,'#EEE9DC',.60);
    else if(st==='seen')base=mix(base,'#E8E3D5',.43);
    else if(st==='learning')base=mix(base,'#F1E6C9',.27);
    else if(st==='known')base=mix(base,'#FFF3D1',.10);
  }
  return base;
}

/* Geography owns the visible surface and land selection. The old painted
   equirectangular mockup was not georeferenced, so loading it was both misleading
   and an unnecessary multi-megabyte decode on Safari. */
function ocean(ctx,w,h,s){
  const g=ctx.createRadialGradient(w/2-s*.19,h/2-s*.26,s*.02,w/2+s*.06,h/2+s*.09,s*.63);
  g.addColorStop(0,expedition?'#73BDC4':'#55D9EE');
  g.addColorStop(.22,expedition?'#479CAB':'#14B9DE');
  g.addColorStop(.54,expedition?'#23788B':'#058FC5');
  g.addColorStop(.82,'#056AA2');
  g.addColorStop(1,expedition?'#103E56':'#034A7E');
  ctx.fillStyle=g;ctx.fillRect(0,0,w,h);

  const aqua=ctx.createRadialGradient(w*.34,h*.28,0,w*.40,h*.33,s*.28);
  aqua.addColorStop(0,'rgba(225,255,255,.32)');
  aqua.addColorStop(.55,'rgba(185,249,255,.08)');
  aqua.addColorStop(1,'rgba(185,249,255,0)');
  ctx.fillStyle=aqua;ctx.fillRect(0,0,w,h);

  if(typeof drawProjectedLine==='function'){
    ctx.strokeStyle=expedition?'rgba(233,248,238,.10)':'rgba(226,252,255,.18)';ctx.lineWidth=Math.max(.65,s*.00115);
    for(const lat of [-60,-30,0,30,60]){
      ctx.beginPath();const pts=[];for(let lon=-180;lon<=180;lon+=4)pts.push([lon,lat]);drawProjectedLine(ctx,pts,w,h);ctx.stroke();
    }
    for(let lon=-180;lon<180;lon+=30){
      ctx.beginPath();const pts=[];for(let lat=-85;lat<=85;lat+=4)pts.push([lon,lat]);drawProjectedLine(ctx,pts,w,h);ctx.stroke();
    }
  }

  /* v37: Sea glints are placed in geographic coordinates so they rotate
     together with the coastline instead of remaining stuck to the viewport. */
  const waves=[
    [-52,38,.033],[-36,8,.039],[-35,-40,.035],[-17,-14,.027],
    [59,-24,.039],[83,-34,.032],[149,20,.036],[175,-8,.033],
    [-142,-27,.038],[-102,6,.029],[-163,49,.033]
  ];
  ctx.save();
  ctx.strokeStyle=expedition?'rgba(212,247,239,.22)':'rgba(237,252,255,.34)';
  ctx.lineWidth=Math.max(.9,s*.0020);
  ctx.lineCap='round';
  for(const [lon,lat,radius] of waves){
    const p=project(lon,lat,w,h);
    if(!p||p[2]<.18)continue;
    const r=s*radius*clamp(.58+p[2]*.42,.62,1.0);
    ctx.globalAlpha=clamp(.42+p[2]*.54,.42,.94);
    ctx.beginPath();
    ctx.ellipse(p[0],p[1],r,r*.34,-.16,Math.PI*.08,Math.PI*.86);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(p[0]+r*.25,p[1]+r*.36,r*.62,r*.21,-.12,Math.PI*.20,Math.PI*.78);
    ctx.stroke();
  }
  ctx.restore();
}
function continentGradient(ctx,continent,w,h){
  const raw=PALETTE[continent]||'#6F9554',base=expedition?mix(raw,'#A8A171',.46):raw;
  const g=ctx.createLinearGradient(w*.24,h*.14,w*.80,h*.91);
  g.addColorStop(0,mix(base,'#FFF9DF',.15));
  g.addColorStop(.38,mix(base,'#FFFFFF',.055));
  g.addColorStop(.72,base);
  g.addColorStop(1,mix(base,'#20394D',.17));
  return g;
}
function continentCountries(continent){
  return typeof WORLD_COUNTRIES==='undefined'?[]:WORLD_COUNTRIES.filter(c=>c.geometry&&c.continent===continent);
}
function countryTint(c){
  const base=PALETTE[c?.continent]||'#78A47B',key=String(c?.id||c?.name||'');
  let hash=0;for(let i=0;i<key.length;i++)hash=(hash*33+key.charCodeAt(i))>>>0;
  const band=hash%5;
  if(band===0)return mix(base,'#FFF2C9',.12);
  if(band===1)return mix(base,'#FFFFFF',.075);
  if(band===2)return mix(base,'#29463D',.055);
  if(band===3)return mix(base,'#F7D789',.055);
  return base;
}
function paintCountryVariation(ctx,w,h){
  if(typeof WORLD_COUNTRIES==='undefined')return;
  ctx.save();ctx.globalAlpha=.028;
  for(const c of WORLD_COUNTRIES){
    if(!c.geometry)continue;
    ctx.beginPath();if(!addPath(ctx,c,w,h))continue;
    ctx.fillStyle=countryTint(c);ctx.fill();
  }
  ctx.restore();
}
function paintLandDepth(ctx,w,h,s){
  if(typeof WORLD_COUNTRIES==='undefined')return;
  ctx.save();
  ctx.translate(s*.009,s*.012);
  ctx.fillStyle='rgba(55,43,30,.29)';
  ctx.shadowColor='rgba(17,34,31,.36)';
  ctx.shadowBlur=Math.max(5,s*.013);
  ctx.shadowOffsetY=Math.max(3,s*.006);
  for(const c of WORLD_COUNTRIES){
    if(!c.geometry)continue;
    ctx.beginPath();if(addPath(ctx,c,w,h))ctx.fill();
  }
  ctx.restore();

  ctx.save();
  ctx.translate(-s*.0025,-s*.0035);
  ctx.strokeStyle='rgba(255,250,218,.42)';
  ctx.lineWidth=Math.max(1.35,s*.00255);
  for(const c of WORLD_COUNTRIES){
    if(!c.geometry)continue;
    ctx.beginPath();if(addPath(ctx,c,w,h))ctx.stroke();
  }
  ctx.restore();
}
function paintContinents(ctx,w,h,s){
  if(typeof WORLD_COUNTRIES==='undefined')return;
  const continents=[...new Set(WORLD_COUNTRIES.filter(c=>c.geometry).map(c=>c.continent))];

  for(const continent of continents){
    const members=continentCountries(continent);
    if(!members.length)continue;

    ctx.save();
    ctx.fillStyle=continentGradient(ctx,continent,w,h);
    ctx.strokeStyle=ctx.fillStyle;
    ctx.lineJoin='round';
    ctx.lineCap='round';
    ctx.lineWidth=expedition?Math.max(.65,s*.0018):Math.max(4.2,s*.0082);
    ctx.shadowColor='rgba(22,48,42,.30)';
    ctx.shadowBlur=expedition?s*.003:Math.max(4,s*.011);
    ctx.shadowOffsetY=Math.max(1,s*.0025);

    for(const c of members){
      ctx.beginPath();
      if(!addPath(ctx,c,w,h))continue;
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.save();
  if(landClip(ctx,w,h)){
    const light=ctx.createRadialGradient(w*.36,h*.24,2,w*.48,h*.48,s*.46);
    light.addColorStop(0,'rgba(255,250,218,.30)');
    light.addColorStop(.52,'rgba(255,242,190,.075)');
    light.addColorStop(1,'rgba(32,58,48,.10)');
    ctx.fillStyle=light;
    ctx.fillRect(0,0,w,h);
  }
  ctx.restore();
}
const STORY_BIOMES=[
  ['forest',-111,55,.145],['forest',-83,49,.115],['forest',-63,-5,.165],['forest',-72,-12,.125],
  ['forest',8,54,.110],['forest',24,60,.125],['forest',52,59,.145],['forest',82,60,.155],['forest',112,56,.135],
  ['forest',24,1,.105],['forest',104,17,.115],['forest',118,-3,.100],
  ['desert',-6,25,.175],['desert',14,25,.220],['desert',34,25,.195],['desert',52,26,.135],
  ['desert',69,38,.100],['desert',79,27,.090],['desert',134,-24,.145],
  ['savanna',10,8,.130],['savanna',27,-5,.155],['savanna',25,-22,.145],['savanna',-58,-18,.100],
  ['savanna',74,43,.115],['savanna',100,43,.125],
  ['snow',-42,72,.150],['snow',18,69,.100],['snow',91,69,.125],['snow',-112,68,.105]
];
function paintStoryBiomes(ctx,w,h,s){
  ctx.save();
  if(!landClip(ctx,w,h)){ctx.restore();return}
  for(const b of STORY_BIOMES){
    const p=project(b[1],b[2],w,h);if(!p||p[2]<.10)continue;
    const perspective=clamp(.60+p[2]*.48,.62,1.07);
    const r=s*b[3]*perspective;
    let colors=['rgba(34,132,59,.48)','rgba(27,88,45,.075)'];
    if(b[0]==='desert')colors=['rgba(247,190,62,.53)','rgba(207,126,37,.08)'];
    if(b[0]==='savanna')colors=['rgba(170,158,62,.41)','rgba(108,112,45,.08)'];
    if(b[0]==='snow')colors=['rgba(255,255,250,.85)','rgba(215,239,240,.10)'];
    const g=ctx.createRadialGradient(p[0]-r*.13,p[1]-r*.12,1,p[0],p[1],r);
    g.addColorStop(0,colors[0]);g.addColorStop(.58,colors[1]);g.addColorStop(1,'rgba(255,255,255,0)');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(p[0],p[1],r,0,Math.PI*2);ctx.fill();
  }
  ctx.restore();
}

function atlasDabColor(lon,lat,n){
  /* The pigment follows each region's palette instead of washing European blue
     and African coral with the same green texture. Coordinates are geographic. */
  if(lon>-19&&lon<44&&lat>35&&lat<73)
    return n%3===0?'rgba(52,93,195,.19)':'rgba(231,242,255,.17)';
  if(lon>-19&&lon<54&&lat>-37&&lat<=35){
    if(lat>13)return n%3===0?'rgba(237,152,70,.17)':'rgba(245,209,110,.13)';
    return n%3===0?'rgba(190,91,60,.17)':'rgba(253,201,145,.12)';
  }
  if(lon>43&&lon<180&&lat>-12)
    return n%3===0?'rgba(174,118,50,.17)':'rgba(247,222,137,.14)';
  if(Math.abs(lat)>65)
    return n%3===0?'rgba(249,254,249,.20)':'rgba(193,232,218,.12)';
  if(lat<15)
    return n%4===0?'rgba(24,107,54,.18)':'rgba(47,145,68,.13)';
  return n%3===0?'rgba(27,107,53,.16)':'rgba(193,215,108,.10)';
}
function paintAtlasTexture(ctx,w,h,s){
  ctx.save();
  if(!landClip(ctx,w,h)){ctx.restore();return}
  ctx.globalCompositeOperation='multiply';
  let n=0;
  for(let lat=-70;lat<=70;lat+=10){
    for(let lon=-180;lon<180;lon+=15){
      n++;
      const jx=Math.sin((lon+lat*3)*.73)*3.2,jy=Math.cos((lon*2-lat)*.47)*2.4;
      const p=project(lon+jx,lat+jy,w,h);if(!p||p[2]<.12)continue;
      const q=(Math.sin(n*12.9898)*43758.5453)%1;
      const r=s*(.0052+Math.abs(q)*.0038)*clamp(.70+p[2]*.36,.72,1.04);
      ctx.fillStyle=atlasDabColor(lon,lat,n);
      ctx.beginPath();ctx.ellipse(p[0],p[1],r*1.65,r*.68,(n%7-3)*.10,0,Math.PI*2);ctx.fill();
    }
  }
  ctx.restore();
}

function paintMasteryOverlay(ctx,w,h,s){
  let mode='explore';try{mode=typeof globeMode==='string'?globeMode:'explore'}catch(_){}
  if(mode!=='mine'||typeof WORLD_COUNTRIES==='undefined'||typeof countryStatus!=='function')return;
  const fills={
    mastered:'rgba(255,214,90,.25)',
    known:'rgba(91,181,125,.20)',
    learning:'rgba(246,190,75,.18)',
    seen:'rgba(180,202,210,.18)',
    new:'rgba(244,238,221,.16)'
  };
  for(const country of WORLD_COUNTRIES){
    if(!country.geometry)continue;
    const status=countryStatus(country.id),fill=fills[status]||fills.new;
    ctx.beginPath();if(!addPath(ctx,country,w,h))continue;
    ctx.save();ctx.fillStyle=fill;ctx.fill();
    if(status==='mastered'){
      ctx.shadowColor='rgba(255,210,64,.28)';ctx.shadowBlur=Math.max(3,s*.006);
      ctx.strokeStyle='rgba(255,242,185,.72)';ctx.lineWidth=Math.max(.8,s*.0015);ctx.stroke();
    }
    ctx.restore();
  }
}

function paintPolarLand(ctx,w,h,s){
  if(typeof WORLD_COUNTRIES==='undefined')return;
  for(const c of WORLD_COUNTRIES){
    const key=countryKey(c?.name||'');
    if(key!=='gronland'&&key!=='grønland'&&key!=='greenland')continue;
    ctx.beginPath();if(!addPath(ctx,c,w,h))continue;
    const g=ctx.createLinearGradient(w*.38,h*.10,w*.58,h*.42);
    g.addColorStop(0,'#FFFFFF');g.addColorStop(.55,'#EAF8FA');g.addColorStop(1,'#CBE5E8');
    ctx.fillStyle=g;ctx.fill();
    ctx.strokeStyle='rgba(255,255,255,.96)';ctx.lineWidth=Math.max(1.2,s*.0022);ctx.stroke();
  }
}
function paintCountryBorders(ctx,w,h,s){
  if(typeof WORLD_COUNTRIES==='undefined')return;
  const borderAlpha=globeZoom>2.5?.48:globeZoom>1.65?.34:.22;

  for(const c of WORLD_COUNTRIES){
    if(!c.geometry)continue;
    ctx.beginPath();
    if(!addPath(ctx,c,w,h))continue;
    const selected=c.id===globeSelected;

    if(selected){
      ctx.save();
      ctx.fillStyle=expedition?'rgba(241,202,111,.46)':'rgba(255,213,83,.88)';
      ctx.shadowColor='rgba(255,184,35,.40)';
      ctx.shadowBlur=Math.max(7,s*.014);
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle='rgba(255,252,226,.98)';
      ctx.lineWidth=Math.max(1.6,s*.0028);
    }else{
      ctx.strokeStyle='rgba(255,252,235,'+borderAlpha+')';
      ctx.lineWidth=globeZoom>2.7?.90:Math.max(.48,s*.00082);
    }
    ctx.stroke();
  }
}
function landClip(ctx,w,h){
  if(typeof WORLD_COUNTRIES==='undefined')return false;ctx.beginPath();
  for(const c of WORLD_COUNTRIES)if(c.geometry)addPath(ctx,c,w,h);ctx.clip();return true;
}
function terrainPatch(ctx,w,h,s,t){
  const p=project(t[1],t[2],w,h);if(!p||p[2]<.08)return;
  const type=t[0],k=t[3]*clamp(p[2]+.20,.58,1.14);
  const r=s*(type==='desert'?.095:type==='snow'?.082:.090)*k;

  ctx.save();
  ctx.translate(p[0],p[1]);
  ctx.rotate(-.12);

  let c0='rgba(38,137,61,.46)',c1='rgba(32,112,55,.13)',blend='multiply';
  if(type==='desert'){c0='rgba(244,183,63,.43)';c1='rgba(210,130,42,.09)';blend='multiply'}
  if(type==='savanna'){c0='rgba(151,157,63,.42)';c1='rgba(110,122,49,.10)';blend='multiply'}
  if(type==='snow'){c0='rgba(255,255,247,.72)';c1='rgba(225,242,239,.14)';blend='screen'}

  ctx.globalCompositeOperation=blend;
  const g=ctx.createRadialGradient(-r*.14,-r*.12,1,0,0,r);
  g.addColorStop(0,c0);
  g.addColorStop(.62,c1);
  g.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle=g;
  ctx.scale(1,.58);
  ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill();
  ctx.restore();

  /* Low-contrast surface marks. These are texture, not icons. */
  ctx.save();
  ctx.globalCompositeOperation=type==='snow'?'screen':'multiply';
  ctx.globalAlpha=clamp(.96-globeZoom*.055,.52,.84);

  const marks=[
    [-.72,-.18],[-.58,.20],[-.46,-.36],[-.34,.38],[-.18,-.20],[-.08,.16],
    [.05,-.38],[.16,.34],[.29,-.12],[.40,.25],[.52,-.32],[.61,.14],[.72,-.02],
    [.02,.49],[-.50,.02]
  ];
  for(let i=0;i<marks.length;i++){
    const dx=marks[i][0]*r*.68,dy=marks[i][1]*r*.42;
    const x=p[0]+dx,y=p[1]+dy,size=Math.max(1.35,s*.0037*k);

    if(type==='forest'){
      ctx.fillStyle=i%3===0?'rgba(24,86,43,.88)':i%2?'rgba(37,111,51,.82)':'rgba(66,133,58,.78)';
      ctx.beginPath();
      ctx.moveTo(x,y-size*1.58);ctx.lineTo(x-size*.86,y+size*.78);ctx.lineTo(x+size*.86,y+size*.78);
      ctx.closePath();ctx.fill();
      ctx.fillStyle='rgba(94,70,42,.62)';ctx.fillRect(x-size*.09,y+size*.60,size*.18,size*.56);
    }else if(type==='desert'){
      ctx.strokeStyle=i%2?'rgba(155,98,33,.64)':'rgba(196,128,39,.60)';
      ctx.lineWidth=Math.max(.75,size*.28);
      ctx.beginPath();ctx.arc(x-size*.18,y,size*1.45,Math.PI*1.08,Math.PI*1.88);ctx.stroke();
      ctx.beginPath();ctx.arc(x+size*.45,y+size*.22,size*.92,Math.PI*1.04,Math.PI*1.82);ctx.stroke();
    }else if(type==='savanna'){
      ctx.strokeStyle='rgba(84,92,39,.68)';
      ctx.lineWidth=Math.max(.75,size*.24);
      ctx.beginPath();ctx.moveTo(x,y+size*.95);ctx.lineTo(x,y-size*.40);ctx.stroke();
      ctx.fillStyle='rgba(96,123,45,.72)';
      ctx.beginPath();ctx.ellipse(x,y-size*.48,size*.92,size*.34,0,0,Math.PI*2);ctx.fill();
    }else{
      ctx.fillStyle='rgba(255,255,250,.70)';
      ctx.beginPath();ctx.arc(x,y,size*.68,0,Math.PI*2);ctx.fill();
    }
  }
  ctx.restore();
}

const LAND_COMPOSITION=[
  // North America
  ['mountains',-121,47,.58],['mountains',-114,42,.54],['mountains',-107,37,.50],
  ['trees',-124,53,.48],['trees',-115,56,.46],['trees',-104,52,.43],['trees',-92,50,.42],['trees',-80,48,.38],
  // South America
  ['mountains',-76,5,.46],['mountains',-73,-8,.56],['mountains',-71,-18,.58],['mountains',-70,-29,.54],['mountains',-70,-39,.48],
  ['jungle',-70,0,.48],['jungle',-63,-4,.56],['jungle',-57,-8,.50],['trees',-52,-15,.38],
  // Europe and Mediterranean
  ['mountains',-4,43,.38],['mountains',10,46,.54],['mountains',22,44,.38],['mountains',44,42,.40],
  ['trees',-4,54,.34],['trees',7,55,.36],['trees',18,59,.43],['trees',28,57,.38],['trees',39,56,.36],
  // Africa
  ['mountains',-6,32,.34],['mountains',11,34,.32],['mountains',38,9,.42],['mountains',35,-4,.34],
  ['trees',-5,8,.30],['trees',8,5,.32],['jungle',20,2,.40],['jungle',27,-3,.36],
  ['trees',31,-14,.32],['trees',25,-24,.30],['trees',18,-31,.28],
  // Asia
  ['mountains',54,35,.34],['mountains',67,34,.40],['mountains',76,31,.62],['mountains',84,31,.66],['mountains',92,34,.48],
  ['mountains',104,36,.34],['mountains',138,36,.30],
  ['trees',49,55,.38],['trees',61,58,.40],['trees',75,58,.42],['trees',90,59,.44],['trees',105,57,.40],['trees',119,53,.35],
  ['trees',76,22,.32],['trees',92,23,.31],['jungle',103,18,.38],['jungle',111,11,.36],['jungle',119,1,.34],
  // Oceania
  ['mountains',147,-37,.32],['trees',145,-28,.30],['trees',151,-35,.28],['jungle',121,-4,.32]
];

const WATER_COMPOSITION=[
  ['ship',-34,28,1.02,0],['ship',66,-18,.86,1],['ship',147,-8,.72,1],
  ['whale',-28,-32,1.02,0],['whale',151,-31,.72,0],
  ['dolphin',-117,17,.64,0],['dolphin',111,-21,.62,0],
  ['island',73,5,.68,0],['island',151,-18,.60,0],['island',-155,20,.52,0],
  ['cloud',-15,46,.72,0],['cloud',37,4,.60,0],['cloud',83,50,.54,0],
  ['cloud',-145,18,.54,0],['cloud',118,-19,.50,0],['cloud',-48,-37,.50,0]
];

function landRelief(ctx,w,h,s){
  ctx.save();
  if(typeof WORLD_COUNTRIES!=='undefined')landClip(ctx,w,h);
  ctx.globalAlpha=expedition?.70:clamp(1.02-globeZoom*.060,.62,.94);
  ctx.globalCompositeOperation='source-over';

  const visible=[];
  for(const f of LAND_COMPOSITION){
    const p=project(f[1],f[2],w,h);
    if(!p||p[2]<.12)continue;
    visible.push({f,p});
  }
  visible.sort((a,b)=>a.p[2]-b.p[2]);

  for(const {f,p} of visible){
    const type=f[0];
    const typeScale=type==='mountains'?1.38:type==='trees'?1.02:1.06;
    const mobileBoost=s<520?1.38:s<760?1.21:1.06,base=clamp(s*.041,14,31);
    const k=base*mobileBoost*f[3]*typeScale*clamp(p[2]+.18,.64,1.10)*clamp(Math.pow(globeZoom,.045),1,1.07);
    const fn=draw[type];
    if(fn)fn(ctx,p[0],p[1],k,!!f[4]);
  }
  ctx.restore();
}

function waterDetails(ctx,w,h,s){
  ctx.save();
  ctx.globalAlpha=clamp(1.02-globeZoom*.075,.52,.90);

  const visible=[];
  for(const f of WATER_COMPOSITION){
    const p=project(f[1],f[2],w,h);
    if(!p||p[2]<.12)continue;
    visible.push({f,p});
  }
  visible.sort((a,b)=>a.p[2]-b.p[2]);

  for(const {f,p} of visible){
    const type=f[0];
    const typeScale=type==='ship'?1.10:type==='whale'?1.02:type==='cloud'?1.08:.98;
    const mobileBoost=s<520?1.40:s<760?1.22:1.08,base=clamp(s*.041,14,30);
    const k=base*mobileBoost*f[3]*typeScale*clamp(p[2]+.18,.64,1.08);
    const fn=draw[type];
    if(fn)fn(ctx,p[0],p[1],k,!!f[4]);
  }
  ctx.restore();
}
const DISCOVERY_COMPOSITION=[
  ['village',16,50,.86],['village',33,56,.62],['village',77,28,.70],
  ['pyramids',30,27,.84],['camel',11,24,.72],
  ['elephant',28,-3,.86],['giraffe',23,-25,.82],
  ['lighthouse',-9,38,.66],['lighthouse',-71,42,.58],
  ['dolphin',-119,18,.72],['dolphin',112,-22,.66],
  ['island',73,5,.58],['plane',7,-1,.54]
];

function discoveryDetails(ctx,w,h,s){
  let mode='explore';try{mode=typeof globeMode==='string'?globeMode:'explore'}catch(_){}
  if(expedition&&globeZoom<2.1)return;
  if(mode!=='explore'&&!expedition)return;
  ctx.save();
  ctx.globalAlpha=expedition?clamp((globeZoom-2.05)*.8,0,.86):clamp(1.14-globeZoom*.080,.70,1);
  const visible=[];
  for(const f of DISCOVERY_COMPOSITION){
    const p=project(f[1],f[2],w,h);
    if(!p||p[2]<.12)continue;
    visible.push({f,p});
  }
  visible.sort((a,b)=>a.p[2]-b.p[2]);
  for(const {f,p} of visible){
    const type=f[0],mobileBoost=s<520?1.52:s<760?1.28:1.10,base=clamp(s*.058,19,40);
    const k=base*mobileBoost*f[3]*clamp(p[2]+.20,.64,1.12)*clamp(Math.pow(globeZoom,.06),1,1.10);
    const fn=draw[type];if(fn)fn(ctx,p[0],p[1],k,!!f[4]);
  }
  ctx.restore();
}

let selectionPulse={id:null,until:0};
function selectedHalo(ctx,w,h,s){
  if(typeof WORLD_COUNTRIES==='undefined'||!globeSelected)return false;
  const c=WORLD_COUNTRIES.find(x=>x.id===globeSelected);if(!c)return false;
  const p=project(c.lon,c.lat,w,h);if(!p||p[2]<.08)return false;
  const active=selectionPulse.id===globeSelected&&Date.now()<selectionPulse.until;
  if(active){
    const phase=1-(selectionPulse.until-Date.now())/650;
    const r=Math.max(12,s*.023)*(1+phase*.46),alpha=Math.max(0,.30-phase*.30);
    ctx.beginPath();ctx.arc(p[0],p[1],r,0,Math.PI*2);
    ctx.strokeStyle='rgba(255,239,160,'+alpha.toFixed(3)+')';
    ctx.lineWidth=Math.max(1.1,s*.0018);ctx.stroke();
  }
  return active;
}
function finish(ctx,w,h,s){
  const shine=ctx.createRadialGradient(w/2-s*.22,h/2-s*.29,s*.01,w/2-s*.06,h/2-s*.09,s*.55);
  shine.addColorStop(0,'rgba(255,255,255,.40)');
  shine.addColorStop(.22,'rgba(255,255,255,.14)');
  shine.addColorStop(.56,'rgba(255,255,255,.035)');
  shine.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle=shine;ctx.fillRect(0,0,w,h);

  const edge=ctx.createRadialGradient(w/2-s*.035,h/2-s*.025,s*.27,w/2,h/2,s*.47);
  edge.addColorStop(.58,'rgba(0,54,80,0)');
  edge.addColorStop(.82,'rgba(0,49,75,.10)');
  edge.addColorStop(1,'rgba(0,31,57,.48)');
  ctx.fillStyle=edge;ctx.fillRect(0,0,w,h);

  const lowerGlow=ctx.createLinearGradient(0,h*.54,0,h);
  lowerGlow.addColorStop(0,'rgba(255,255,255,0)');
  lowerGlow.addColorStop(1,'rgba(0,55,85,.14)');
  ctx.fillStyle=lowerGlow;ctx.fillRect(0,0,w,h);
}
function expeditionPin(ctx,w,h,s){
  if(!expedition||!globeSelected||(stateLayerVisible()&&stateSelected))return;
  const c=countries[globeSelected],p=c&&project(c.lon,c.lat,w,h);
  if(!p||p[2]<.13||Math.hypot(p[0]-w/2,p[1]-h/2)>s*.438)return;
  const [x,y]=p,r=clamp(s*.012,4.2,8);
  ctx.save();ctx.translate(x,y);
  ctx.fillStyle='#53362b';ctx.strokeStyle='#fff1ba';ctx.lineWidth=1.7;
  ctx.beginPath();ctx.moveTo(0,1);ctx.bezierCurveTo(-3,-3,-r,-5,-r,-r-4);
  ctx.arc(0,-r-4,r,Math.PI,0);ctx.bezierCurveTo(r,-5,3,-3,0,1);
  ctx.closePath();ctx.fill();ctx.stroke();
  ctx.beginPath();ctx.arc(0,-r-4,r*.30,0,Math.PI*2);ctx.fillStyle='#ffd47a';ctx.fill();
  ctx.restore();
}
const ATLAS_INK={
  'Europa':'#B2BA8B','Asia':'#D0AD74','Afrika':'#D4AA74',
  'Nord-Amerika':'#A8B595','Sør-Amerika':'#98AB77','Oseania':'#C3A17C'
};
// A schematic pen-and-ink treatment of established mountain regions.
// This is styling, not an elevation dataset; each stroke follows coordinates.
const RELIEF_LINES=[
  {range:[[5.9,60.1],[8.0,62.0],[13.2,65.5],[17.9,68.3]],width:.88}, // Scandinavian Mountains
  {range:[[5.8,44.4],[8.7,46.2],[12.4,47.1],[15.2,47.3]],width:.70}, // Alps
  {range:[[-8.1,31.1],[-5.4,31.7],[-2.8,32.3]],width:.64}, // Atlas
  {range:[[74.4,34.5],[79.6,31.0],[85.5,28.1],[91.5,27.5]],width:1.05}, // Himalaya
  {range:[[-117.0,52.5],[-112.5,46.8],[-107.3,40.3],[-105.6,37.1]],width:1.05}, // Rockies
  {range:[[-77.8,0],[-75.2,-9.5],[-70.7,-19],[-69.1,-29],[-71,-39.5]],width:.95} // Andes
];
let paper;
function atlasPaper(ctx,w,h){
  if(!paper){
    const tile=document.createElement('canvas');tile.width=tile.height=91;
    const t=tile.getContext('2d');let state=728459;
    const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
    for(let i=0;i<4200;i++){
      const x=rand()*91,y=rand()*91,light=rand()>.49;
      t.fillStyle=light?'#fff1bf':'#26352f';t.globalAlpha=.04+rand()*.14;
      t.fillRect(x,y,.4+rand()*.75,.45+rand()*.68);
    }
    paper=ctx.createPattern(tile,'repeat');
  }
  if(paper){ctx.save();ctx.globalAlpha=.33;ctx.fillStyle=paper;ctx.fillRect(0,0,w,h);ctx.restore()}
}
function paintInkRelief(ctx,w,h,s){
  if(globeZoom<1.72)return;
  const alpha=clamp((globeZoom-1.68)*.18,.028,.28);
  ctx.save();ctx.lineCap='round';
  for(const {range,width} of RELIEF_LINES){
    for(let segment=1;segment<range.length;segment++){
      const [a,b]=[range[segment-1],range[segment]],dLon=b[0]-a[0],dLat=b[1]-a[1];
      const steps=clamp(Math.round(Math.hypot(dLon,dLat)*2.4),5,23);
      for(let i=0;i<steps;i++){
        const f=(i+.5)/steps, rough=Math.sin(i*2.38+segment)*.20;
        const p=project(a[0]+dLon*f+rough,a[1]+dLat*f-rough*.6,w,h);
        if(!p||p[2]<.23||p[0]<0||p[0]>w||p[1]<0||p[1]>h)continue;
        const len=clamp(s*.016*(.7+.22*Math.cos(i*1.71))*width*globeZoom*.45,1.6,11);
        ctx.globalAlpha=alpha*(.68+.32*p[2]);
        ctx.lineWidth=1.05;
        ctx.beginPath();ctx.moveTo(p[0]-len*.57,p[1]+len*.18);ctx.lineTo(p[0],p[1]-len*.72);ctx.lineTo(p[0]+len*.56,p[1]+len*.44);
        ctx.strokeStyle='#364132';ctx.stroke();
        ctx.beginPath();ctx.moveTo(p[0]-len*.53,p[1]-len*.08);ctx.lineTo(p[0],p[1]-len*.85);
        ctx.strokeStyle='#FFF0BB';ctx.stroke();
      }
    }
  }
  ctx.restore();
}
let paths=new Map(),pathFrame='';
function expeditionContours(c,w,h){
  const geo=c._detailGeometry||c.geometry;
  if(!geo)return null;
  if(paths.has(geo))return paths.get(geo);
  const path=new Path2D();
  for(const poly of geometryPolygons(geo))for(const ring of poly)drawProjectedLine(path,ring,w,h);
  paths.set(geo,path);return path;
}
function paintExpeditionAtlas(ctx,w,h,s,moving){
  const key=[w,h,globeLon,globeLat,globeZoom,moving].join('|');
  if(pathFrame!==key){paths=new Map();pathFrame=key}
  const land=new Path2D(),fills=new Map(),items=[];
  for(const c of WORLD_COUNTRIES){
    const p=expeditionContours(c,w,h);if(!p)continue;
    const band=ATLAS_INK[c.continent]||'#ADC4AA';
    const group=fills.get(band)||new Path2D();
    group.addPath(p);fills.set(band,group);land.addPath(p);items.push([c,p]);
  }
  const polar=window.LARIA_ANTARCTICA_GEOMETRY;
  if(polar){
    const path=expeditionContours({geometry:polar},w,h);
    if(path){fills.set('#D8E9DF',path);land.addPath(path)}
  }
  const r=s*.46;
  const sea=ctx.createRadialGradient(w/2-r*.28,h/2-r*.40,r*.04,w/2,h/2,r*1.06);
  for(const [t,c] of [[0,'#8EB9AD'],[.27,'#5D9398'],[.62,'#366F86'],[1,'#173E59']])sea.addColorStop(t,c);
  ctx.fillStyle=sea;ctx.fillRect(0,0,w,h);
  ctx.lineJoin='round';
  if(!moving){
    // Shelf is drawn outside the combined silhouette; political borders are painted separately.
    ctx.strokeStyle='rgba(119,199,184,.21)';ctx.lineWidth=Math.max(2,s*.012);ctx.stroke(land);
    ctx.strokeStyle='rgba(178,215,191,.36)';ctx.lineWidth=Math.max(1,s*.0034);ctx.stroke(land);
  }
  for(const [color,path] of fills){
    const light=ctx.createLinearGradient(w*.17,h*.10,w*.86,h*.97);
    light.addColorStop(0,mix(color,'#FFF4CC',.30));
    light.addColorStop(.48,color);
    light.addColorStop(1,mix(color,'#284B4A',.25));
    ctx.fillStyle=light;ctx.fill(path,'evenodd');
  }
  if(!moving){
    ctx.save();ctx.clip(land,'evenodd');
    for(const [kind,lon,lat,amount] of STORY_BIOMES){
      const p=project(lon,lat,w,h);if(!p||p[2]<.22)continue;
      const radius=s*amount*clamp(p[2],.4,1);
      const pigment={forest:'#37644B',desert:'#F6CB7F',snow:'#F2F3E2',savanna:'#737A43'}[kind];
      const wash=ctx.createRadialGradient(p[0],p[1],0,p[0],p[1],radius);
      wash.addColorStop(0,pigment+'69');wash.addColorStop(.65,pigment+'28');wash.addColorStop(1,pigment+'00');
      ctx.fillStyle=wash;ctx.fillRect(p[0]-radius,p[1]-radius,radius*2,radius*2);
    }
    paintInkRelief(ctx,w,h,s);
    ctx.restore();
    atlasPaper(ctx,w,h);
  }
  const borders=new Path2D();
  let selectedPath;
  for(const [c,path] of items){if(c.id===globeSelected)selectedPath=path;else borders.addPath(path)}
  ctx.strokeStyle=globeZoom>=1.68?'rgba(39,66,58,.53)':'rgba(39,66,58,.34)';
  ctx.lineWidth=globeZoom>=1.68?.8:.58;ctx.stroke(borders);
  if(selectedPath){
    ctx.fillStyle=stateLayerVisible()&&stateRecords&&globeSelected==='us'?'rgba(255,215,122,.08)':'rgba(255,215,122,.44)';ctx.fill(selectedPath,'evenodd');
    ctx.strokeStyle='#734D2A';ctx.lineWidth=2.1;ctx.stroke(selectedPath);
    ctx.strokeStyle='#FDE2A1';ctx.lineWidth=1.03;ctx.stroke(selectedPath);
  }
  if(globeZoom<2.6){
    const shade=ctx.createRadialGradient(w/2-r*.26,h/2-r*.30,r*.17,w/2,h/2,r);
    shade.addColorStop(0,'rgba(254,247,198,.14)');shade.addColorStop(.52,'rgba(243,249,223,0)');
    shade.addColorStop(.87,'rgba(14,43,49,.03)');shade.addColorStop(1,'rgba(5,28,43,.27)');
    ctx.fillStyle=shade;ctx.fillRect(0,0,w,h);
  }
  if(!moving&&globeZoom>=3.4)for(const c of WORLD_COUNTRIES){
    if(c.id===globeSelected||!isTinyCountry(c))continue;
    const p=project(c.lon,c.lat,w,h);
    if(!p||p[2]<.4)continue;
    ctx.beginPath();ctx.arc(p[0],p[1],2.8,0,Math.PI*2);
    ctx.fillStyle='#FFF4D1';ctx.fill();ctx.strokeStyle='#4C5D45';ctx.lineWidth=1;ctx.stroke();
  }
}
function expeditionLabels(ctx,w,h,s){
  if(!expedition||window.__lariaGlobeInteracting)return;
  const close=globeZoom>=1.58;
  // Land names favor major nearby neighbors; sea labels have their own style.
  const seas=[['Atlanterhavet',-36,22],['Stillehavet',-143,7],['Indiahavet',82,-27],['Norskehavet',1.5,66],['Nordsjøen',2.8,56.8],['Middelhavet',16,35.6],['Østersjøen',20.1,57.0]];
  const broad=[['Europa',19,51],['Asia',90,51],['Afrika',20,8],['Nord-Amerika',-101,49],['Sør-Amerika',-61,-17],['Oseania',136,-24]];
  const anchors={se:[15.7,57.9],fi:[26,64.2],dk:[9.2,56.1],is:[-18.6,65.1],de:[10.4,51.5]};
  const focus=countries[globeSelected];
  const neighbours={no:['se','fi','dk','is'],se:['no','fi','dk'],dk:['se','de','no'],fi:['se','no','ee']};
  const nearby=neighbours[globeSelected]||[];
  const list=(close?WORLD_COUNTRIES.filter(c=>c.id!==globeSelected&&c.geometry&&!isTinyCountry(c)).map(c=>[c.name,...(anchors[c.id]||[c.lon,c.lat]),nearby.includes(c.id)?nearby.length-nearby.indexOf(c.id):0]):broad)
    .map(v=>[v[0],project(v[1],v[2],w,h),v[3]||0]).filter(v=>v[1]&&v[1][2]>.30)
    .sort((a,b)=>b[2]-a[2]||Math.hypot(a[1][0]-w/2,a[1][1]-h/2)-Math.hypot(b[1][0]-w/2,b[1][1]-h/2));
  const used=[];
  const size=clamp(s*(close?.036:.043),11,16);
  ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';
  function reserve(x,y,hw,hh){
    if(Math.hypot(Math.abs(x-w/2)+hw,Math.abs(y-h/2)+hh)>s*.43||
       used.some(a=>Math.abs(a.x-x)<a.hw+hw+5&&Math.abs(a.y-y)<a.hh+hh+4))return false;
    used.push({x,y,hw,hh});return true;
  }
  if(focus&&!(stateLayerVisible()&&stateRecords&&focus.id==='us')){
    const p=project(focus.lon,focus.lat,w,h);
    if(p&&p[2]>.25){
      const [x,y]=p;ctx.font='750 '+(size+1)+'px system-ui,sans-serif';
      const hw=ctx.measureText(focus.name).width/2+9;
      if(Math.hypot(x-w/2,y-h/2)<s*.43)used.push({x,y:y-6,hw:12,hh:15});
      const positions=focus.id==='no'?[[x-hw-22,y-10],[x,y-38],[x+hw+22,y-15],[x,y+30]]:[[x,y-38],[x-hw-22,y-15],[x+hw+22,y-15],[x,y+30]];
      for(const [cx,cy] of positions){
        if(!reserve(cx,cy,hw,11))continue;
        const fromX=clamp(x,cx-hw+4,cx+hw-4),fromY=cy<y?cy+11:cy-11;
        used.push({x:(fromX+x)/2,y:(fromY+y-8)/2,hw:Math.abs(fromX-x)/2+2,hh:Math.abs(fromY-y+8)/2+2});
        ctx.beginPath();ctx.moveTo(fromX,fromY);ctx.lineTo(x,y-8);
        ctx.strokeStyle='#FFF2C5';ctx.lineWidth=1.5;ctx.stroke();
        ctx.beginPath();ctx.roundRect(cx-hw,cy-11,hw*2,22,7);
        ctx.fillStyle='#FFF1C8';ctx.fill();ctx.strokeStyle='#5C3F2D';ctx.lineWidth=1;ctx.stroke();
        ctx.fillStyle='#35291F';ctx.fillText(focus.name,cx,cy+.5);break;
      }
    }
  }
  ctx.font=(close?'670 ':'760 ')+size+'px '+(close?'system-ui,sans-serif':'Georgia,serif');
  let count=0;
  for(const [name,p] of list){
    const [x,y]=p,hw=ctx.measureText(name).width/2+4;
    if(!reserve(x,y,hw,size*.72))continue;
    ctx.lineWidth=2.4;ctx.strokeStyle='#F4EAD6';ctx.strokeText(name,x,y);
    ctx.fillStyle='#223E3B';ctx.fillText(name,x,y);
    if(++count>=(s<470?4:7))break;
  }
  ctx.font='italic 600 '+clamp(size,11,16)+'px Georgia,serif';
  let waterCount=0;
  for(const [name,lon,lat] of (close?seas.slice(3):seas.slice(0,3))){
    const p=project(lon,lat,w,h);if(!p||p[2]<.31||!reserve(p[0],p[1],ctx.measureText(name).width/2+6,size*.74))continue;
    ctx.lineWidth=2.6;ctx.strokeStyle='#234c63';ctx.strokeText(name,p[0],p[1]);ctx.fillStyle='#e3f2e5';ctx.fillText(name,p[0],p[1]);
    if(++waterCount>=(s<470?1:2))break;
  }
  ctx.restore();
}
function premiumDraw(){
  /* The discovery globe is an opt-in paint experiment. Some legacy resize
     observers call this renderer directly (rather than via window.drawGlobe),
     so honour the isolated preview before touching the shared canvas. */
  if(window.__lariaDiscoveryGlobePreview===true&&typeof window.LARIA_DISCOVERY_GLOBE_DRAW==='function'){
    return window.LARIA_DISCOVERY_GLOBE_DRAW();
  }
  const canvas=document.getElementById('globe-canvas');if(!canvas)return;
  if(!canvas._cssW||!canvas._cssH){try{resizeGlobe()}catch(_){}}
  if(!canvas._cssW||!canvas._cssH)return;

  const w=canvas._cssW,h=canvas._cssH,s=Math.min(w,h),dpr=canvas._dpr||1,ctx=canvas.getContext('2d');
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.clearRect(0,0,w,h);

  ctx.save();
  ctx.beginPath();
  ctx.arc(w/2,h/2,s*.46,0,Math.PI*2);
  ctx.clip();

  /* Geography is authoritative: every visible land pixel is drawn inside
     its real country geometry. Never substitute the painted equirectangular
     concept image: its coastline is not geographically registered. */
  const moving=window.__lariaGlobeInteracting===true;
  window.__LARIA_GLOBE_RENDER_SOURCE='country-geometry';
  if(expedition){paintExpeditionAtlas(ctx,w,h,s,moving)}else{
  ocean(ctx,w,h,s);
  if(!moving)paintLandDepth(ctx,w,h,s);
  paintContinents(ctx,w,h,s);
  paintCountryVariation(ctx,w,h);
  if(!moving){
    paintAtlasTexture(ctx,w,h,s);
    paintStoryBiomes(ctx,w,h,s);
    ctx.save();
    if(landClip(ctx,w,h))for(const t of TERRAIN)terrainPatch(ctx,w,h,s,t);
    ctx.restore();
    if(!expedition||globeZoom>=1.36)landRelief(ctx,w,h,s);
    paintMasteryOverlay(ctx,w,h,s);
  }

  paintPolarLand(ctx,w,h,s);
  if(expedition&&window.LARIA_ANTARCTICA_GEOMETRY){
   ctx.beginPath();if(addPath(ctx,{id:'aq',geometry:window.LARIA_ANTARCTICA_GEOMETRY},w,h)){ctx.fillStyle='#C9E0E2';ctx.fill()}
  }
  paintCountryBorders(ctx,w,h,s);

  /* Keep inexpensive georeferenced ships, clouds and discovery markers
     present during one-finger rotation and pinch. Only the costly polygon
     clipping / watercolor texture passes are paused while moving. */
  waterDetails(ctx,w,h,s);
  discoveryDetails(ctx,w,h,s);
  }
  let selectionAnimating=false;
  canvas.dataset.contours=expedition&&qualityStatus.map?'natural-earth-50m':'base';
  if(!expedition&&!moving)selectionAnimating=selectedHalo(ctx,w,h,s);
  if(!moving&&typeof globeMode==='string'&&(globeMode==='mine'||(expedition&&window.LARIA_GLOBE_MY_LAYER))&&typeof WORLD_COUNTRIES!=='undefined'&&typeof drawMasteryMarker==='function'){
    for(const c of WORLD_COUNTRIES)drawMasteryMarker(ctx,c,w,h);
  }

  let pulsing=false;
  try{if(typeof drawGlobePulse==='function')pulsing=drawGlobePulse(ctx,w,h)}catch(_){}
  if(!expedition)finish(ctx,w,h,s);
  expeditionPin(ctx,w,h,s);
  expeditionLabels(ctx,w,h,s);
  const usaStateVisible=paintUSAStates(ctx,w,h,moving);
  ctx.restore();
  syncUSAStateCard(usaStateVisible);

  ctx.beginPath();
  ctx.arc(w/2,h/2,s*.46,0,Math.PI*2);
  if(expedition){
    const rim=ctx.createLinearGradient(w*.15,h*.08,w*.83,h*.95);
    rim.addColorStop(0,'#f8edce');rim.addColorStop(.34,'#b8d9cf');rim.addColorStop(.73,'#52888d');rim.addColorStop(1,'#1e4b60');
    ctx.strokeStyle=rim;ctx.lineWidth=Math.max(1.75,s*.0041);
  }else{
    ctx.strokeStyle='rgba(248,255,255,.99)';
    ctx.lineWidth=Math.max(4.2,s*.0082);
  }
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(w/2-s*.10,h/2-s*.19,s*.33,3.84,5.18);
  ctx.strokeStyle=expedition?'rgba(250,249,220,.10)':'rgba(255,255,255,.24)';
  ctx.lineWidth=Math.max(1.6,s*.004);
  ctx.stroke();

  if(pulsing||selectionAnimating)requestAnimationFrame(()=>window.drawGlobe?.());
}
function install(){
  if(window.__lariaGlobeV25Installed||typeof window.drawGlobe!=='function'||typeof window.globeProject!=='function'||typeof window.setGlobeMode!=='function'||typeof window.selectGlobeCountry!=='function')return false;
  ensurePremiumShell();

  const baseDraw=window.drawGlobe;
  const baseSet=window.setGlobeMode;
  const baseSelect=window.selectGlobeCountry;
  window.__lariaGlobeClassicDraw=baseDraw;

  const routedDraw=function(){
    /* The classic-mode router captures the old renderer by closure. It can be
       called directly by selection, resize and atlas transitions, bypassing
       window.drawGlobe. Delegate only on the explicit isolated preview. */
    if(window.__lariaDiscoveryGlobePreview===true&&
       typeof window.LARIA_DISCOVERY_GLOBE_DRAW==='function'&&
       screen.dataset.mapPerspective==='globe'){
      try{
        const canvas=document.getElementById('globe-canvas');
        const rect=canvas?.getBoundingClientRect();
        if(rect&&rect.width>1&&rect.height>1&&
           (Math.abs((canvas._cssW||0)-Math.round(rect.width))>1||
            Math.abs((canvas._cssH||0)-Math.round(rect.height))>1))
          resizeGlobe();
      }catch(_){}
      return window.LARIA_DISCOVERY_GLOBE_DRAW();
    }
    try{
      if(typeof globeMode==='string'&&globeMode==='classic'){
        // Switching from the fullscreen atlas to the square globe changes the
        // canvas CSS dimensions. Always resize its bitmap BEFORE projecting
        // points, including on mobile WebKit. A stale 390x844 bitmap in a
        // 367x367 CSS element distorts the globe and tap/zoom geometry.
        const canvas=document.getElementById('globe-canvas');
        const rect=canvas?.getBoundingClientRect();
        if(rect&&rect.width>1&&rect.height>1&&
           (Math.abs((canvas._cssW||0)-Math.round(rect.width))>1||
            Math.abs((canvas._cssH||0)-Math.round(rect.height))>1))
          resizeGlobe();
        return expedition?premiumDraw.apply(this,arguments):baseDraw.apply(this,arguments);
      }
    }catch(_){}
    return premiumDraw.apply(this,arguments);
  };

  const routedSelect=function(id){
    const previous=typeof globeSelected==='string'?globeSelected:null;
    stateSelected=null;
    const result=baseSelect.call(this,id);
    if(id&&id!==previous&&(!expedition||!matchMedia('(prefers-reduced-motion: reduce)').matches))selectionPulse={id,until:Date.now()+850};
    enhanceSelectedCountryV24(id);
    if(expedition)screen.dataset.hasSelectedLand=id?'true':'false';
    requestAnimationFrame(routedDraw);
    return result;
  };

  const routedSet=function(mode){
    stateSelected=null;
    const next=mode==='classic'?'classic':(mode==='mine'?'mine':'explore');
    if(next==='classic'){
      try{globeMode='classic'}catch(_){}
      syncPremiumChrome(next);
      if(typeof globeSelected==='string'&&globeSelected)enhanceSelectedCountryV24(globeSelected);
      requestAnimationFrame(()=>{try{resizeGlobe()}catch(_){} requestAnimationFrame(routedDraw)});
      return;
    }
    const result=baseSet.call(this,next);
    syncPremiumChrome(next);
    if(typeof globeSelected==='string'&&globeSelected)enhanceSelectedCountryV24(globeSelected);
    requestAnimationFrame(routedDraw);
    return result;
  };

  window.drawGlobe=routedDraw;
  window.selectGlobeCountry=routedSelect;
  window.setGlobeMode=routedSet;
  try{drawGlobe=routedDraw}catch(_){}
  try{selectGlobeCountry=routedSelect}catch(_){}
  try{setGlobeMode=routedSet}catch(_){}

  // A CSS layout switch can complete AFTER the click handler's first frame.
  // Observe the real container dimensions and repaint only if geometry changes.
  const globeCanvas=document.getElementById('globe-canvas');
  const globeFrame=screen.querySelector('.globe-wrap');
  if(globeCanvas&&globeFrame&&typeof ResizeObserver==='function'){
    let resizePending=false;
    const geometryObserver=new ResizeObserver(()=>{
      if(resizePending||!screen.classList.contains('active')||
         screen.dataset.mapPerspective!=='globe')return;
      resizePending=true;
      requestAnimationFrame(()=>{
        resizePending=false;
        if(screen.classList.contains('active')&&screen.dataset.mapPerspective==='globe')
          routedDraw();
      });
    });
    geometryObserver.observe(globeFrame);
    geometryObserver.observe(globeCanvas);
  }
  document.querySelectorAll('#globe-mode [data-globe-mode]').forEach(btn=>{btn.onclick=()=>routedSet(btn.dataset.globeMode)});
  syncPremiumChrome(typeof globeMode==='string'?globeMode:'explore');

  window.__lariaGlobeV25Installed=true;
  screen.dataset.globeVersion='30';
  requestAnimationFrame(()=>{try{resizeGlobe();routedDraw()}catch(_){}});
  return true;
}
function seed(){
  try{
    ensurePremiumShell();
    if(!expedition&&!globeSelected&&typeof WORLD_COUNTRIES!=='undefined'&&typeof selectGlobeCountry==='function'){
      const c=WORLD_COUNTRIES.find(x=>x?.name==='Tsjad');if(c)selectGlobeCountry(c.id);
    }else if(typeof globeSelected==='string'&&globeSelected){
      enhanceSelectedCountryV24(globeSelected);
    }
    syncPremiumChrome(typeof globeMode==='string'?globeMode:'explore');
  }catch(_){}
}
let tries=0;const boot=setInterval(()=>{tries++;if(install()){clearInterval(boot);seed()}else if(tries>80)clearInterval(boot)},50);
new MutationObserver(()=>{
  if(screen.classList.contains('active')){
    install();seed();requestAnimationFrame(()=>{try{resizeGlobe();premiumDraw()}catch(_){}});
  }
}).observe(screen,{attributes:true,attributeFilter:['class']});
window.addEventListener('resize',()=>{if(screen.classList.contains('active'))requestAnimationFrame(()=>{try{resizeGlobe();premiumDraw()}catch(_){}})});
})();
