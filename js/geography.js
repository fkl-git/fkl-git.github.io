/* Coordinates are metres in the existing scene's [east, height, south] convention. */
(() => {
  const config=globalThis.MidnightConfig;
  const wing=(chapter,label,parent,form,x,z,w,h,d,color,sections)=>({
    chapter,label,parent,form,x,z,bounds:{w,h,d},color,sections,
    screen:{y:h*.64,front:d/2+.15,w:w*.75,h:3.2,feed:'rotate',sections},
    camera:{view:{x:x-5,y:h*.6,distance:24,fov:56,mobileFov:68},
      approach:{x:x-2,y:h*.64,distance:14,fov:52,mobileFov:66}}
  });
  const wings=[
    wing('library','Library','research','lantern',-23,-91,12,18,10,[.59,.72,.81],['library']),
    wing('gallery','Gallery','arrival','gallery',69,-41,18,12,9,[.77,.79,.84],['photography']),
    wing('observation','Observation','arrival','needle',-24,-192,10,52,9,[.55,.67,.93],['about','currently','experiences']),
    wing('station','Central station','arrival','station',-18,-46,14,13,9,[.48,.71,.76],[])
  ];
  const landmarks=[...config.landmarks,...wings];
  const river={west:30,east:51,north:-246,south:14};
  const roads={xs:[-38,0,55],zs:[-22,-110,-180,-232],lane:1.25,halfWidth:3.65,phase:7,density:3};
  // Rounded closed alignments. B crosses the avenue on a higher viaduct.
  const lines=[
    {id:'A',color:[.32,.69,.86],height:5,radius:7,speed:9,dwell:3.5,trains:3,
      points:[[6.5,13],[6.5,-243],[-8.2,-243],[-8.2,13]],
      stops:[['arrival',6.5,-38],['research',6.5,-88],['experiments',6.5,-207],
        ['observation',-8.2,-192],['writing',-8.2,-151],['station',-8.2,-56]]},
    {id:'B',color:[.74,.64,.48],height:9,radius:6,speed:7,dwell:3,trains:2,
      points:[[-32,-56],[62,-56],[62,-121],[-32,-121]],
      stops:[['station',-9,-56],['gallery',55,-56],['library',-32,-91]]}
  ];
  const views=[
    {id:'quay',label:'From the quay',place:'gallery',eye:[48,4,-17],aim:[23,12,-63]},
    {id:'platform',label:'Above the interchange',place:'station',eye:[1,15,-29],aim:[-8,7,-61]},
    {id:'roofs',label:'Above the roofs',place:'observation',eye:[-21,55,-176],aim:[12,18,-224]},
    {id:'terrace',label:'Across the terraces',place:'research',eye:[3,34,-76],aim:[17,20,-98]},
    {id:'arcade',label:'Beneath the viaduct',place:'writing',eye:[-4,2.6,-136],aim:[-12,12,-156]}
  ];
  const tours=[
    {id:'waterfront',label:'Along the waterfront',views:['quay','platform','terrace']},
    {id:'section',label:'Street to skyline',views:['arcade','platform','roofs']},
    {id:'edition',label:'The built edition',views:['platform','terrace','quay']}
  ];
  const editions=[{id:'city-in-section',title:'The city in section',period:'Phase IV, Part 2',theme:'Structures seen at different heights',
    color:[.66,.76,.81],route:'edition',installation:'gallery',pylons:7,
    features:{research:['philippine-fiscal-sustainability'],writing:['fiscal-space'],experiments:['midnight'],
      gallery:['midnight'],station:['fiscal-space'],library:['imf-philippines-2025'],photography:[]}}];
  const scenarios={
    clear:{label:'Clear night',haze:.80,wet:.10,rain:0,horizon:.85},
    rain:{label:'Passing rain',haze:1.06,wet:.90,rain:.75,horizon:1.12},
    cloud:{label:'Low cloud',haze:1.32,wet:.30,rain:0,horizon:1.32},
    harbor:{label:'Harbor mist',haze:1.18,wet:.58,rain:0,horizon:1.12}
  };
  const records=[
    {id:'quay-study',chapter:'gallery',label:'the quayside installation',point:[65,4,-34],
      title:'Across the water',text:'From the opposite bank the exhibition fins read as a single plane. Open the quay view to see the space between them.',shot:'quay'},
    {id:'station-study',chapter:'station',label:'the transfer landing',point:[-12,6,-45],
      title:'Two levels of track',text:'The north–south trains pass beneath the harbor line. Both services share a transfer at Central station.',shot:'platform'},
    {id:'observatory-study',chapter:'observation',label:'the observation deck',point:[-24,41,-187.4],
      title:'Above the avenue',text:'Look back over the blocks from the top of the observation tower.',shot:'roofs'},
    {id:'city-record',chapter:'arrival',label:'the earlier city study',point:[14,16,-37.5],
      title:'The earlier avenue',text:'This saved view of MIDNIGHT VII shows the arrival tower before the waterfront and interchange were built.',record:'records/midnight-vii-arrival.jpg'}
  ];
  const site=id=>landmarks.find(s=>s.chapter===id);
  const nearest=(x,z)=>landmarks.reduce((a,b)=>Math.hypot(a.x-x,a.z-z)<Math.hypot(b.x-x,b.z-z)?a:b);
  globalThis.MidnightCity={records,landmarks,wings,river,roads,lines,views,tours,editions,activeEdition:'city-in-section',scenarios,site,nearest,
    bridges:Array.from({length:8},(_,i)=>({z:-12-Math.floor(i/2)*58-(i%2)*26,y:i%2?15:12+Math.floor(i/2)*.8})),
    state:{weather:'clear',focus:null,ride:null,related:[]}};
})();
