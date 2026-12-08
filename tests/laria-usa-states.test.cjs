'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const bounds=require('../laer-litt-mer/assets/geography/usa-state-boundaries-2025.json');
const usa=require('../laer-litt-mer/laria-usa-states.js');

test('USA state atlas includes all 50 states and distinguishes the federal district',()=>{
 const states=usa.validate(bounds);
 const expected='AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' ');
 assert.deepEqual(states.filter(s=>s.id!=='DC').map(s=>s.id).sort(),expected.sort());
 const find=q=>states.filter(s=>usa.matches(s,q)).map(s=>s.id);
 assert.deepEqual(find('Sør Dakota'),['SD']);
 assert.deepEqual(find('Washington D.C.'),['DC']);
 assert.deepEqual(find('Washington'),['WA','DC']);
 assert.deepEqual(find('WA'),['WA']);
 assert.deepEqual(find('DC'),['DC']);
 assert.deepEqual(find('Washington DC'),['DC']);
 assert.throws(()=>usa.validate({states:states.map((x,i)=>i?x:{...x,id:'PR'})}));
});

test('USA state bounds project to finite paths in the four dedicated views',()=>{
 const states=usa.validate(bounds);
 for(const [region,count] of [['main',49],['northeast',49],['alaska',1],['hawaii',1]]){
  const view=usa.computeMap(states,region);
  assert.equal(view.shapes.length,count,region);
  for(const shape of view.shapes){
   assert.match(shape.path,/^M/);
   assert.doesNotMatch(shape.path,/NaN|Infinity/);
  }
 }
 assert.deepEqual(usa.computeMap(states,'alaska').shapes.map(s=>s.id),['AK']);
 assert.deepEqual(usa.computeMap(states,'hawaii').shapes.map(s=>s.id),['HI']);
});

test('Vintage 2025 resident estimates cover all USA subdivisions, including the federal district',()=>{
 const meta=bounds.populationEstimate;
 assert.equal(meta.asOf,'2025-07-01');
 assert.equal(meta.table,'NST-EST2025-ALLDATA');
 assert.equal(meta.field,'POPESTIMATE2025');
 assert.equal(meta.csvSha256,'92188e29cb0a67dcf95afa7d6c47359409782f086478b70ea4128eb70e223ca9');
 assert.equal(new Set(bounds.states.map(state=>state.fips)).size,51);
 assert.equal(bounds.states.reduce((total,state)=>total+state.population,0),341784857);
 const counts=Object.fromEntries(bounds.states.map(state=>[state.id,state.population]));
 for(const [code,expected] of Object.entries({AK:737270,CA:39355309,DC:693645,HI:1432820,NY:20002427,TX:31709821,WY:588753}))
  assert.equal(counts[code],expected);
 assert.throws(()=>usa.validate({...bounds,states:bounds.states.map((state,i)=>i?state:{...state,population:0})}));
});
