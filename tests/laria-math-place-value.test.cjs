'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const load=file=>fs.readFileSync(path.join(__dirname,'../laer-litt-mer',file),'utf8');

function liveMathPool(){
  const source=load('index.html');
  const start=source.indexOf('function choiceQuestion(');
  const end=source.indexOf('function englishPool(',start);
  assert.ok(start>=0&&end>start);
  return new Function('window','CURRICULUM','shuffle',source.slice(start,end)+'\nreturn mathPool;')({addEventListener(){}},{math:'MAT01-06'},x=>x);
}
function regularPool(tens,ones){
  const math=liveMathPool();
  // Seed the first six addition/subtraction pairs, then each place value pair.
  const draws=[...Array(12).fill(.2),...Array.from({length:5},()=>[(tens-2+.5)/8,(ones+.5)/10]).flat()];
  const original=Math.random;
  try{Math.random=()=>draws.shift()??.5;return math(2,'numbers').filter(q=>q.skill==='place-value');}
  finally{Math.random=original;}
}
function journeyQuestion(tens,ones){
  const draws=[(tens-1+.5)/9,(ones+.5)/10];
  const math=Object.create(Math,{random:{value:()=>draws.shift()??.5}});
  const sandbox={module:{exports:{}},Math:math};
  vm.runInNewContext(load('journey-learning-system-v1.js'),sandbox);
  return sandbox.module.exports.generatedForSkill('place-value','math-g2-place-value',1)[0];
}

test('every digit pair has a unique mathematical reading in the live grade-2 place-value generators',()=>{
  for(let tens=1;tens<=9;tens++)for(let ones=0;ones<=9;ones++){
    const n=tens*10+ones;
    const questions=[journeyQuestion(tens,ones),...(tens>=2?regularPool(tens,ones):[])];
    for(const q of questions){
      assert.match(q.prompt,new RegExp(' '+n+'\\?$'));
      if(tens===ones)assert.match(q.prompt,/tierplassen/);
      else assert.match(q.prompt,new RegExp('verdien til '+tens+' i tallet'));
      assert.equal(q.answer,String(tens*10),q.prompt);
      assert.equal(q.options.filter(o=>o===q.answer).length,1,q.prompt);
      assert.ok(q.options.length>=3,q.prompt);
    }
  }
});

test('all six authored grade-2 place-value prompts identify an unambiguous digit',()=>{
  const page={};
  new Function('window',load('commercial-content-v18.js'))(page);
  const questions=page.LARIA_COMMERCIAL_CONTENT_V18.math(2,'numbers').filter(q=>q.skill==='place-value');
  assert.equal(questions.length,6);
  for(const q of questions){
    const [,digit,number]=q.prompt.match(/verdien til (\d+) i tallet (\d+)\?/).map(Number);
    assert.equal(Math.floor(number/10),digit);
    assert.notEqual(number%10,digit);
    assert.equal(Number(q.answer),digit*10);
  }
});

// Independent small-school answer oracle, based on what the learner actually sees.
function expected(q){
  const words=q.prompt;
  const symbolic=words.match(/^([\d\s]+) ([+×÷−]) ([\d\s]+) = \?$/u);
  if(symbolic){
    const a=Number(symbolic[1].replace(/\s/g,'')),b=Number(symbolic[3].replace(/\s/g,''));
    return String(({'+':()=>a+b,'×':()=>a*b,'÷':()=>a/b,'−':()=>a-b})[symbolic[2]]());
  }
  if(words.startsWith('Hvilket tall er størst av '))return String(Math.max(...words.match(/\d+/g).map(Number)));
  const sequence=words.match(/^Hva kommer videre\? (\d+), (\d+), (\d+),/);
  if(sequence){
    const [a,b,c]=sequence.slice(1).map(Number);
    assert.equal(b-a,c-b,words);
    return String(2*c-b);
  }
  const place=words.match(/^Hva er verdien til (\d+) i tallet (\d+)\?$/);
  if(place){
    const [,digit,whole]=place.map(Number);
    assert.equal(Math.floor(whole/10),digit,words);
    assert.notEqual(whole%10,digit,words);
    return String(digit*10);
  }
  const tens=words.match(/^Hva er verdien til sifferet på tierplassen i (\d+)\?$/);
  if(tens)return String(10*Math.floor(Number(tens[1])/10));
  const fractionOf=words.match(/^Hva er (\d+)\/(\d+) av (\d+)\?$/);
  if(fractionOf){
    const [a,b,c]=fractionOf.slice(1).map(Number);
    return String(a*c/b);
  }
  if(words==='Sett tallene fra minst til størst')return q.items.map(Number).sort((a,b)=>a-b).join('|');
  // The remaining hand-authored fractions are checked independently against all the fractions shown.
  if(words==='Hvilken brøk er størst?'||words==='Hvilken brøk er en halv?'||words==='Hvilken brøk er lik 2/4?'){
    const values=q.options.map(x=>{const [a,b]=x.split('/').map(Number);return a/b;});
    const target=words==='Hvilken brøk er størst?'?Math.max(...values):.5;
    assert.equal(values.filter(x=>x===target).length,1,words);
    return q.options[values.indexOf(target)];
  }
  const parts=words.match(/^(\d+) av (\d+) like deler er/);
  if(parts)return parts[1]+'/'+parts[2];
  const known=new Map([
    ['Mia har 3 epler og får 2 til. Hvor mange har hun?',String(3+2)],
    ['Noah har 28 klinkekuler og gir bort 6. Hvor mange har han igjen?',String(28-6)],
    ['Det er 4 poser med 6 epler i hver. Hvor mange epler er det?',String(4*6)],
    ['96 kjeks fordeles likt på 8 barn. Hvor mange får hver?',String(96/8)]
  ]);
  assert.ok(known.has(words),'New math prompt needs an independent check: '+words);
  return known.get(words);
}

test('authored 1–4 and 256 seeded samples per grade have the expected answer and unique choices',()=>{
  const page={};
  new Function('window',load('commercial-content-v18.js'))(page);
  const palette=page.LARIA_COMMERCIAL_CONTENT_V18.math;
  const generate=liveMathPool();
  const original=Math.random;
  let seed=0xf6eeaa1f;
  let checked=0;
  try{
    Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/2**32);
    for(let grade=1;grade<=4;grade++){
      const authored=palette(grade);
      assert.equal(authored.length,[12,24,18,24][grade-1]);
      for(const bank of [authored,...Array.from({length:256},()=>generate(grade))]){
        for(const q of bank){
          assert.equal(q.answer,expected(q),q.prompt);
          if(q.options){
            assert.equal(q.options.length,new Set(q.options).size,q.prompt);
            assert.ok(q.options.filter(o=>o===q.answer).length===1,q.prompt);
          }
          checked++;
        }
      }
    }
  }finally{Math.random=original;}
  assert.equal(checked,16462);
});

function resumeSavedSession(saved,answerLog=[]){
  const source=load('index.html');
  const slice=(start,end)=>source.slice(source.indexOf(start),source.indexOf(end,source.indexOf(start)));
  const state={activeSession:saved,answerLog};
  return new Function('state',`
    let sessionQuestions,qIndex,sessionCorrect,sessionStrengthened,currentAnswered,sessionScope;
    function saveState(){throw new Error('Loading must not write storage');}
    ${slice('function questionIdentity(', 'function questionOnCooldown(')}
    ${slice('function loadActiveSession(', 'function startSession(')}
    if(!loadActiveSession())throw new Error('Session missing');
    return {sessionQuestions,qIndex,sessionCorrect,sessionStrengthened,currentAnswered,sessionScope,latestQuestionAttempt};
  `)(state);
}
function oldPlaceQuestion(digit,extra={}){
  return {subject:'math',skill:'place-value',type:'learning-choice',prompt:`Hva er verdien til ${digit} i tallet ${digit}${digit}?`,
    answer:String(digit*10),options:[String(digit),String(digit*10)],...extra};
}

test('resuming legacy Matte fixes only unresolved repeated-digit prompts without changing the save',()=>{
  const answered={selected:'2',correct:false};
  const questions=[oldPlaceQuestion(2),oldPlaceQuestion(3),oldPlaceQuestion(4,{learning:{family:'digit-value'}}),
    oldPlaceQuestion(5,{prompt:'Hva er verdien til 5 i tallet 52?'}),
    oldPlaceQuestion(6,{answer:'6'}),oldPlaceQuestion(7,{subject:'norwegian'})];
  const saved={questions,qIndex:1,correct:1,strengthened:['place-value'],answered,startedAt:1700000000000,scope:{subject:'math',type:'journey',journeyGrade:2}};
  const original=structuredClone(saved);
  const loaded=resumeSavedSession(saved);
  assert.equal(loaded.qIndex,1);
  assert.equal(loaded.sessionCorrect,1);
  assert.deepEqual([...loaded.sessionStrengthened],['place-value']);
  assert.equal(loaded.currentAnswered,answered);
  assert.equal(loaded.sessionScope,saved.scope);
  assert.equal(loaded.sessionQuestions[0],questions[0]);
  assert.equal(loaded.sessionQuestions[1],questions[1]);
  assert.deepEqual(loaded.sessionQuestions[2],{...questions[2],prompt:'Hva er verdien til sifferet på tierplassen i 44?'});
  assert.deepEqual(loaded.sessionQuestions.slice(3),questions.slice(3));
  const unresolved=resumeSavedSession({...saved,answered:null});
  assert.deepEqual(unresolved.sessionQuestions[1],{...questions[1],prompt:'Hva er verdien til sifferet på tierplassen i 33?'});
  assert.deepEqual(saved,original);
  assert.equal(resumeSavedSession({...saved,scope:{subject:'norwegian'}}).sessionQuestions,questions);
});

test('old place-value cooldown keys are still recognized without rewriting history',()=>{
  const questions=[oldPlaceQuestion(2)];
  const saved={questions,scope:{subject:'math'}};
  const prefix='learn|math|learning-choice|place-value|';
  const key=prefix+questions[0].prompt+'|20';
  for(const questionKey of [key,key+'||']){
    const allowed={questionKey,at:123,correct:true};
    const practice={questionKey,at:124,correct:false,countsForLearning:false};
    const history=[allowed,practice];
    const loaded=resumeSavedSession(saved,history);
    assert.equal(loaded.latestQuestionAttempt(loaded.sessionQuestions[0]),allowed);
    assert.deepEqual(history,[allowed,practice]);
  }
});
