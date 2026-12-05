/* Trollklokka: integer minute arithmetic, independent of the browser clock. */
(function(root){
  'use strict';
  const day=24*60, hours=['tolv','ett','to','tre','fire','fem','seks','sju','åtte','ni','ti','elleve'];
  function wrap(value,size=day){return ((value%size)+size)%size;}
  function format(time){
    const t=wrap(time);
    return [Math.floor(t/60),t%60].map(value=>String(value).padStart(2,'0')).join(':');
  }
  function words(time){
    const t=wrap(time), h=Math.floor(t/60)%12, min=t%60;
    if(min===0)return 'klokka '+hours[h];
    if(min===15)return 'kvart over '+hours[h];
    if(min===30)return 'halv '+hours[(h+1)%12];
    if(min===45)return 'kvart på '+hours[(h+1)%12];
    return 'klokka '+format(t);
  }
  function angles(time){return {hour:wrap(time,720)/2,minute:wrap(time,60)*6};}
  function setHand(time,part,angle,continuous=false){
    const t=wrap(time), min=t%60, h=Math.floor(t/60);
    if(!Number.isFinite(angle))return t;
    if(part==='minute'){
      const next=wrap(Math.round(angle/30)*5,60);
      // A tap places the hand; a continuous turn carries the hour at 12.
      const signed=wrap(next-min+30,60)-30;
      return continuous?wrap(t+signed):h*60+next;
    }
    if(part==='hour'){
      const next=wrap(Math.round((angle-min/2)/30),12);
      if(continuous)return wrap(t+60*(wrap(next-h%12+6,12)-6));
      return (Math.floor(h/12)*12+next)*60+min;
    }
    return t;
  }
  function step(time,part,delta){
    const t=wrap(time), min=t%60, h=Math.floor(t/60);
    if(part==='minute')return wrap(t+5*delta);
    if(part==='hour')return wrap(t+60*delta);
    return t;
  }
  const lesson=Object.freeze([
    {id:'morning-seven',goal:420,start:480,mode:'hands'},
    {id:'morning-nine',goal:540,start:600,mode:'hands'},
    {id:'morning-half-ten',goal:570,start:540,mode:'hands'},
    {id:'afternoon-half-four',goal:930,start:840,mode:'hands'},
    {id:'ticket-two',goal:840,start:960,mode:'toAnalog'},
    {id:'ticket-half-five',goal:990,start:960,mode:'toAnalog'},
    {id:'read-eight',goal:480,start:420,mode:'toDigital'},
    {id:'read-half-three',goal:870,start:780,mode:'toDigital'},
    {id:'last-half-seven',goal:1110,start:1080,mode:'hands'},
    {id:'ticket-quarter-past-four',goal:975,start:960,mode:'toAnalog'},
    {id:'read-quarter-to-eleven',goal:645,start:600,mode:'toDigital'},
    {id:'quarter-to-two',goal:825,start:780,mode:'hands'},
    {id:'ticket-twenty-past-three',goal:920,start:900,mode:'toAnalog'},
    {id:'read-ten-to-seven',goal:1130,start:1110,mode:'toDigital'},
    {id:'read-five-past-nine',goal:545,start:480,mode:'toDigital'}
  ].map(Object.freeze));
  // A clock face cannot distinguish 03:30 from 15:30; the ticket must.
  function matches(mission,time){
    return mission.mode==='toAnalog'?wrap(time,720)===wrap(mission.goal,720):wrap(time)===mission.goal;
  }
  function hint(mission,time,detail=false){
    const min=mission.goal%60, passing=wrap(time,720)===wrap(mission.goal,720);
    if(mission.mode==='toDigital'&&passing)
      return mission.goal<720?'Det er morgen. Timetallet skal være mindre enn 12.':'Se etter et timetall fra 12 og oppover.';
    if(mission.mode==='toDigital'&&!detail)
      return 'Se på den lange viseren først. Den forteller hvor mange minutter som har gått.';
    if(wrap(time,60)!==min||!detail||mission.mode==='toDigital'){
      if(min===0)return 'Når klokka er hel, skal den lange viseren peke på 12.';
      if(min===15)return 'Kvart over er 15 minutter. Den lange viseren peker på 3.';
      if(min===30)return 'Når klokka er halv, skal den lange viseren peke på 6.';
      if(min===45)return 'Kvart på er 45 minutter. Den lange viseren peker på 9.';
      return mission.mode==='toDigital'?'Start ved 12 og tell fem minutter for hvert tall til den lange viseren.':
        'Hvert tall er fem minutter for den lange viseren. Tell fem om gangen fra 12.';
    }
    if(min===30)return 'Den korte viseren står midt mellom to tall. Det neste tallet forteller hva klokka er halv.';
    return min===0?'Den korte viseren peker på timen båten skal gå.':
      'Se hvilket tall den korte viseren nettopp har passert.';
  }
  // Practice links the pair. In challenge the question clock never moves.
  function panel(mission,time,style){
    const single=style==='single';
    return {
      analog:single&&mission.mode==='toDigital'?mission.goal:time,
      digital:single?(mission.mode==='toAnalog'?mission.goal:mission.mode==='hands'?null:time):time,
      analogEditable:!single||mission.mode!=='toDigital',
      digitalEditable:!single||mission.mode==='toDigital'
    };
  }
  function analogTime(mission,changed,style){
    // Linked experiments retain the complete 24-hour result from each
    // control. Only a fixed analog-answer ticket supplies the half-day.
    if(style!=='single')return wrap(changed);
    return wrap(changed,720)+Math.floor(wrap(mission.goal)/720)*720;
  }
  function restore(value){
    const index=lesson.findIndex(item=>item.id===value?.id);
    if(index<0)return {index:0,time:lesson[0].start,done:false};
    const mission=lesson[index];
    const time=Number.isInteger(value.time)&&value.time>=0&&value.time<day&&value.time%5===0?value.time:mission.start;
    return {index,time,done:value.done===true&&matches(mission,time)};
  }
  const api=Object.freeze({lesson,format,words,angles,setHand,step,matches,hint,panel,analogTime,restore});
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.LARIA_TROLLKLOKKA_ENGINE=api;
})(typeof window==='undefined'?globalThis:window);
