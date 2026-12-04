/* Trollklokka uses real controls over independent scenery, clock, troll and boat. */
(function(){
  'use strict';
  const E=window.LARIA_TROLLKLOKKA_ENGINE, screen=document.getElementById('trollklokka-screen');
  if(!E||!screen)return;
  const PREVIEW_ONLY=false;
  const enabled=()=>!PREVIEW_ONLY||new URLSearchParams(location.search).get('lariaTrollklokka')==='1';
  const path='./assets/trollklokka/';
  const bridge=()=>window.LARIA_TALLVIKA_BRIDGE;
  const troll=()=>window.LARIA_TROLL_ACTOR;
  const icons={
    listen:'<path d="M3 9h4l5-4v14l-5-4H3zm12-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
    hint:'<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 5 2.4c-1.3.8-2 1-2 2.6m0 3h.01"/>'
  };
  const icon=name=>'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+icons[name]+'</svg>';
  const faceMarkup=Array.from({length:60},(_,i)=>{
    const major=i%5===0, angle=i*6;
    return '<path d="M150 16v'+(major?10:4)+'" transform="rotate('+angle+' 150 150)" class="'+(major?'tk-tick-major':'tk-tick')+'"/>';
  }).join('')+Array.from({length:12},(_,i)=>{
    const angle=(i+1)*Math.PI/6;
    return '<text x="'+(150+101*Math.sin(angle)).toFixed(2)+'" y="'+(151-101*Math.cos(angle)).toFixed(2)+'">'+(i+1)+'</text>';
  }).join('');
  let index=0,time=0,done=false,moved=false,attempts=0,drag=null,spoken=null,profile=null,part='hour',submitPress=null,lastTouchSubmit=-Infinity;
  const mission=()=>E.lesson[index];
  const nodes={};
  function save(){
    // Store only this tiny activity state through Læria's existing persistence.
    if(!profile||bridge()?.state()?.profile!==profile)return;
    profile.trollklokka={id:mission().id,time,done};
    try{bridge()?.save();}catch(_){}
  }
  function build(){
    screen.innerHTML='<div class="tk-stage"><img class="tk-landscape" src="'+path+'brygga-v1.webp" alt="" draggable="false"><div class="tk-shade"></div>'
      +'<header class="tk-header"><button class="tk-wood tk-back" id="trollklokka-back" type="button">‹ <span>Tallvika</span></button><h1 class="tk-wood" tabindex="-1">Trollklokka</h1><span class="tk-progress" aria-label="Oppdrag"></span></header>'
      +'<div class="tk-water"><img class="tk-boat" src="'+path+'fjordbaten-v1.webp" alt="" draggable="false"></div>'
      +'<img class="tk-dock" src="'+path+'brygga-v1.webp" alt="" draggable="false">'
      +'<div class="tk-clock" aria-label="Bryggeklokka"><img class="tk-cabinet" src="'+path+'bryggeklokke-v1.webp" alt="" draggable="false">'
      +'<div class="tk-face"><svg viewBox="0 0 300 300" aria-hidden="true" focusable="false">'+faceMarkup
      +'<defs><linearGradient id="tk-red" x2="100%" y2="14%"><stop stop-color="#e26747"/><stop offset=".55" stop-color="#af3623"/><stop offset="1" stop-color="#872a1c"/></linearGradient><linearGradient id="tk-blue" x2="100%" y2="14%"><stop stop-color="#639dc9"/><stop offset=".55" stop-color="#286285"/><stop offset="1" stop-color="#17415e"/></linearGradient><radialGradient id="tk-gold" cx="35%" cy="30%" r="75%"><stop stop-color="#fff1a7"/><stop offset=".4" stop-color="#e9b750"/><stop offset="1" stop-color="#ae681c"/></radialGradient></defs>'
      +'<g class="tk-hour"><path d="M150 73l11 18-3 63h-16l-3-63z"/></g><g class="tk-minute"><path d="M150 57l8 16-2 83h-12l-2-83z"/></g>'
      +'<circle class="tk-hub" cx="150" cy="150" r="10"/></svg>'
      +'<button class="tk-grip" data-part="hour" type="button" aria-label="Flytt timeviseren"></button>'
      +'<button class="tk-grip" data-part="minute" type="button" aria-label="Flytt minuttviseren"></button>'
      +'<span class="tk-analog-name tk-sr"></span></div><output class="tk-digital" aria-label="Digital tid"></output></div>'
      +'<button class="tk-troll laria-troll-host" data-laria-troll-mood="idle" type="button" aria-label="Få et hint fra trollet"></button>'
      +'<div class="tk-instruction"><p class="tk-order"></p><p class="tk-status" role="status"></p></div>'
      +'<div class="tk-controls" aria-label="Still klokka">'
      +'<button type="button" data-step="hour,-1" aria-label="Én time tilbake">−</button><span class="tk-label tk-hour-label">Time</span>'
      +'<button type="button" data-step="hour,1" aria-label="Én time fram">+</button>'
      +'<button type="button" data-step="minute,-1" aria-label="Fem minutter tilbake">−</button><span class="tk-label tk-minute-label">Minutt</span>'
      +'<button type="button" data-step="minute,1" aria-label="Fem minutter fram">+</button></div>'
      +'<footer class="tk-footer"><button type="button" data-action="listen" class="tk-wood" aria-label="Hør oppgaven">'+icon('listen')+'</button>'
      +'<button type="button" data-action="hint" class="tk-wood" aria-label="Få et hint">'+icon('hint')+'</button>'
      +'<button type="button" data-action="submit" class="tk-wood tk-submit">Klar!</button></footer></div>';
    Object.assign(nodes,Object.fromEntries(['stage','boat','face','hour','minute','digital','analog-name','order','status','progress','troll','submit','controls'].map(name=>[name,screen.querySelector('.tk-'+name)])));
  }
  function orderText(){
    const item=mission();
    if(item.mode==='toAnalog')return 'Billetten viser '+E.format(item.goal)+'. Still viserne!';
    const timeOfDay=item.goal<720?'om morgenen':item.goal<1080?'om ettermiddagen':'om kvelden';
    if(item.mode==='toDigital')return 'Det er '+(item.goal<720?'morgen':'ettermiddag')+'. Les viserne og still den digitale klokka.';
    return 'Båten går '+E.words(item.goal)+' '+timeOfDay+'. Still klokka!';
  }
  function display(){
    const item=mission(), analog=item.mode==='toDigital'?item.goal:time;
    const a=E.angles(analog);
    for(const hand of ['hour','minute']){
      nodes[hand].setAttribute('transform','rotate('+a[hand]+' 150 150)');
      // Different radii keep both grab targets available when the hands align.
      const radius=hand==='hour'?19:29, angle=a[hand]*Math.PI/180;
      const grip=nodes.face.querySelector('[data-part='+hand+']');
      grip.style.left=50+Math.sin(angle)*radius+'%';
      grip.style.top=50-Math.cos(angle)*radius+'%';
      grip.setAttribute('aria-pressed',String(part===hand));
      grip.hidden=item.mode==='toDigital'||done;
    }
    nodes.digital.setAttribute('aria-label',item.mode==='toAnalog'?'Tid på billetten':'Digital tid');
    nodes.digital.textContent=E.format(item.mode==='toAnalog'?item.goal:time);
    // For non-visual users this is a playable equivalent to looking at the face.
    nodes['analog-name'].textContent='Viserne viser '+E.words(analog)+'.';
  }
  function render(){
    nodes.stage.dataset.done=String(done);
    nodes.stage.dataset.mode=mission().mode;
    nodes.progress.textContent=(index+1)+' / '+E.lesson.length;
    nodes.progress.setAttribute('aria-label','Oppdrag '+(index+1)+' av '+E.lesson.length);
    nodes.order.textContent=done?
      (index===E.lesson.length-1?'Alle båtene kom av gårde!':'Klokka stemmer. Der går båten!'):orderText();
    nodes.status.textContent=done?E.format(mission().goal)+' er '+E.words(mission().goal)+'.':'';
    nodes.submit.textContent=done?(index===E.lesson.length-1?'Spill igjen':'Neste båt'):'Klar!';
    nodes.controls.hidden=done;
    nodes.stage.querySelector('[data-action=hint]').hidden=done;
    nodes.troll.disabled=done;
    display();
  }
  function stopSpeech(){
    if(!spoken)return;spoken=null;
    try{window.speechSynthesis?.cancel();}catch(_){}
  }
  function say(text){
    if(bridge()?.state()?.preferences?.sound===false||typeof window.SpeechSynthesisUtterance!=='function')return;
    try{
      stopSpeech();
      const u=new SpeechSynthesisUtterance(text);u.lang='nb-NO';u.rate=.9;
      const voice=window.speechSynthesis.getVoices().find(v=>v.localService&&/^(nb|no)[-_]NO$/i.test(v.lang));
      if(voice)u.voice=voice;
      spoken=u;
      u.onend=u.onerror=()=>{if(spoken===u)spoken=null;};
      window.speechSynthesis.speak(u);
    }catch(_){}
  }
  function giveHint(read){
    if(done)return;
    const text=E.hint(mission(),time,attempts>0);
    nodes.status.textContent=text;
    troll()?.mood?.(nodes.troll,'help',{say:false,duration:1050});
    if(read)say(text);
  }
  function update(next){
    if(next!==time){time=next;moved=true;nodes.status.textContent='';if(!drag)save();}
    display();
  }
  function submit(){
    if(done){
      if(index===E.lesson.length-1)index=0;else index++;
      time=mission().start;done=false;moved=false;attempts=0;part='hour';save();render();
      return;
    }
    if(!E.matches(mission(),time)){
      attempts++;
      if(attempts>=2)giveHint(false);
      else{
        nodes.status.textContent=moved?(mission().mode==='toDigital'?'Ikke helt ennå. Se på viserne én gang til.':'Ikke helt ennå. Flytt en viser og prøv igjen.'):'Prøv å stille klokka først.';
        troll()?.mood?.(nodes.troll,'encourage',{say:false,duration:950});
      }
      return;
    }
    done=true;stopSpeech();save();render();
    troll()?.mood?.(nodes.troll,'celebrate',{say:false,duration:1200});
  }
  function back(){
    stopSpeech();drag=null;
    window.openSubject?.('math');
    requestAnimationFrame(()=>document.querySelector('#tallvika-world [data-tv=clock]')?.focus({preventScroll:true}));
  }
  screen.addEventListener('click',event=>{
    const b=event.target.closest('button');if(!b)return;
    if(b.id==='trollklokka-back')back();
    if(b===nodes.troll||b.dataset.action==='hint')giveHint(true);
    if(b.dataset.action==='listen')say(done?nodes.order.textContent+(nodes.status.textContent?' '+nodes.status.textContent:''):orderText());
    if(b.dataset.action==='submit'&&(event.detail===0||performance.now()-lastTouchSubmit>500))submit();
    if(b.dataset.step&&!done){
      const [hand,delta]=b.dataset.step.split(',');part=hand;
      const changed=E.step(time,hand,Number(delta));
      // The analog displays the ticket's half-day; manipulating its hands must
      // not silently turn a morning task into an evening task.
      update(mission().mode==='toDigital'?changed:changed%720+Math.floor(mission().goal/720)*720);
    }
  });
  function move(event,continuous=false){
    const r=nodes.face.getBoundingClientRect();
    const dx=event.clientX-r.left-r.width/2,dy=event.clientY-r.top-r.height/2;
    if(Math.hypot(dx,dy)<r.width*.12)return;
    const angle=Math.atan2(dx,-dy)*180/Math.PI;
    const changed=E.setHand(time,part,angle,continuous);
    update(changed%720+Math.floor(mission().goal/720)*720);
  }
  // Chromium can suppress the synthetic click immediately after dragging a
  // clock hand. A validated touch release on the submit button still counts.
  screen.addEventListener('pointerdown',event=>{
    if(event.isPrimary&&event.pointerType==='touch'&&nodes.submit?.contains(event.target)){
      submitPress={id:event.pointerId,x:event.clientX,y:event.clientY};
    }
    if(!event.isPrimary||event.button!==0||done||mission().mode==='toDigital'||!event.target.closest('.tk-face'))return;
    const hand=event.target.closest('[data-part]')?.dataset.part;
    drag={id:event.pointerId};nodes.face.setPointerCapture(event.pointerId);
    if(hand){part=hand;display();}else move(event);
  });
  screen.addEventListener('pointermove',event=>{
    if(submitPress?.id===event.pointerId&&Math.hypot(submitPress.x-event.clientX,submitPress.y-event.clientY)>12)submitPress=null;
    if(drag?.id===event.pointerId)move(event,true);
  });
  screen.addEventListener('pointerup',event=>{
    if(submitPress?.id!==event.pointerId)return;
    submitPress=null;
    if(!nodes.submit.contains(document.elementFromPoint(event.clientX,event.clientY)))return;
    lastTouchSubmit=performance.now();
    submit();
  });
  screen.addEventListener('pointercancel',event=>{if(submitPress?.id===event.pointerId)submitPress=null;});
  for(const type of ['pointerup','pointercancel','lostpointercapture'])
    screen.addEventListener(type,event=>{if(drag?.id===event.pointerId){drag=null;save();}});
  screen.addEventListener('keydown',event=>{
    const hand=event.target.closest('[data-part]')?.dataset.part;
    if(!hand||done)return;
    if(event.key===' '||event.key==='Enter'){part=hand;display();return;}
    const delta={ArrowLeft:-1,ArrowDown:-1,ArrowUp:1,ArrowRight:1}[event.key];
    if(!delta)return;
    event.preventDefault();part=hand;
    update(E.step(time,hand,delta)%720+Math.floor(mission().goal/720)*720);
  });
  new MutationObserver(()=>{if(!screen.classList.contains('active')){drag=null;submitPress=null;stopSpeech();}})
    .observe(screen,{attributes:true,attributeFilter:['class']});
  window.LARIA_TROLLKLOKKA=Object.freeze({get enabled(){return enabled();},open(){
    if(!enabled())return false;
    profile=bridge()?.state()?.profile;
    ({index,time,done}=E.restore(profile?.trollklokka));attempts=0;drag=null;moved=false;part='hour';
    if(!nodes.stage)build();
    const choice=troll()?.choice?.()||'storesoster';
    nodes.troll.dataset.troll=choice;
    nodes.troll.classList.add('laria-troll-actor');
    const img=document.createElement('img');
    img.alt='';img.draggable=false;img.src=troll()?.source?.(choice)||'./assets/troll-b/gangemagi-troll/storesoster.webp';
    nodes.troll.replaceChildren(img);
    window.showScreen('trollklokka');
    render();screen.querySelector('h1').focus({preventScroll:true});
    troll()?.refresh?.(nodes.troll);
    return true;
  }});
})();
