'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const test=require('node:test');
const vm=require('node:vm');
const api=require('../laer-litt-mer/laria-geo-hunt-data.js');
const root=path.join(__dirname,'..','laer-litt-mer');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const start=html.indexOf('const WORLD_COUNTRIES =');
const end=html.indexOf('function hasQuizCapital(',start);
assert.ok(start>=0&&end>start,'extract the live shared database and its editorial overrides');
const ctx={};
vm.runInNewContext(html.slice(start,end)+';this.shared=WORLD_COUNTRIES;',ctx);
const shared=ctx.shared;
const list=api.from(shared);
const byId=Object.fromEntries(list.map(c=>[c.id,c]));
const key=s=>s.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9øæ]+/g,'');
test('Geography hunts share stable country IDs without replacing or mutating atlas data',()=>{
 const snapshot=JSON.stringify(shared);
 const match=api.from(Object.fromEntries(shared.map(c=>[c.id,c])));
 assert.deepEqual(list,match);
 assert.equal(JSON.stringify(shared),snapshot);
 assert.equal(list.length,166);
 assert.equal(new Set(list.map(c=>c.id)).size,list.length);
 assert.equal(new Set(list.map(c=>key(c.name))).size,list.length);
 assert.equal(new Set(list.map(c=>key(c.capital))).size,list.length);
 for(const c of list){
  const original=shared.find(s=>s.id===c.id);
  assert.ok(original);
  assert.equal(c.geometry,original.geometry);
  assert.equal(c.continent,original.continent);
  assert.match(c.flagSrc,/^\.\/assets\/geo-hunt-flags\/[a-z]{2}\.svg$/);
 }
 const locked=JSON.parse(snapshot);
 locked.find(c=>c.id==='no').capitalQuiz=false;
 assert.ok(!api.from(locked).some(c=>c.id==='no'));
});
test('Norden and Europe have country clues; ambiguous cases never score',()=>{
 assert.deepEqual(list.filter(c=>c.region==='norden').map(c=>c.id),['no','se','dk','fi','is']);
 assert.equal(list.filter(c=>c.region==='europa').length,33);
 assert.ok(list.filter(c=>c.region==='verden').length>=100);
 for(const c of list.filter(c=>c.region!=='verden')){
  assert.ok(c.hint.length>20&&c.hint.length<150,c.id+' needs a specific geographic clue');
  assert.ok(!/fargen|mønsteret|flagg/i.test(c.hint),c.id+' clue must be about the land');
 }
 for(const id of ['af','bo','ch','ci','cy','gq','id','il','lk','me','nl','nr','ps','pw','ru','sy','sz','td','ye','za']){
  assert.equal(byId[id],undefined,id+' requires neutral exclusion from the scored catalogue');
 }
 assert.equal(byId.dk.capital,'København');
 assert.equal(byId.ua.capital,'Kyiv');
 assert.equal(byId.is.capital,'Reykjavík');
 assert.equal(byId.bt.capital,'Thimphu');
 assert.equal(byId.tz.capital,'Dodoma');
});
test('Every scored flag is a self-contained SVG, including Nordic official proportions',()=>{
 const ratios={no:'22 16',se:'16 10',dk:'37 28',fi:'18 11',is:'25 18'};
 for(const c of list){
  const svg=fs.readFileSync(path.join(root,c.flagSrc),'utf8');
  assert.match(svg,/^<svg\b[^>]+viewBox="0 0 \d+ \d+"/);
  assert.doesNotMatch(svg,/<(?:script|foreignObject|image)\b|\bonload\s*=|(?:xlink:)?href=['"](?!#)|url\(\s*['"]?https?:/i);
  if(ratios[c.id])assert.ok(svg.includes('viewBox="0 0 '+ratios[c.id]+'"'),c.id+' proportion drift');
 }
 const license=fs.readFileSync(path.join(root,'assets','geo-hunt-flags','LICENSE.flag-icons.txt'),'utf8');
 assert.match(license,/MIT License/);
 assert.match(license,/Panayiotis Lipiridis/);
});
function contains([x,y],ring){
 return ring.reduce((hit,a,i)=>{
  const b=ring[(i||ring.length)-1];
  return hit!==((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]);
 },false);
}
test('Opt-in capital markers use verified city coordinates, not approximate country centers',()=>{
 const marked=list.filter(c=>c.capitalPoint);
 assert.equal(marked.length,56);
 assert.equal(marked.filter(c=>c.region==='norden').length,5);
 for(const c of marked){
  assert.ok(c.geometry,c.id+' marker requires a drawable shape');
  const {lon,lat}=c.capitalPoint;
  assert.ok(Number.isFinite(lon)&&Math.abs(lon)<=180&&Number.isFinite(lat)&&Math.abs(lat)<=90);
  const original=shared.find(s=>s.id===c.id);
  assert.ok(lon!==original.lon||lat!==original.lat,c.id+' reuses the country center');
  const polygons=c.geometry.type==='Polygon'?[c.geometry.coordinates]:c.geometry.coordinates;
  assert.ok(polygons.some(([outer,...holes])=>contains([lon,lat],outer)&&!holes.some(h=>contains([lon,lat],h))),
   c.id+' capital marker is outside its simplified displayed shape');
 }
 assert.equal(byId.tz.capitalPoint,undefined,'do not mark Dar es Salaam as the capital');
 const changed=JSON.parse(JSON.stringify(shared));
 const norway=changed.find(c=>c.id==='no');
 norway.capital='Bergen';
 assert.equal(api.from(changed).find(c=>c.id==='no').capitalPoint,undefined,'a renamed capital must not inherit stale coordinates');
 norway.capital='Oslo';
 norway.geometry={type:'Polygon',coordinates:[]};
 assert.equal(api.from(changed).find(c=>c.id==='no').capitalPoint,undefined,'a missing outline disables the map question');
});
