/* Source-derived activity sign rail. The locked Grovanova illustration is read, never changed. */
(function(){
 'use strict';
 const SOURCE='./assets/home-v16/laria-grovanova-v16-landscape-original.png';
 const SHA='9019d2d7be86d0f96d59770c0d141b935b1c4195fecc4e1dcfbf531ce226e028';
 const CROP={x:41,y:532,w:315,h:90};
 // Outer wood silhouette only. Do not carry the blue sky, leaves or grass into the rail.
 const OUTLINE=[[82,538],[106,535],[272,535],[326,535],[333,537],[337,541],[343,550],[353,570],[354,575],[350,583],[341,602],[335,609],[327,612],[274,613],[111,620],[77,620],[69,616],[60,606],[50,591],[44,579],[44,574],[52,558],[65,544],[74,539]];
 let cached;
 // Painted enamel badges: clear silhouettes at iPad size, not emoji or
 // abstract toolbar icons. All vectors are decorative; existing action names stay live.
 const enamel=(shapes)=>'<svg class="laria-enamel" viewBox="0 0 32 32" focusable="false" aria-hidden="true"><g stroke="#482717" stroke-width="1.55" stroke-linejoin="round" stroke-linecap="round">'+shapes+'</g></svg>';
 const twinkle='<path d="m26 1 1.6 4.4L32 7l-4.4 1.6L26 13l-1.6-4.4L20 7l4.4-1.6z" fill="#ffe49a" stroke="none"/>';
 const book=(cover)=>'<path d="M2.5 10q7-3 13.5 1.5Q22.5 7 29.5 10v16q-7-2.8-13.5.5Q9 23.2 2.5 26z" fill="'+cover+'"/><path d="M5 10q5-1.5 11 2 6-3.5 11-2v12.5q-6.5-1-11 2.2Q11.5 21.5 5 22.5z" fill="#fff2d4"/><path d="M16 12v12m-7-10 4 1m-4 3 4 1m6-4 4-1m-4 5 4-1" fill="none" stroke="#aa6945"/>';
 const icons={
  'eg:words':enamel('<rect x="5" y="6" width="20" height="18" rx="3" fill="#f5ca74" transform="rotate(-8 15 15)"/><path d="m9 21 5-10 5 10m-8-3h6" fill="none" stroke="#542e21" stroke-width="2.1"/><path d="M24 17q-3.5 4-3.5 6.5a3.5 3.5 0 0 0 7 0Q27.5 21 24 17z" fill="#76c9e3"/>'+twinkle),
  'eg:find':enamel('<path d="m19 19 9 8-3 3-9-8z" fill="#f0a16f"/><circle cx="13" cy="13" r="9.2" fill="#8ed6e0"/><path d="m9 16 4-7 4 7m-6-2h4" fill="none" stroke="#59331f" stroke-width="1.8"/>'+twinkle),
  'eg:reading':enamel(book('#f191a6')+twinkle),
  'tv:multiply':enamel('<path d="m6 25 11-13 4 3-11 13z" fill="#e6a46b"/><path d="m22 3 2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#ffe083"/><path d="M7 6v7m-3.5-3.5h7" fill="none" stroke="#a2e3d0" stroke-width="2"/><circle cx="25.5" cy="22.5" r="2" fill="#f4a0a9" stroke="none"/>'),
  'tv:fraction':enamel('<path d="M16 7a11 11 0 1 0 11 11H16z" fill="#ffbc73"/><path d="M20 3a11 11 0 0 1 9 10h-9z" fill="#ff8a80"/><path d="M7 23a10 10 0 0 0 15 2" fill="none" stroke="#d1794d"/><circle cx="10.5" cy="15" r="2" fill="#e47664" stroke="none"/><circle cx="16" cy="23" r="2" fill="#e47664" stroke="none"/>'),
  'tv:table':enamel('<rect x="4" y="4" width="24" height="24" rx="4" fill="#9dddc9"/><path d="M5 8a3 3 0 0 1 3-3h16a3 3 0 0 1 3 3v4H5z" fill="#ffb971" stroke="none"/><path d="M12 6v20m8-20v20M6 12h20M6 20h20" fill="none"/><path d="M8.5 15.5h1m7 8h1" stroke="#3d6f6a" stroke-width="2.4"/>'),
  'tv:clock':enamel('<circle cx="16" cy="16" r="11" fill="#ffe083"/><path d="M16 8v8l5 3" fill="none"/>'+twinkle),
  'tv:shop':enamel('<path d="M4 14h24l-3.5 13h-17z" fill="#ffb171"/><path d="m9 14 4-8m10 8-4-8M11 18v5m5-5v5m5-5v5" fill="none"/>'+twinkle),
  'ki:words':enamel('<rect x="4" y="5" width="15" height="15" rx="3" transform="rotate(-8 11 12)" fill="#a9d49c"/><rect x="15" y="14" width="14" height="14" rx="3" transform="rotate(7 21 21)" fill="#f49b9f"/><path d="m7 15 3-7 3 7m-5-2h4m6 11v-7h3q4 1 1 3 4 2 0 4z" fill="none" stroke-width="1.8"/>'),
  'ki:sentences':enamel('<path d="M13 14h12q4 0 4 4v6l-4-2H13q-3 0-3-3v-2q0-3 3-3z" fill="#f2ad81"/><path d="M6 5h15q4 0 4 4v4q0 4-4 4H11l-7 5v-5q-2-1-2-4V9q0-4 4-4z" fill="#93d4e3"/><path d="M8 11h1m4 0h1m4 0h1" fill="none" stroke-width="2.3"/>'),
  'ki:picture-hunt':enamel('<rect x="3" y="5" width="26" height="22" rx="2.5" fill="#f2bd69"/><rect x="6" y="8" width="20" height="16" rx="1" fill="#9ad5ea"/><circle cx="20" cy="12" r="2" fill="#ffdd87"/><path d="m6 23 7-10 5 6 3-3 5 7z" fill="#79ae7a"/>'),
  'ki:word-hunt':enamel('<rect x="5" y="5" width="22" height="22" rx="4" fill="#ffcc83"/><path d="M12 7v18m8-18v18M7 12h18M7 20h18" fill="none"/><path d="m8 23 15-15" stroke="#bb4d38" stroke-width="2.3"/>'+twinkle),
  'ki:word-games':enamel('<rect x="5" y="5" width="22" height="22" rx="4" fill="#ffcc83"/><path d="M12 7v18m8-18v18M7 12h18M7 20h18" fill="none"/><circle cx="16" cy="16" r="3.3" fill="#f492a1"/>'+twinkle),
  'ki:reading':enamel(book('#8fd4ce')+twinkle),
  'gv:journey':enamel('<path d="M3 26 16 8l13 18z" fill="#f1ad72"/><path d="m13 26 4-10 4 10" fill="#724110"/>'+twinkle),
  'gv:globe':enamel('<circle cx="16" cy="16" r="12.5" fill="#82cee6"/><path d="m6 10 7-4 5 3-3 3 3 4-4 3-2 5-4-4v-5zm17 5 4 1-2 6-4-1z" fill="#9cd88c"/>'+twinkle),
  'gv:flag-hunt':enamel('<path d="M8 29V5m.5 1q6-3 11 .5t10-.5l-5 6.5 4 5q-4 2-11-.5t-9 1z" fill="#f38279"/><path d="M11 11q4-1 8 1t7-.3" fill="none" stroke="#ffdd99" stroke-width="2"/>'+twinkle),
  'gv:capital-hunt':enamel('<path d="m16 4 12 7H4z" fill="#fac573"/><rect x="4" y="24" width="24" height="4" rx="1" fill="#e99d73"/><path d="M8 13h4v10H8zm6 0h4v10h-4zm6 0h4v10h-4z" fill="#9ddbd6"/>'+twinkle)
 };
 const labels={
  eg:{words:'Ordjakt',find:'Finn ordene',reading:'Lesekroken'},
  tv:{multiply:'Gangemagi',fraction:'Brøklab',table:'Gangetabellen',shop:'Trollbutikken',clock:'Trollklokka'},
  ki:{words:'Ord',sentences:'Setninger',reading:'Lesing','word-games':'Ordlek','picture-hunt':'Find the Words','word-hunt':'Word Hunt'},
  gv:{globe:'Kloden','flag-hunt':'Flaggjakten','capital-hunt':'Hovedstadsjakten'}
 };
 const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
 const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
 function canvas(w,h){
  const node=document.createElement('canvas');node.width=w;node.height=h;return node;
 }
 function clip(ctx,points){
  ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
  ctx.closePath();ctx.clip();
 }
 function plank(im){
  const {x:ox,y:oy,w,h}=CROP;
  const raw=canvas(w,h),ctx=raw.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(im,ox,oy,w,h,0,0,w,h);
  const pixels=ctx.getImageData(0,0,w,h),original=new Uint8ClampedArray(pixels.data);
  const index=(x,y)=>((y-oy)*w+x-ox)*4;
  // Blend intact grain above and below the original English lettering. The
  // transform touches only this derived plank, not the scene or the wood edge.
  for(let y=552;y<=599;y++)for(let x=183;x<=319;x++){
   const a=clamp(Math.min((x-183)/5,(319-x)/5,(y-552)/4,(599-y)/4));
   const t=clamp((y-550)/51), i=index(x,y);
   const top=index(x,545+((y-552)%6)),base=index(x,600+((y-552)%5));
   for(let k=0;k<3;k++){
    const wood=original[top+k]*(1-t)+original[base+k]*t;
    pixels.data[i+k]=Math.round(original[i+k]*(1-a)+wood*a);
   }
  }
  // Retain the rendered rim and darken the former flag face under a live icon.
  for(let y=549;y<=609;y++)for(let x=100;x<=161;x++){
   const dx=(x-131)/29,dy=(y-578)/28,d=Math.hypot(dx,dy);
   const a=clamp((1.08-d)/.06);if(!a)continue;
   const i=index(x,y),glow=(1-clamp(d)) * 10 - dy*3;
   for(const [k,base] of [48,26,16].entries())
    pixels.data[i+k]=Math.round(original[i+k]*(1-a)+(base+glow)*a);
  }
  ctx.putImageData(pixels,0,0);
  const out=canvas(w,h),art=out.getContext('2d');
  clip(art,OUTLINE.map(([x,y])=>[x-ox,y-oy]));
  art.drawImage(raw,0,0);
  return out.toDataURL('image/png');
 }
 function posts(im){
  const out=canvas(315,290),ctx=out.getContext('2d');
  // Grain is sampled from within the two locked posts, not their surroundings.
  // Separate cap and shaft keeps the tops from stretching with the button stack.
  const pieces=[
   {target:61,width:47,sx:95,sy:721,cap:[100,307,57,43],shape:[[0,17],[7,9],[19,3],[31,0],[43,5],[53,15],[52,36],[50,42],[2,42]]},
   {target:215,width:42,sx:257,sy:709,cap:[257,335,57,49],shape:[[0,18],[9,10],[23,2],[31,1],[43,5],[53,13],[55,23],[53,39],[5,39]]}
  ];
  for(const {target,width,sx,sy,cap,shape} of pieces){
   ctx.save();
   clip(ctx,[[target+3,27],[target+width-3,27],[target+width-1,286],[target+width-5,290],[target+1,290]]);
   for(let y=27;y<290;y+=87)ctx.drawImage(im,sx,sy,27,30,target,y,width,88);
   ctx.restore();
   ctx.save();clip(ctx,shape.map(([x,y])=>[target+x*width/57,y*.85]));
   ctx.drawImage(im,...cap,target,0,width,cap[3]*.85);ctx.restore();
  }
  return out.toDataURL('image/png');
 }
 async function source(){
  if(cached)return cached;
  cached=(async()=>{
   const response=await fetch(SOURCE,{cache:'force-cache'});
   if(!response.ok)throw Error('Locked Grovanova source unavailable');
   const bytes=await response.arrayBuffer();
   if(!crypto.subtle||hex(await crypto.subtle.digest('SHA-256',bytes))!==SHA)
    throw Error('Locked Grovanova checksum mismatch');
   const url=URL.createObjectURL(new Blob([bytes],{type:'image/png'}));
   try{
    const image=new Image();image.src=url;await image.decode();
    return {board:plank(image),posts:posts(image)};
   }finally{URL.revokeObjectURL(url)}
  })().catch(error=>{cached=null;throw error});
  return cached;
 }
 function descriptor(button){
  for(const [world,names] of Object.entries(labels)){
   const id=button.dataset[world];if(!names[id])continue;
   const legacy=world==='eg'?button.querySelector(':scope > span:not(.laria-reference-activity-icon)'):
    world==='tv'?button.querySelector('.tv-sign-label'):
    world==='ki'?button.querySelector('.ki-plank-name'):null;
   const direct=[...button.childNodes].filter(n=>n.nodeType===Node.TEXT_NODE).map(n=>n.textContent).join('').trim();
   return {world,id,label:legacy?.textContent.trim()||direct||names[id]};
  }
 }
 function enabled(nav){
  const params=new URLSearchParams(location.search);
  const mode=params.get('lariaPremiumSignArt');
  if(mode==='0'||params.get('lariaReferenceLayout')==='0')return false;
  if(mode==='1')return true;
  // The clean Nordlysleiren scene supports the same checked, native wood
  // boards on the small phones that use its compact, subject-only rail.
  if(nav.closest('#laria-geography-world'))return true;
  if(!nav.parentElement?.classList.contains('laria-reference-layout-v1'))return false;
  const tablet=matchMedia('(min-width:768px) and (max-width:1366px) and (min-height:650px)').matches &&
    (navigator.maxTouchPoints>0||matchMedia('(any-pointer:coarse)').matches);
  const desktop=matchMedia('(min-width:768px) and (min-height:650px) and (hover:hover) and (pointer:fine)').matches;
  // The in-app iPhone browser may have a shorter usable viewport.
  const phone=matchMedia('(min-width:320px) and (max-width:767px) and (orientation:portrait), (min-width:570px) and (max-height:530px) and (orientation:landscape)').matches;
  return tablet||desktop||phone;
 }
 async function mount(nav){
  if(!nav||nav.dataset.lariaPremiumSignArt||!enabled(nav))return false;
  const buttons=[...nav.querySelectorAll('button.laria-wayfinder')];
  const items=buttons.map(descriptor);
  if(items.some(item=>!item))return false;
  const geography=!!nav.closest('#laria-geography-world');
  const tallvika=nav.closest('#tallvika-world')&&nav.closest('.tv-scene');
  const kinnaklova=nav.closest('#kinnaklova-world')&&nav.closest('.ki-stage');
  if(geography ? !window.LARIA_SCENE_UI?.validGeographyRail?.(buttons)
    : tallvika?!window.LARIA_SCENE_UI?.validTallvikaRail?.(tallvika,buttons)
    : kinnaklova?!window.LARIA_SCENE_UI?.validKinnaklovaRail?.(kinnaklova,buttons):items.length!==3)return false;
  const token=Symbol();
  pending.set(nav,token);
  // Lock navigation at its final position before the bitmap is fetched.
  // Loading or integrity failure repaints the existing SVG buttons in
  // place instead of moving the controls away from an intended tap.
  nav.classList.add('laria-premium-sign-rail');
  nav.dataset.lariaPremiumSignArt='loading';
  try{
   const art=await source();
   if(!nav.isConnected||pending.get(nav)!==token)return false;
   nav.style.setProperty('--laria-premium-plank','url("'+art.board+'")');
   nav.style.setProperty('--laria-premium-posts','url("'+art.posts+'")');
   buttons.forEach((button,index)=>{
    const {world,id,label}=items[index];
    if(!button.hasAttribute('aria-label'))button.setAttribute('aria-label',label);
    // Keep the actual button and every legacy child intact. The review-only
    // visual face is pointer-transparent and does not duplicate spoken labels.
    for(const child of button.children)child.classList.add('laria-premium-sign-legacy');
    const face=document.createElement('i');
    face.className='laria-premium-sign-face';face.setAttribute('aria-hidden','true');
    const badge=document.createElement('i');
    badge.className='laria-premium-sign-medallion';badge.innerHTML=icons[world+':'+id];
    const text=document.createElement('b');
    text.className='laria-premium-sign-label';text.textContent=label;
    face.append(badge,text);button.append(face);button.classList.add('laria-premium-sign');
   });
   nav.dataset.lariaPremiumSignArt='ready';return true;
  }catch(error){
   if(pending.get(nav)!==token)return false;
   nav.dataset.lariaPremiumSignArt='blocked';nav.dataset.lariaPremiumSignError=String(error.message||error);
   console.error('[Læria] premium sign art blocked',error);return false;
  }
 }
 const pending=new WeakMap();
 function unmount(nav){
  pending.delete(nav);
  delete nav.dataset.lariaPremiumSignArt;
  delete nav.dataset.lariaPremiumSignError;
  nav.classList.remove('laria-premium-sign-rail');
  nav.style.removeProperty('--laria-premium-plank');
  nav.style.removeProperty('--laria-premium-posts');
  nav.querySelectorAll('.laria-premium-sign-face').forEach(face=>face.remove());
  nav.querySelectorAll('.laria-premium-sign-legacy').forEach(child=>child.classList.remove('laria-premium-sign-legacy'));
  nav.querySelectorAll('.laria-premium-sign').forEach(button=>button.classList.remove('laria-premium-sign'));
 }
 window.LariaPremiumSignArt=Object.freeze({unmount,version:'v4',mount});
})();
