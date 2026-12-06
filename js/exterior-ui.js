/* The exterior desk and its compact in-world transport controls share one session. */
globalThis.MidnightExteriorUI=function(root,api){
  const city=globalThis.MidnightCity,net=globalThis.MidnightNetwork,cam=globalThis.MidnightExteriorCamera;
  const q=s=>root.querySelector(s),panel=q('#exteriorPanel'),bar=q('#exteriorBar'),controls=q('#exteriorControls');
  const edition=city.editions.find(e=>e.id===city.activeEdition);
  const state={place:null,pose:null,mode:'',shot:null,paused:false};
  let tourIndex=0,tour=null,flight=null,drag=null,suppressClick=false,timer=0,sound=null,noise=null;
  let proof=null,outputGain=null,railGain=null,railPitch=null,pan=null,lastAudio=-1000;
  const buttons=(list,value,label)=>list.map(x=>new Option(x[label],x[value]));
  const destination=q('#extPlace'),views=q('#extView'),tours=q('#extTour'),weather=q('#extWeather');
  destination.replaceChildren(...buttons(city.landmarks,'chapter','label'));
  views.replaceChildren(...buttons(city.views,'id','label'));tours.replaceChildren(...buttons(city.tours,'id','label'));
  weather.replaceChildren(...Object.entries(city.scenarios).map(([id,s])=>new Option(s.label,id)));
  tours.value=edition.route;
  weather.value=city.state.weather;
  const feature=s=>edition.features[s.chapter]?.[0]||api.entries.find(e=>e.visibility==='public'&&(s.sections?.includes(e.section)||e.chapter===s.chapter))?.id;
  function details(){
    const s=city.site(destination.value);
    const lines=net.lines.filter(l=>l.stops.some(stop=>stop.id===s.chapter));
    const origin=state.place||api.chapter();
    const trip=net.itinerary(origin,s.chapter);
    q('#extService').textContent=(trip.length?'Line '+trip.map(l=>l.line.id).join(' · change at Central station · Line '):'Line '+lines.map(l=>l.id).join(' / '))+' · '+s.label;
    q('#extRide').disabled=origin===s.chapter;
    q('#extEdition').textContent=edition.title;
  }
  function current(){return state.place||api.chapter();}
  function updateAudio(){
    if(!sound||!noise)return;
    const s=city.scenarios[city.state.weather];
    noise.frequency.setTargetAtTime(state.mode==='metro'?410:state.place==='gallery'?280:160+180*s.rain,sound.currentTime,.4);
  }
  async function audio(){
    const btn=q('#extSound');
    if(sound){await sound.close().catch(()=>{});sound=null;noise=null;btn.textContent='Enable city sound';btn.setAttribute('aria-pressed','false');return;}
    try{
      const C=window.AudioContext||window.webkitAudioContext;
      if(!C)throw Error();
      sound=new C();await sound.resume();
      const buf=sound.createBuffer(1,2*sound.sampleRate,sound.sampleRate);
      const samples=buf.getChannelData(0);let prev=0;
      for(let i=0;i<samples.length;i++){prev=(prev+.045*(Math.random()*2-1))/1.045;samples[i]=prev;}
      const loop=sound.createBufferSource(),gain=sound.createGain();noise=sound.createBiquadFilter();
      outputGain=gain;railPitch=sound.createOscillator();railPitch.type='sine';railPitch.frequency.value=78;
      railGain=sound.createGain();railGain.gain.value=0;pan=sound.createStereoPanner?.();
      noise.type='lowpass';gain.gain.value=.21;loop.buffer=buf;loop.loop=true;
      loop.connect(noise).connect(gain).connect(sound.destination);loop.start();railPitch.connect(railGain);if(pan)railGain.connect(pan).connect(sound.destination);else railGain.connect(sound.destination);railPitch.start();lastAudio=-1000;updateAudio();
      btn.textContent='Mute city sound';btn.setAttribute('aria-pressed','true');
    }catch{if(sound)await sound.close().catch(()=>{});sound=null;btn.textContent='Sound unavailable';}
  }
  document.addEventListener('visibilitychange',()=>{if(sound)(document.hidden?sound.suspend():sound.resume()).catch(()=>{});});
  function soundField(t,pose,reading){
    if(!sound||!railGain||t-lastAudio<240)return;
    lastAudio=t;
    let near=Infinity,dx=0;
    for(const line of net.lines)for(let n=0;n<line.trains;n++){
      const d=line.schedule(city.clock.time(t)+n*line.period/line.trains).d;
      const p=line.path.sample(d),distance=Math.hypot(p.x-pose.e[0],line.height-pose.e[1],p.z-pose.e[2]);
      if(distance<near){near=distance;dx=p.x-pose.e[0];}
    }
    const weight=Math.exp(-near/13),now=sound.currentTime,room=reading ? .16 : 1;
    railGain.gain.setTargetAtTime(.026*weight*room,now,.24);
    railPitch.frequency.setTargetAtTime(56+37*weight,now,.25);
    pan?.pan.setTargetAtTime(Math.max(-.85,Math.min(.85,dx/18)),now,.3);
    outputGain.gain.setTargetAtTime(room*(.16+city.scenarios[city.state.weather].rain*.17+pose.e[1]*.0009),now,.35);
  }
  function stopTimer(){clearTimeout(timer);timer=0;}
  function clear(keepOrigin=false){
    if(!keepOrigin)state.origin=null;
    stopTimer();flight=null;tour=null;state.place=null;state.pose=null;state.shot=null;state.mode='';
    state.paused=false;city.state.model=null;city.state.ride=null;delete root.dataset.exterior;bar.hidden=true;controls.hidden=true;
    updateAudio();
  }
  function controlsFor(){
    const s=city.site(state.place);
    bar.hidden=false;controls.hidden=state.mode!=='model';
    q('#extCaption').textContent=state.shot||s.label;
    q('#extRead').hidden=!feature(s)||['window','model','metro','tour'].includes(state.mode);
    q('#extRead').textContent=api.entries.find(e=>e.id===feature(s))?.label||'Open entry';
    q('#extPause').hidden=state.mode!=='tour'||api.reduced();
    q('#extPause').textContent=state.paused?'Resume':'Pause';
    q('#extNext').hidden=!['metro','tour'].includes(state.mode);
    q('#extExport').hidden=!['window','model','place'].includes(state.mode);
    q('#extReset').hidden=state.mode!=='window';
    root.dataset.exterior=state.mode;city.state.model=state.mode==='model'?s:null;updateAudio();
  }
  function begin(place,mode,title){
    if(api.busy())return false;
    state.origin ||= api.snapshot();
    if(api.dialog())api.dismiss();
    stopTimer();flight=null;city.state.ride=null;
    state.place=place;state.mode=mode;state.shot=title||null;
    controlsFor();q('#extExit').focus({preventScroll:true});return true;
  }
  function animate(start,end,path,duration,done,instant=false){
    flight=null;state.pose=end;
    if(api.reduced()||instant){done?.();api.refresh();return;}
    flight={path,duration,start:performance.now(),done,end};api.refresh();
  }
  function sample(t){
    if(!flight)return state.pose;
    const at=state.paused?flight.still:t;flight.sampledAt=at;
    const elapsed=at-flight.start;
    const u=Math.max(0,Math.min(1,elapsed/flight.duration));
    const p=flight.path(u,t);
    if(u===1){const f=flight;flight=null;city.state.ride=null;state.pose=f.end;f.done?.();}
    return p;
  }
  function visit(id,mode='place',instant=false,history=true){
    const s=city.site(id);if(!s)return;
    const start=api.pose(),from=current();clear(true);
    if(!begin(id,mode))return;
    if(history)api.route(id);
    const end=api.camera.overview(s,api.mobile());
    const path=mode==='metro'?cam.ridePath(api.camera,start,end,from,id):null;
    if(path){state.shot='Line '+path.label+' · '+s.label;controlsFor();}
    animate(start,end,path?.sample||cam.approach(api.camera,start,end,{lift:5,turn:2}),path?.duration||1550,
      ()=>{state.mode='place';state.shot=null;controlsFor();},instant);
  }
  function windowView(id,mode='window'){
    const v=city.views.find(v=>v.id===id),start=api.pose(),end=cam.view(id,api.mobile());
    if(!begin(v.place,mode,v.label))return;
    views.value=id;api.route(v.place,mode==='tour'&&tourIndex>0);
    animate(start,end,cam.approach(api.camera,start,end,{lift:3}),1650,()=>{
      if(mode==='tour'&&!api.reduced()&&!state.paused)timer=setTimeout(next,3400);
    });
  }
  function next(){
    if(state.mode==='metro'){
      if(flight){const f=flight;flight=null;city.state.ride=null;state.pose=f.end;f.done?.();api.refresh();}return;
    }
    if(!tour)return;
    if(++tourIndex>=tour.views.length){state.mode='window';tour=null;state.paused=false;controlsFor();return;}
    state.paused=false;windowView(tour.views[tourIndex],'tour');
  }
  function model(){
    const s=city.site(destination.value);
    if(!begin(s.chapter,'model',s.label))return;
    q('#extAngle').value=-27;q('#extHeight').value=79;q('#extZoom').value=110;
    api.route(s.chapter);orbit();
  }
  function orbit(){
    state.pose=cam.model(city.site(state.place),+q('#extAngle').value,+q('#extHeight').value/100,+q('#extZoom').value/100,api.mobile());
    api.refresh();
  }
  function openDesk(){
    stopTimer();
    if(flight){state.pose=api.pose();flight=null;city.state.ride=null;}
    if(state.mode==='tour'){state.paused=true;controlsFor();}
    destination.value=current();details();q('#extProof').hidden=true;q('#extCaptureStatus').textContent='';api.show(panel);
  }
  function exit(){
    const snapshot=state.origin,from=api.pose();clear();api.home(snapshot,from);
  }
  q('#extOpen').onclick=openDesk;q('#indexExterior').onclick=openDesk;q('#extMenu').onclick=openDesk;
  q('#extClose').onclick=()=>api.close();destination.onchange=details;
  weather.onchange=()=>{city.state.weather=weather.value;updateAudio();api.refresh();};
  q('#extVisit').onclick=()=>visit(destination.value);
  q('#extRide').onclick=()=>visit(destination.value,'metro');
  q('#extInspect').onclick=model;q('#extObserve').onclick=()=>{clear(true);windowView(views.value);};
  q('#extStartTour').onclick=()=>{clear(true);tour=city.tours.find(t=>t.id===tours.value);tourIndex=0;windowView(tour.views[0],'tour');};
  q('#extExit').onclick=exit;q('#extNext').onclick=next;q('#extSound').onclick=audio;
  q('#extRead').onclick=()=>api.read(feature(city.site(state.place)),q('#extRead'));
  q('#extPause').onclick=()=>{state.paused=!state.paused;const now=performance.now();
    if(state.paused){stopTimer();if(flight)flight.still=flight.sampledAt??now;}
    else if(flight){flight.start+=now-flight.still;}else timer=setTimeout(next,2400);controlsFor();api.refresh();};
  q('#extReset').onclick=()=>{state.pose=cam.view(views.value,api.mobile());flight=null;api.refresh();};
  for(const input of controls.querySelectorAll('input'))input.oninput=orbit;
  q('#extExport').onclick=()=>{
    try{
      api.refresh();
      const src=q('#space'),out=document.createElement('canvas'),postcard=q('#extPostcard').checked;
      const border=postcard?Math.max(48,Math.round(src.width*.074)):0;
      out.width=src.width;out.height=src.height+border;
      const ctx=out.getContext('2d');ctx.drawImage(src,0,0);api.captureSigns(ctx);
      if(border){
        ctx.fillStyle='#d7d8d3';ctx.fillRect(0,src.height,out.width,border);ctx.fillStyle='#182331';
        ctx.font=Math.round(border*.33)+'px Georgia';ctx.fillText(state.shot||city.site(current()).label,Math.round(border*.4),src.height+border*.64);
        ctx.textAlign='right';ctx.font=Math.round(border*.20)+'px monospace';ctx.fillText('MIDNIGHT',out.width-border*.4,src.height+border*.60);
      }
      out.toBlob(blob=>{
        if(!blob){q('#extCaptureStatus').textContent=q('#extCaption').textContent='Capture unavailable';return;}
        const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='midnight-'+current()+'.png';
        if(api.embedded){
          if(!panel.classList.contains('open'))openDesk();
          if(proof)URL.revokeObjectURL(proof);proof=url;
          q('#extProofImage').src=url;q('#extProof').hidden=false;
        }else{a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}
        q('#extCaptureStatus').textContent='Image prepared.';
        q('#extCaption').textContent='Image prepared';
      },'image/png');
    }catch{q('#extCaptureStatus').textContent=q('#extCaption').textContent='Capture unavailable in this browser';}
  };
  q('#extCurrentCapture').onclick=()=>q('#extExport').click();
  root.addEventListener('pointerdown',e=>{
    if(!['window','model'].includes(state.mode)||api.dialog()||e.target.closest('button,input,label,select'))return;
    drag={x:e.clientX,y:e.clientY,p:api.pose(),angle:+q('#extAngle').value};});
  root.addEventListener('pointermove',e=>{
    if(!drag||!state.place)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(Math.abs(dx)+Math.abs(dy)<5)return;
    suppressClick=true;flight=null;
    if(state.mode==='model'){q('#extAngle').value=Math.max(-55,Math.min(55,drag.angle+dx*.20));orbit();return;}
    if(state.mode==='window'){
      const base=cam.view(views.value,api.mobile()),limit=(v,n)=>Math.max(-n,Math.min(n,v));
      const aim=drag.p.target.slice();aim[0]=base.target[0]+limit(aim[0]-base.target[0]-dx*.04,9);
      aim[1]=base.target[1]+limit(aim[1]-base.target[1]+dy*.035,6);
      state.pose=cam.pose(base.e,aim,base.fov);api.refresh();
    }
  });
  for(const name of ['pointerup','pointercancel'])window.addEventListener(name,()=>{drag=null;setTimeout(()=>suppressClick=false,20);});
  return {state,sample,visit,clear,exit,openDesk,soundField,observe:id=>{clear(true);windowView(id);},controlsFor,skipClick:()=>suppressClick,
    settle:()=>{if(flight){const f=flight;flight=null;state.pose=f.end;city.state.ride=null;f.done?.();}stopTimer();},
    touring:()=>Boolean(tour)};
};
