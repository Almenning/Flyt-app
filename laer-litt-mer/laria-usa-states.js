/* Local educational state map. Country selection and progress stay with Kloden. */
(function(root){
'use strict';
const DATA='./assets/geography/usa-state-boundaries-2025.json?v=pop2025';
const POP_DATE='2025-07-01';
const POP_LABEL='1. juli 2025';
const POP_SOURCE='U.S. Census Bureau';
const POP_NUMBER=new Intl.NumberFormat('nb-NO');
const SVG='http://www.w3.org/2000/svg';
const NORWEGIAN={NC:'Nord-Carolina',SC:'Sør-Carolina',ND:'Nord-Dakota',SD:'Sør-Dakota',DC:'Washington, D.C.'};
const NORTHEAST=new Set('ME NH VT MA RI CT NY NJ PA MD DE DC'.split(' '));
const CODES=new Set('AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC'.split(' '));
const REGIONS=[
 ['main','48 delstater',[-96,38,29.5,45.5]],
 ['northeast','Nordøst',[-96,38,29.5,45.5]],
 ['alaska','Alaska',[-154,60,55,65]],
 ['hawaii','Hawaii',[-157,21,8,18]]
];
const PALETTE=['#efd18a','#dfb081','#a6c78d','#f4aa8c','#cfca91','#a1c8b3'];
let source,dialog,entry,ui,model,loadGeneration=0;
const displayName=record=>NORWEGIAN[record.id]||record.name;
const standardize=str=>str.toLocaleLowerCase('nb').normalize('NFD').replace(/\p{Diacritic}/gu,'').replace(/[.,-]/g,' ').replaceAll('ø','o').replace(/\s+/g,' ').trim();
function matches(record,term){
 const query=standardize(term);
 if(CODES.has(query.toUpperCase()))return query.toUpperCase()===record.id;
 if(/^washington (?:dc|d c)$/.test(query))return record.id==='DC';
 return !query||[displayName(record),record.name].some(name=>standardize(name).includes(query));
}
function validate(data){
 if(!data||data.populationEstimate?.asOf!==POP_DATE||data.populationEstimate?.source!==POP_SOURCE||
    !Array.isArray(data.states)||data.states.length!==CODES.size)throw Error('Ugyldig delstatskart');
 const seen=new Set();
 for(const state of data.states){
  if(!CODES.has(state.id)||seen.has(state.id)||typeof state.name!=='string'||!state.name||
      !Number.isSafeInteger(state.population)||state.population<=0||
      !Array.isArray(state.rings)||!state.rings.length||!state.rings.every(ring=>Array.isArray(ring)&&ring.length>=4&&
       ring.every(p=>Array.isArray(p)&&p.length===2&&Number.isFinite(p[0])&&Math.abs(p[0])<=180&&Number.isFinite(p[1])&&Math.abs(p[1])<=90)))
    throw Error('Ugyldig delstatsgrense');
  seen.add(state.id);
 }
 return data.states.slice().sort((a,b)=>displayName(a).localeCompare(displayName(b),'nb'));
}
function available(record,region){
 if(region==='alaska')return record.id==='AK';
 if(region==='hawaii')return record.id==='HI';
 if(region==='northeast')return NORTHEAST.has(record.id);
 return record.id!=='AK'&&record.id!=='HI';
}
/* Equal-area Albers conic. Wrap longitude around each inset’s centre, so
   Alaska's Aleutian islands keep their positions across the antimeridian. */
function projector([longitude,latitude,parallel1,parallel2]){
 const rad=Math.PI/180,s1=Math.sin(parallel1*rad),s2=Math.sin(parallel2*rad);
 const n=(s1+s2)/2,c=1+s1*s2;
 const radius=lat=>Math.sqrt(c-2*n*Math.sin(lat*rad))/n;
 const origin=radius(latitude);
 return ([lon,lat])=>{
  const theta=(((lon-longitude+540)%360)-180)*rad*n,r=radius(lat);
  return [r*Math.sin(theta),r*Math.cos(theta)-origin];
 };
}
function centroid(ring){
 let area=0,x=0,y=0;
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const [a,b]=ring[j],[c,d]=ring[i],cross=a*d-c*b;
  area+=cross;x+=(a+c)*cross;y+=(b+d)*cross;
 }
 return area?[Math.abs(area),x/(3*area),y/(3*area)]:[0,...ring[0]];
}
function computeMap(records,region){
 const definition=REGIONS.find(r=>r[0]===region);
 if(!definition)throw Error('Ukjent utsnitt');
 const project=projector(definition[2]),width=760,height=475,pad=24;
 const wanted=records.filter(record=>available(record,region));
 let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
 for(const state of wanted)for(const ring of state.rings)for(const point of ring){
  const [x,y]=project(point);left=Math.min(x,left);right=Math.max(x,right);top=Math.min(y,top);bottom=Math.max(y,bottom);
 }
 const zoom=Math.min((width-pad*2)/(right-left),(height-pad*2)/(bottom-top));
 const fit=point=>{
  const [x,y]=project(point);
  return [width/2+(x-(left+right)/2)*zoom,height/2+(y-(top+bottom)/2)*zoom];
 };
 const drawn=region==='northeast'?records.filter(record=>available(record,'main')):wanted;
 let dc=null;
 const shapes=drawn.map((state,index)=>{
  const rings=state.rings.map(ring=>ring.map(fit));
  const [area,x,y]=rings.map(centroid).sort((a,b)=>b[0]-a[0])[0];
  const path=rings.map(ring=>ring.map(([a,b],i)=>(i?'L':'M')+a.toFixed(2)+' '+b.toFixed(2)).join('')+'Z').join('');
  if(state.id==='DC')dc=[x,y];
  return {id:state.id,path,fill:PALETTE[index%PALETTE.length],
   label:state.id!=='DC'&&area>1150&&x>15&&x<745&&y>12&&y<463?[x,y]:null};
 });
 return {width,height,shapes,dc};
}
if(typeof module==='object'&&module.exports){module.exports={available,computeMap,matches,displayName,validate};return;}
const make=(tag,cls,value)=>{
 const el=document.createElement(tag);
 if(cls)el.className=cls;
 if(value)el.textContent=value;
 return el;
};
const svg=(tag,attrs)=>{
 const el=document.createElementNS(SVG,tag);
 for(const [name,value] of Object.entries(attrs))el.setAttribute(name,value);
 return el;
};
function populationDetails(record){
 const note=make('span','usa-state-population');
 note.append(make('span','usa-state-population-value',POP_NUMBER.format(record.population)+' innbyggere'),
   make('small','usa-state-population-source','Anslag '+POP_LABEL+' · '+POP_SOURCE));
 return note;
}
function createStateDetails(record){
 const details=make('section','usa-state-facts');
 details.dataset.usaStateDetail=record.id;
 details.append(make('p','usa-state-country',record.id==='DC'?'Føderalt distrikt i USA':'Delstat i USA'),
   make('h2','usa-state-name',displayName(record)),populationDetails(record));
 return details;
}
function button(cls,value,action){
 const el=make('button',cls,value);
 el.type='button';
 if(action)el.addEventListener('click',action);
 return el;
}
function ensureDialog(){
 if(dialog)return;
 dialog=make('dialog','usa-states');
 dialog.id='usa-states-dialog';
 dialog.setAttribute('aria-labelledby','usa-states-title');
 const header=make('header','usa-states-head');
 const titles=make('div');
 titles.append(make('p','usa-states-kicker','KLODEN · NORD-AMERIKA'));
 const title=make('h1','', 'Delstater i USA');title.id='usa-states-title';titles.append(title);
 const close=button('usa-states-close','← Tilbake',()=>dialog.close());
 close.setAttribute('aria-label','Lukk delstatskartet');close.setAttribute('autofocus','');
 header.append(titles,close);
 const panel=make('div','usa-states-panel');
 const maps=make('section','usa-states-maps');
 maps.setAttribute('aria-label','Kart over USA');
 const picker=make('div','usa-states-regions');picker.setAttribute('role','group');picker.setAttribute('aria-label','Velg utsnitt');
 for(const [id,label] of REGIONS){
  const choice=button('usa-states-region',label,()=>changeRegion(id));choice.dataset.usaRegion=id;picker.append(choice);
 }
 const frame=make('div','usa-states-frame');
 const map=svg('svg',{'aria-hidden':'true','focusable':'false',class:'usa-states-map'});
 const mapHint=make('p','usa-states-map-hint');
 frame.append(map);
 const selection=make('div','usa-states-selection');
 selection.setAttribute('role','status');selection.setAttribute('aria-live','polite');
 maps.append(picker,frame,selection,mapHint);
 const side=make('section','usa-states-side');
 const label=make('label','', 'Finn en delstat');label.htmlFor='usa-states-search';
 const search=make('input','usa-states-search');search.type='search';search.id='usa-states-search';search.placeholder='Søk, for eksempel Texas';search.autocomplete='off';
 const count=make('p','usa-states-count');
 const states=make('ul','usa-states-list');states.setAttribute('aria-label','Alle delstater og Washington, D.C.');
 const note=make('p','usa-states-note','Grensene er forenklet for kartvisning. Kilde: U.S. Census Bureau (2025).');
 side.append(label,search,count,states,note);
 panel.append(maps,side);
 const loading=make('p','usa-states-load');loading.setAttribute('role','status');
 dialog.append(header,loading,panel);
 dialog.addEventListener('close',()=>{loadGeneration++;const focus=entry;entry=null;if(focus?.isConnected)focus.focus({preventScroll:true});});
 search.addEventListener('input',renderList);
 document.body.append(dialog);
 ui={close,panel,picker,map,mapHint,selection,search,count,states,loading};
}
function syncSelection(){
 const record=model.records.find(row=>row.id===model.selected);
 const title=make('strong','',record?displayName(record):'Velg et sted på kartet');
 const text=record?.id==='DC'
  ?'USAs hovedstad ligger i et føderalt distrikt, ikke i en delstat.'
  :record?.id==='WA'?'En delstat ved Stillehavet. Ikke det samme som hovedstaden Washington, D.C.'
  :record?'Delstat i USA · '+record.id:'Trykk på en delstat, eller finn den i listen.';
 ui.selection.replaceChildren(title,make('span','',text));
 if(record)ui.selection.append(populationDetails(record));
 for(const item of ui.states.querySelectorAll('button[data-usa-state]')){
  item.setAttribute('aria-pressed',String(item.dataset.usaState===model.selected));
 }
 for(const node of ui.map.querySelectorAll('[data-map-state]')){
  node.classList.toggle('is-selected',node.dataset.mapState===model.selected);
 }
}
function select(id){
 if(!model.records.some(state=>state.id===id))return;
 model.selected=id;
 if(id==='AK'&&model.region!=='alaska')changeRegion('alaska');
 else if(id==='HI'&&model.region!=='hawaii')changeRegion('hawaii');
 else if(id!=='AK'&&id!=='HI'&&(!['main','northeast'].includes(model.region)||
         (model.region==='northeast'&&!NORTHEAST.has(id))))changeRegion('main');
 else syncSelection();
}
function renderMap(){
 const {width,height,dc,shapes}=computeMap(model.records,model.region);
 ui.map.setAttribute('viewBox',`0 0 ${width} ${height}`);
 const group=svg('g',{class:'usa-states-shapes'});
 for(const shape of shapes){
  const path=svg('path',{d:shape.path,fill:shape.fill,'fill-rule':'evenodd','data-map-state':shape.id});
  path.addEventListener('click',()=>select(shape.id));
  group.append(path);
 }
 const labels=svg('g',{class:'usa-states-labels'});
 for(const shape of shapes)if(shape.label&&(!dc||Math.hypot(shape.label[0]-dc[0],shape.label[1]-dc[1])>20)){
  const label=svg('text',{x:shape.label[0],y:shape.label[1]});label.textContent=shape.id;labels.append(label);
 }
 group.append(labels);
 // Only the painted dot selects D.C. An invisible halo overlaps neighboring
 // states. The full-size search and list controls offer an alternative.
 if(dc){
  const marker=svg('g',{'data-map-state':'DC',class:'usa-states-dc'});
  marker.append(svg('circle',{cx:dc[0],cy:dc[1],r:4.2,'pointer-events':'fill',class:'usa-states-dc-dot'}));
  marker.addEventListener('click',()=>select('DC'));group.append(marker);
 }
 ui.map.replaceChildren(group);
 const descriptions={main:'Kartet viser de 48 sammenhengende delstatene. Prikken viser Washington, D.C.',
  northeast:'Forstørret utsnitt: nordøstlige USA og Washington, D.C.',
  alaska:'Alaska vises i eget utsnitt, i sin geografiske form.',
  hawaii:'Hawaii vises i eget utsnitt. Øyene ligger i Stillehavet.'};
 ui.mapHint.textContent=descriptions[model.region];
}
function changeRegion(id){
 if(!model)return;
 model.region=id;
 const chosen=model.records.find(record=>record.id===model.selected);
 if(id==='alaska')model.selected='AK';
 else if(id==='hawaii')model.selected='HI';
 else if(chosen&&!available(chosen,id))model.selected=null;
 for(const b of ui.picker.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.usaRegion===id));
 renderMap();syncSelection();
}
function renderList(){
 if(!model)return;
 const term=ui.search.value;
 const found=model.records.filter(record=>matches(record,term));
 ui.count.textContent=term.trim()?found.length+' treff':'50 delstater + Washington, D.C.';
 ui.states.replaceChildren();
 for(const record of found){
  const item=make('li');
  const choice=button('usa-states-choice','',()=>select(record.id));
  choice.dataset.usaState=record.id;
  choice.append(make('span','',displayName(record)),make('small','',record.id==='DC'?'Føderalt distrikt':record.id));
  item.append(choice);ui.states.append(item);
 }
 syncSelection();
}
function getSource(){
 if(!source)source=fetch(DATA).then(response=>{
  if(!response.ok)throw Error('Delstatskartet kunne ikke lastes');
  return response.json();
 }).then(validate).catch(error=>{source=null;throw error;});
 return source;
}
async function open(from){
 ensureDialog();
 if(dialog.open)return;
 const generation=++loadGeneration;
 entry=from;model=null;
 ui.panel.hidden=true;ui.loading.hidden=false;ui.loading.textContent='Laster delstatskartet …';
 ui.search.value='';
 dialog.showModal();ui.close.focus({preventScroll:true});
 try{
  const records=await getSource();
  if(!dialog.open||generation!==loadGeneration)return;
  model={records,region:'main',selected:null};
  ui.panel.hidden=false;ui.loading.hidden=true;
  renderList();changeRegion('main');
 }catch(_){
  if(!dialog.open||generation!==loadGeneration)return;
  ui.loading.textContent='Delstatskartet kunne ikke åpnes. Lukk kartet og prøv igjen.';
 }
}
function mountButton(box,country){
 if(country!=='us'||!box||box.querySelector('[data-usa-states-open]'))return;
 const launch=button('usa-states-launch','Delstater i USA',event=>{
  event.stopPropagation();open(event.currentTarget);
 });
 launch.dataset.usaStatesOpen='';
 launch.setAttribute('aria-haspopup','dialog');
 box.append(launch);
 return launch;
}
root.LARIA_US_STATES=Object.freeze({mountButton,getRecords:getSource,createStateDetails});
})(typeof window==='undefined'?undefined:window);
