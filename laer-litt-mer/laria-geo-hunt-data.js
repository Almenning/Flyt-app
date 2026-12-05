/* The scored catalogue selects from Læria's existing country records.
   Sources and curation decisions: docs/LARIA-GEO-HUNT-SOURCES.md. */
(function(root){
 'use strict';
 const NORDEN=Object.freeze(['no','se','dk','fi','is']);
 const EUROPA=Object.freeze([
  'al','ad','at','by','be','ba','bg','hr','cz','ee','fr','de','gr','hu','ie','it',
  'lv','li','lt','lu','mt','mc','mk','pl','pt','ro','sm','rs','sk','si','es','ua','gb'
 ]);
 const WORLD=Object.freeze([
  // Asia: omit countries with unresolved or actively changing capital answers.
  'bh','bd','bt','bn','kh','cn','ge','in','ir','iq','jp','jo','kz','kw','kg','la','lb','mv',
  'mn','mm','np','kp','om','pk','ph','qa','sa','sg','kr','tj','th','tl','tm','tr','ae','uz','vn',
  // Africa
  'dz','ao','bw','bf','bi','cv','cm','cf','km','cg','cd','dj','eg','er','et','ga','gm','gh',
  'gn','gw','ke','ls','lr','ly','mg','mw','ml','mr','mu','ma','mz','na','ne','ng','rw','st','sn',
  'sc','sl','so','ss','tz','tg','tn','ug','zm','zw',
  // North and South America
  'ag','bs','bb','bz','ca','cr','cu','dm','do','sv','gd','gt','ht','hn','jm','mx','ni','pa',
  'kn','lc','vc','tt','us','ar','br','cl','co','ec','py','pe','sr','uy',
  // Oceania
  'au','fj','ki','mh','fm','nz','pg','ws','sb','to','tv','vu'
 ]);
 const HINTS=Object.freeze({
  no:'Landet har dype fjorder og en lang kyst vest for Sverige.',
  se:'Landet ligger mellom Norge og Finland og har en lang kyst mot Østersjøen.',
  dk:'Se sør for Sverige, der Nordsjøen møter havet inn mot Østersjøen.',
  fi:'Landet ligger øst for Sverige og har svært mange innsjøer.',
  is:'Øya ute i Nord-Atlanteren har vulkaner og varme kilder.',
  al:'Se langs Adriaterhavet, nord for Hellas og sør for Montenegro.',
  ad:'Dette lille fjellandet ligger i Pyreneene mellom Frankrike og Spania.',
  at:'Se sør for Tyskland. Donau renner gjennom dette alpelandet.',
  by:'Dette landet ligger uten kyst, øst for Polen og nord for Ukraina.',
  be:'Se mellom Frankrike og Nederland ved Nordsjøen.',
  ba:'Se øst for Kroatia. Landet har en liten stripe kyst mot Adriaterhavet.',
  bg:'Se nord for Hellas og sør for Romania, ved Svartehavet.',
  hr:'Dette landet har en lang kyst og mange øyer langs Adriaterhavet.',
  cz:'Se øst for Tyskland og vest for Slovakia. Landet har ingen kyst.',
  ee:'Dette er det nordligste av de tre baltiske landene, rett sør for Finland.',
  fr:'Se nord for Pyreneene. Landet har kyst både mot Atlanterhavet og Middelhavet.',
  de:'Se sør for Danmark. Landet har kyst både ved Nordsjøen og Østersjøen.',
  gr:'Se sør på Balkan, der mange øyer ligger spredt i Egeerhavet.',
  hu:'Se sør for Slovakia. Donau går gjennom landet, som ikke har kyst.',
  ie:'Se på øya vest for Storbritannia. Landet dekker det meste av øya.',
  it:'Se etter landet som ligner en støvel midt i Middelhavet.',
  lv:'Dette baltiske landet ligger mellom Estland og Litauen.',
  li:'Dette lille alpelandet ligger mellom Sveits og Østerrike.',
  lt:'Dette baltiske landet ligger sør for Latvia og nordøst for Polen.',
  lu:'Se etter et lite land mellom Belgia, Frankrike og Tyskland.',
  mt:'Dette er et lite øyland i Middelhavet, rett sør for Sicilia.',
  mc:'Se etter et lite land ved Middelhavet, omgitt av Frankrike på landsiden.',
  mk:'Se nord for Hellas og øst for Albania. Landet har ingen kyst.',
  pl:'Se øst for Tyskland, ved den sørlige kysten av Østersjøen.',
  pt:'Se lengst vest på Den iberiske halvøy. Bare Spania er nabo på fastlandet.',
  ro:'Se nord for Bulgaria. Her møter Donau Svartehavet.',
  sm:'Dette lille landet er helt omgitt av Italia og ligger nær Adriaterhavet.',
  rs:'Se vest for Romania og sør for Ungarn. Donau renner gjennom landet.',
  sk:'Se sør for Polen og nord for Ungarn. Landet har ingen kyst.',
  si:'Se mellom Italia og Kroatia, helt nord ved Adriaterhavet.',
  es:'Landet ligger hovedsakelig på Den iberiske halvøy, mellom Portugal og Middelhavet.',
  ua:'Se nord for Svartehavet og øst for Polen.',
  gb:'Se på den store øya øst for Irland. Landet omfatter også Nord-Irland.',
  au:'Landet ligger mellom Indiahavet og Stillehavet og rommer øya Tasmania.',
  br:'Dette store landet ligger øst i Sør-Amerika, og Amazonas renner gjennom det.',
  ca:'Se nord for USA. Dette landet strekker seg helt opp til Nordishavet.',
  cl:'Dette lange og smale landet ligger mellom Andesfjellene og Stillehavet.',
  cn:'Se øst for India. Verdens høyeste fjell ligger på grensen mot Nepal.',
  eg:'Nilen renner gjennom dette landet og møter Middelhavet her.',
  in:'Se etter en stor halvøy sør for Himalaya som strekker seg ut i Indiahavet.',
  jp:'Se etter en lang rekke øyer i Stillehavet, øst for Korea.',
  ke:'Landet ligger ved ekvator, øst i Afrika, med kyst mot Indiahavet.',
  mx:'Se sør for USA. Landet har kyst mot Stillehavet og Mexicogolfen.',
  nz:'Se etter to store øyer i Stillehavet sørøst for Australia.',
  pe:'Se på Stillehavskysten sør for Ecuador, der Andesfjellene går gjennom landet.',
  th:'Se mellom Myanmar og Kambodsja i Sørøst-Asia.',
  us:'Dette landet grenser til Canada og Mexico på det nordamerikanske fastlandet.',
  vn:'Se etter det lange, smale landet øst for Laos og Kambodsja.'
 });
 const NAME_OVERRIDES=Object.freeze({cv:'Kapp Verde',cd:'Kongo-Kinshasa',cg:'Kongo-Brazzaville'});
 const CAPITAL_OVERRIDES=Object.freeze({bt:'Thimphu',is:'Reykjavík',ua:'Kyiv',us:'Washington, D.C.'});
 const CAPITAL_POINTS=Object.freeze({
  // Populated Places (Natural Earth v5.1.2); city point, not a country centroid.
  no:[10.748,59.9186,"Oslo"], se:[18.0663,59.3241,"Stockholm"], dk:[12.5615,55.6805,"København"], fi:[24.9325,60.1638,"Helsinki"],
  is:[-21.9365,64.1435,"Reykjavík"], al:[19.8189,41.3275,"Tirana"], at:[16.3647,48.202,"Wien"], be:[4.3314,50.8353,"Brussel"],
  ba:[18.383,43.85,"Sarajevo"], bg:[23.3147,42.6853,"Sofia"], hr:[16.0,45.8,"Zagreb"], cz:[14.4229,50.087,"Praha"],
  fr:[2.353,48.8581,"Paris"], de:[13.3996,52.5238,"Berlin"], gr:[23.7314,37.9853,"Aten"],
  hu:[19.0814,47.502,"Budapest"], ie:[-6.257,53.3467,"Dublin"], it:[12.4813,41.8979,"Roma"], lv:[24.1,56.95,"Riga"],
  lt:[25.3166,54.6834,"Vilnius"], mk:[21.4335,42.0,"Skopje"], pl:[21.0053,52.2309,"Warszawa"], pt:[-9.1468,38.7247,"Lisboa"],
  ro:[26.098,44.4353,"Bucuresti"], rs:[20.466,44.8206,"Beograd"], sk:[17.117,48.15,"Bratislava"], si:[14.515,46.0553,"Ljubljana"],
  es:[-3.6853,40.402,"Madrid"], ua:[30.5147,50.4353,"Kyiv"], gb:[-0.1187,51.5019,"London"], bd:[90.4066,23.725,"Dhaka"],
  cn:[116.3942,39.9017,"Beijing"], in:[77.2,28.6,"New Delhi"], jp:[139.7495,35.687,"Tokyo"], kr:[126.9978,37.5683,"Seoul"],
  ph:[120.9803,14.6061,"Manila"], th:[100.5147,13.7519,"Bangkok"], tr:[32.8624,39.9292,"Ankara"],
  vn:[105.8481,21.0353,"Hanoi"], eg:[31.248,30.0519,"Kairo"], et:[38.6981,9.0353,"Addis Abeba"], gh:[-0.2187,5.552,"Accra"],
  ke:[36.8147,-1.2814,"Nairobi"], ma:[-6.8364,34.0253,"Rabat"], ng:[7.4895,9.0546,"Abuja"],
  ca:[-75.702,45.4186,"Ottawa"], cu:[-82.3661,23.1339,"Havanna"], mx:[-99.1329,19.4444,"Mexico by"], us:[-77.0114,38.9015,"Washington, D.C."],
  ar:[-58.4325,-34.6107,"Buenos Aires"], br:[-47.918,-15.7814,"Brasília"], cl:[-70.6505,-33.4402,"Santiago"], co:[-74.0853,4.5984,"Bogotá"],
  pe:[-77.052,-12.0461,"Lima"], au:[149.129,-35.283,"Canberra"], nz:[174.7772,-41.2921,"Wellington"],
 });
 function from(input){
  const byId=Array.isArray(input)?Object.fromEntries(input.filter(c=>c?.id).map(c=>[c.id,c])):(input||{});
  return [[NORDEN,'norden'],[EUROPA,'europa'],[WORLD,'verden']].flatMap(([ids,region])=>ids.flatMap(id=>{
   const c=byId[id];
   if(!c||typeof c.name!=='string'||typeof c.capital!=='string'||!c.capital.trim()||
      typeof c.continent!=='string'||c.capitalQuiz===false)return [];
   const result={id,name:NAME_OVERRIDES[id]||c.name,capital:CAPITAL_OVERRIDES[id]||c.capital,
    continent:c.continent,region,flagSrc:'./assets/geo-hunt-flags/'+id+'.svg',hint:HINTS[id]||'',
    geometry:['Polygon','MultiPolygon'].includes(c.geometry?.type)&&
     Array.isArray(c.geometry.coordinates)&&c.geometry.coordinates.length?c.geometry:null};
   const point=CAPITAL_POINTS[id];
   if(result.geometry&&point?.[2]===result.capital)result.capitalPoint={lon:point[0],lat:point[1]};
   return [result];
  }));
 }
 const api=Object.freeze({from});
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.LARIA_GEO_DATA=api;
})(typeof globalThis==='object'?globalThis:this);
