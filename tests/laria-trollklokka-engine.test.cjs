'use strict';
const { test }=require('node:test');
const assert=require('node:assert/strict');
const clock=require('../laer-litt-mer/trollklokka-engine-v1.js');
test('Norwegian words distinguish whole and half hours, digital keeps the time of day',()=>{
 assert.equal(clock.words(420),'klokka sju');
 assert.equal(clock.words(570),'halv ti');
 assert.equal(clock.words(930),'halv fire');
 assert.equal(clock.words(30),'halv ett');
 assert.equal(clock.format(30),'00:30');
 assert.equal(clock.format(930),'15:30');
 assert.equal(clock.format(1440),'00:00');
 assert.equal(clock.format(-5),'23:55');
});
test('analog hand round trip preserves the selected time at each five-minute stop',()=>{
 for(let t=0;t<1440;t+=5){
  const {hour,minute}=clock.angles(t);
  assert.equal(clock.setHand(t,'minute',minute),t);
  assert.equal(clock.setHand(t,'hour',hour),t);
 }
 assert.deepEqual(clock.angles(930),{hour:105,minute:180});
 assert.equal(clock.step(1435,'hour',1),55);
});
test('minute steps and continuous turns carry the hour in both directions',()=>{
 for(const [start,next] of [[475,480],[715,720],[1435,0]]){
  assert.equal(clock.step(start,'minute',1),next);
  assert.equal(clock.step(next,'minute',-1),start);
  assert.equal(clock.setHand(start,'minute',0,true),next);
  assert.equal(clock.setHand(next,'minute',330,true),start);
 }
 assert.equal(clock.setHand(475,'minute',0),420,'a direct tap places the hand without winding it');
});
test('nine distinct missions start with an incorrect time and support a reachable goal',()=>{
 assert.equal(clock.lesson.length,9);
 assert.equal(new Set(clock.lesson.map(x=>x.id)).size,9);
 assert.deepEqual([...new Set(clock.lesson.map(x=>x.mode))].sort(),['hands','toAnalog','toDigital']);
 for(const m of clock.lesson){
  assert.equal(clock.matches(m,m.start),false,m.id);
  assert.equal(clock.matches(m,m.goal),true,m.id);
  assert.equal(clock.matches(m,(m.goal+720)%1440),m.mode==='toAnalog',m.id);
 }
});
test('saved progress can reopen but cannot mark an invalid answer complete',()=>{
 for(const [index,m] of clock.lesson.entries()){
  assert.deepEqual(clock.restore({id:m.id,time:m.goal,done:true}),{index,time:m.goal,done:true});
  assert.deepEqual(clock.restore({id:m.id,time:m.start,done:true}),{index,time:m.start,done:false});
  assert.deepEqual(clock.restore({id:m.id,time:NaN,done:true}),{index,time:m.start,done:false});
 }
 assert.deepEqual(clock.restore({id:'not-a-mission',time:61}),{index:0,time:clock.lesson[0].start,done:false});
});
