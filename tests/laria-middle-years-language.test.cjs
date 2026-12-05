'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const test=require('node:test');
const vm=require('node:vm');
const app=readFileSync(path.join(__dirname,'../laer-litt-mer/index.html'),'utf8');
const context={window:{},currentGrade:()=>context.grade,
  validLearningQuestion:()=>true,questionOnCooldown:()=>false,questionIdentity:q=>[q.skill,q.passage,q.prompt,q.answer].join('|'),
  learningMasteryKey:()=>'',skillStageByKey:()=>'new',evidenceForSkill:()=>null,learningBucket:()=>'new',
  bucketBias:()=>0,state:{skillMistakes:{}}
};
vm.createContext(context);
const load=file=>readFileSync(path.join(__dirname,'../laer-litt-mer',file),'utf8');
vm.runInContext(load('commercial-content-v18.js'),context);
const bank=context.window.LARIA_COMMERCIAL_CONTENT_V18;
context.subjectPoolForGrade=(subject,grade,module)=>[
  ...bank[subject](grade,module),...Array.from({length:7},(_,i)=>({subject,skill:'shared',type:'learning-choice',prompt:'Shared '+i,answer:'ok',options:['ok','no']}))
];
const schedule=vm.runInContext('('+app.slice(app.indexOf('function buildLearningQuestions('),app.indexOf('function topUpSessionQuestions(')).trim()+')',context);

const sections={norwegian:['reading','language','spelling'],english:['reading','words','sentences','grammar']};
function focus(subject,grade,module){return bank[subject](grade,module).filter(q=>q.gradeFocus===grade);}
test('Grades 3 and 4 have separate edited content without removing the common practice bank',()=>{
  for(const [subject,modules] of Object.entries(sections)){
    const q3=focus(subject,3),q4=focus(subject,4);
    assert.ok(q3.length>=12&&q4.length>=12);
    const ids=new Set(q3.map(context.questionIdentity));
    assert.ok(q4.every(q=>!ids.has(context.questionIdentity(q))));
    assert.ok(bank[subject](3).some(q=>!q.gradeFocus));
    assert.ok(bank[subject](4).some(q=>!q.gradeFocus));
    for(const module of modules){
      assert.ok(focus(subject,3,module).length>=2,module);
      assert.ok(focus(subject,4,module).length>=2,module);
    }
    for(const grade of [1,2,5,6,7,8,9,10])assert.ok(bank[subject](grade).every(q=>!q.gradeFocus),subject+' '+grade);
    for(const q of [...q3,...q4]){
      assert.equal(q.type,'learning-choice');
      assert.equal(q.options.length,3);
      assert.equal(new Set(q.options).size,3);
      assert.equal(q.options.filter(x=>x===q.answer).length,1);
      assert.ok(q.passage&&q.learningFeedback?.correct&&q.learningFeedback?.retry);
    }
  }
  for(const grade of [3,4])assert.ok(focus('norwegian',grade,'reading').some(q=>q.passageLang==='nn'));
  assert.ok(focus('norwegian',4,'reading').some(q=>q.skill==='reading-inference'));
  assert.ok(focus('english',4,'reading').some(q=>/detail shows/.test(q.prompt)));
});
test('The actual adaptive session picker leads with level work, offers repetition and respects cooldown',()=>{
  for(const [subject,modules] of Object.entries(sections)){
    for(const grade of [3,4]){
      context.grade=grade;
      for(const module of modules){
        const questions=schedule(subject,module,false,true),prompts=new Set(focus(subject,grade,module).map(q=>q.prompt));
        assert.equal(questions.length,5);
        assert.equal(questions[0].gradeFocus,grade);
        assert.ok(questions.filter(q=>prompts.has(q.prompt)).length>=2,module);
        assert.ok(questions.some(q=>!q.gradeFocus));
        assert.ok(questions.every(q=>!q.gradeFocus||q.gradeFocus===grade));
      }
    }
  }
  context.grade=4;
  const q4=focus('english',4,'words')[0];
  context.questionOnCooldown=q=>q.passage===q4.passage;
  const questions=schedule('english','words',false,true);
  assert.ok(questions.every(q=>q.passage!==q4.passage));
  assert.ok(questions.some(q=>q.gradeFocus===4));
});
