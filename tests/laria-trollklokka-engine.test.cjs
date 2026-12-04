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
test('fifteen distinct missions start with an incorrect time and support a reachable goal',()=>{
 assert.equal(clock.lesson.length,15);
 assert.equal(new Set(clock.lesson.map(x=>x.id)).size,15);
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
test('linked practice follows either control; isolated practice only changes the answer',()=>{
 for(const m of clock.lesson){
  const a=clock.panel(m,m.start,'linked'),b=clock.panel(m,m.goal,'linked');
  assert.deepEqual(a,{analog:m.start,digital:m.start,analogEditable:true,digitalEditable:true});
  assert.equal(b.analog,b.digital);
  const question=clock.panel(m,m.start,'single'),edited=clock.panel(m,m.goal,'single');
  assert.notEqual(question.analogEditable,question.digitalEditable);
  if(!question.analogEditable) assert.equal(question.analog,edited.analog,m.id);
  if(!question.digitalEditable) assert.equal(question.digital,edited.digital,m.id);
 }
 assert.equal(clock.panel(clock.lesson[0],480,'single').digital,null);
 assert.equal(clock.analogTime(clock.lesson[4],120,'single'),840);
 assert.equal(clock.analogTime(clock.lesson[4],120,'linked'),120);
});

test('advanced boats practice quarter hours and five-minute stops in both directions',()=>{
 assert.equal(clock.words(975),'kvart over fire');
 assert.equal(clock.words(645),'kvart på elleve');
 assert.equal(clock.words(545),'klokka 09:05');
 assert.deepEqual(clock.angles(1130),{hour:205,minute:300});
 const extra=clock.lesson.slice(9);
 assert.ok(extra.some(x=>x.mode==='toAnalog'&&x.goal%60===20));
 assert.ok(extra.some(x=>x.mode==='toDigital'&&x.goal%60===50));
 assert.match(clock.hint(extra[1],extra[1].start,true),/45 minutter/);
 assert.match(clock.hint(extra[4],extra[4].start,true),/fem minutter/);
 assert.match(clock.hint(extra[1],extra[1].goal+720,true),/morgen/);
});

test('relative analog and digital controls agree at noon and midnight; fixed prompts retain their half-day',()=>{
 const pm=clock.lesson[4];
 for(const [start,delta,end] of [[715,1,720],[720,-1,715],[1435,1,0],[0,-1,1435]]){
  const reel=clock.step(start,'minute',delta);
  assert.equal(reel,end);
  assert.equal(clock.analogTime(pm,reel,'linked'),reel);
  const drag=clock.setHand(start,'minute',clock.angles(end).minute,true);
  assert.equal(clock.analogTime(pm,drag,'linked'),reel);
  assert.equal(clock.analogTime(pm,drag,'single'),720+end%720);
 }
 for(const [start,delta,end] of [[660,1,720],[720,-1,660],[1380,1,0],[0,-1,1380]]){
  assert.equal(clock.step(start,'hour',delta),end);
  assert.equal(clock.setHand(start,'hour',clock.angles(end).hour,true),end);
 }
});
