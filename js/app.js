/* Chapter navigation, entry preview and the V5.1 reading-room transition. */
window.MidnightApp = function (root, {embedded=false} = {}) {
  const config = window.MidnightConfig;
  const content = window.MidnightContent;
  const editorial = window.MidnightEditorial;
  const $ = selector => root.querySelector(selector);
  const chapters = [...root.querySelectorAll('.chapter')];
  const main = $('main'), shell = $('.shell'), reading = $('#reading'), index = $('#indexPanel');
  const browse = $('#discoveryPanel'), searchOpen = $('#searchOpen'), findPanel=$('#findPanel');
  const indexOpen = $('#indexOpen'), closeRead = $('#readClose'), launch = $('#launch');
  const layer = $('#facades'), skip = $('.skip'), status = $('.journey-status');
  const city=globalThis.MidnightCity;
  let exterior;
  const sites = new Map(city.landmarks.map(site => [site.chapter,site]));
  const camera = window.MidnightCamera({...config,landmarks:city.landmarks});
  const attention = {position:[0,0,0], color:[0,0,0]};
  let activeLandmark, focusedLandmark, localSite, lastPose, station, rejoin, route, entryPath;
  let phase = 'avenue', deliberateScroll = false, waypoint = null;
  let lastScroll = 0, visible = true;
  let resolutionScale=1, sampleStart=0, sampleFrames=0;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const mix = (a, b, t) => a + (b-a)*t;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rgb = color => color.map(v => Math.round(v * 255)).join(',');
  const entries = content.entries.map(entry => ({
    ...entry, signal: [1,3,5].map(i => parseInt(entry.color.slice(i,i+2), 16) / 255),
  }));

  let width, height, active = 0, travel = 0, goal = 0, px = 0, py = 0, mx = 0, my = 0;
  let signal = [...config.chapterColors[0]], litEntry, open, focused, hovered, origin;
  let dialog, transitioning = false, animation, flightTimer, last, lastDraw = 0, frame, frozenPose;
  let launchEntry = null, entryControl = null, shelfTrigger = null, dialogOrigin = null;
  let transitionTimer, fromHistory = false, ready = false, initialRoute=true, currentFind;
  const ambience=window.MidnightAmbience.settings(window.MidnightAmbience.session());
  city.state.weather=Object.keys(city.scenarios)[Math.floor(ambience.editorialOffset)%4];
  let clockTime=ambience.railOffset,clockAt=0;
  city.clock={time:t=>clockTime+(t-clockAt)*.001*ambience.railRate,
    set:(t,seconds)=>{clockTime=seconds;clockAt=t;}};
  const renderer = window.MidnightRenderer($('#space'), config, ambience);
  const store = window.MidnightCollections.create();
  const graph = window.MidnightRelations.connect(entries);
  const router = window.MidnightRouting.start(restoreRoute,{embedded});
  const entriesBySlug = new Map(entries.map(entry=>[entry.slug,entry]));
  let entryButtons = [];
  root.dataset.renderer = renderer.software ? 'canvas' : 'webgl';

  function buttonFor(entry, className) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.dataset.read = entry.id;
    button.style.setProperty('--entry', entry.color);
    button.style.setProperty('--entry-rgb', rgb(entry.signal));
    if (className === 'facade-entry') {
      const label = document.createElement('span'), title = document.createElement('strong');
      label.textContent = entry.facadeLabel || entry.label;
      title.textContent = entry.facadeTitle || entry.title;
      button.append(label, title);
    } else {
      button.textContent = entry.label;
    }
    button.addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse') { hovered = button; updatePreview(); }
    });
    button.addEventListener('pointerleave', () => {
      if (hovered === button) { hovered = null; updatePreview(); }
    });
    button.addEventListener('focus', () => { focused = button; updatePreview(); });
    button.addEventListener('blur', () => {
      if (focused === button) { focused = null; updatePreview(); }
    });
    button.addEventListener('click', () => openEntry(entry, button));
    if(entryButtons.length>24)entryButtons=entryButtons.filter(item=>item.button.isConnected);
    entryButtons.push({ button, entry });
    return button;
  }

  const entriesById = graph.records;
  const discovery = window.MidnightDiscovery.create(browse,{
    data:{...content,entries},world:{...config,landmarks:city.landmarks},graph,store,embedded,pose:()=>lastPose,
    read:(id,button)=>openEntry(entriesById.get(id),button),
    visit:id=>goToBuilding(id),
  });
  for (const chapter of content.chapters) {
    const links=root.querySelector('#'+chapter.id+' .entry-links');
    for (const id of chapter.featured) links?.append(buttonFor(entriesById.get(id),'action'));
    if (!links || chapter.id==='arrival') continue;
    const button=document.createElement('button');
    button.type='button';
    button.className='chapter-shelf action';
    button.textContent='Browse '+content.sections[chapter.section].label.toLowerCase();
    button.setAttribute('aria-haspopup','dialog');
    button.onclick=()=>{
      if (transitioning || dialog || phase==='route') return;
      showDialog(index);
      showShelf(chapter.section,button);
    };
    links.append(button);
  }
  for (const site of config.landmarks) {
    const links = root.querySelector('#'+site.chapter+' .copy');
    if (!links || !site.connections?.length) continue;
    const nav = document.createElement('nav');
    nav.className = 'connections';
    nav.setAttribute('aria-label','Connected landmarks');
    for (const destination of site.connections.map(id=>sites.get(id)).filter(Boolean)) {
      const button = document.createElement('button');
      button.className = 'connection';
      button.type = 'button';
      button.dataset.visit = destination.chapter;
      button.textContent = 'Visit '+destination.label;
      button.onclick = () => visit(destination);
      button.onfocus = () => { focusedLandmark = destination; refreshStill(); };
      button.onblur = () => { focusedLandmark = null; refreshStill(); };
      nav.append(button);
    }
    links.append(nav);
  }
  const positionFacades = window.MidnightFacades(layer,entries.filter(e=>e.visibility==='public'),
    city.landmarks,buttonFor,{offset:ambience.editorialOffset,embedded});
  const streetLettering=globalThis.MidnightStationGraphics($('#physicalSigns'),city,globalThis.MidnightNetwork,entries,positionFacades.projector);
  const positionFinds=window.MidnightFinds.mount($('#finds'),[...config.discoveries,...city.records],(item,button)=>{
    if(dialog||transitioning||phase==='route')return;
    currentFind=item;
    $('#findTitle').textContent=item.title;
    $('#findText').textContent=item.text;
    $('#findView').hidden=!item.view&&!item.shot;
    const record=$('#findRecord');record.hidden=!item.record;
    if(item.record)record.src=item.record;else record.removeAttribute('src');
    showDialog(findPanel);
    dialogOrigin=button;
  });

  const currentPlace=()=>exterior?.state.place||chapters[active].id;
  exterior=globalThis.MidnightExteriorUI(root,{
    embedded,entries,camera,reduced:()=>reduceMotion.matches,mobile:()=>width<=700,chapter:()=>chapters[active].id,
    pose:()=>lastPose||scenePose(performance.now()),dialog:()=>dialog,busy:()=>transitioning||dialog===reading,
    show:panel=>{if(dialog)finishClose(false);if(phase==='route')returnToAvenue();showDialog(panel);dialogOrigin=exterior.state.place?$('#extMenu'):$('#extOpen');},
    dismiss:()=>finishClose(false),close:()=>closeDialog(),
    route:(id,replace=false)=>{route=station=rejoin=null;if(!fromHistory)router.write('place',id,{replace});},
    snapshot:()=>({pose:lastPose,active,goal,travel,station}),
    home:(saved,from)=>{
      if(!saved)return;
      station=saved.station;rejoin=route=null;active=saved.active;goal=saved.goal;travel=saved.travel;
      router.write('place',chapters[active].id);showChapter();
      const finish=()=>{setPhase(station?'landmark':'avenue');refreshStill();};
      if(reduceMotion.matches||!saved.pose){finish();render(0,true);}
      else{setPhase('route');runRoute(globalThis.MidnightExteriorCamera.approach(camera,from,saved.pose,{lift:2}),1150,finish);}
      indexOpen.focus({preventScroll:true});
    },
    read:(id,control)=>openEntry(entriesById.get(id),control),
    captureSigns:ctx=>{
      ctx.drawImage($('#physicalSigns'),0,0,$('#space').width,$('#space').height);
      positionFacades.paint(ctx,$('#space').width/width,$('#space').height/height);
    },
    refresh:()=>{if(width)render(reduceMotion.matches?0:performance.now(),true);}
  });
  function editorialSite(entry){
    const place=city.site(currentPlace()),edition=city.editions.find(e=>e.id===city.activeEdition);
    const displayed=place&&(place.sections?.includes(entry.section)||edition.features[place.chapter]?.includes(entry.id)
      ||place.chapter===edition.installation&&edition.features.photography?.includes(entry.id));
    return displayed?place:sites.get(entry.chapter);
  }
  function updatePreview() {
    const next = open || entryButtons.find(item => item.button === (hovered || focused))?.entry;
    if (next === litEntry) return;
    litEntry = next;
    for (const {button, entry} of entryButtons) button.toggleAttribute('data-preview', entry === litEntry);
    if (reduceMotion.matches && width) render(0, true);
  }

  function scenePose(t) {
    const base = renderer.cameraPose(travel,px,py,width<=700);
    if (route) return route.sample(clamp((t-route.started)/route.duration,0,1));
    if (frozenPose) return frozenPose;
    if (exterior?.state.place) return exterior.sample(t)||base;
    if (station) return camera.overview(station,width<=700);
    if (rejoin) {
      const u = clamp((t-rejoin.started)/650,0,1);
      if (u===1) rejoin = null;
      else return camera.trajectory(rejoin.from,base,{lift:1.25})(u);
    }
    return base;
  }

  function setPhase(value) {
    phase = value;
    root.dataset.journey = value;
  }

  function runRoute(sample, duration, complete) {
    route = {sample,duration,started:performance.now(),complete};
  }

  function refreshStill() {
    if (reduceMotion.matches && width) render(0,true);
  }

  function render(t, instant = false) {
    if (!width || !height) return;
    const i = Math.floor(travel), j = Math.min(chapters.length-1, i+1);
    const colors = config.chapterColors;
    const target = litEntry?.signal || colors[i].map((value,k) => mix(value, colors[j][k], travel-i));
    signal = signal.map((value,k)=>mix(value,target[k],instant?1:.15));
    const color = rgb(signal);
    root.style.setProperty('--signal','rgb('+color+')');
    root.style.setProperty('--signal-rgb',color);
    const targetSite = (litEntry && editorialSite(litEntry)) || activeLandmark || focusedLandmark;
    if (targetSite) {
      if (localSite !== targetSite) {
        localSite = targetSite;
        attention.position = [localSite.x,localSite.z,0];
      }
      attention.color = litEntry?.signal || targetSite.color;
    }
    attention.position[2] = mix(attention.position[2],targetSite? .72 : 0,instant?1:.12);
    const pose = scenePose(t);
    lastPose = pose;
    city.state.focus=targetSite?.chapter;
    city.state.shutters ||= {};
    for(const s of city.landmarks){
      const goal=open&&city.state.focus===s.chapter&&!['closing','reversing'].includes(phase)?1:0;
      city.state.shutters[s.chapter]=mix(city.state.shutters[s.chapter]||0,goal,instant?1:.16);
    }
    city.state.related=litEntry?(litEntry.relationships||[]).map(r=>entriesById.get(r.id)?.chapter).filter(Boolean):[];
    renderer.draw(t,pose,signal,attention);
    streetLettering(t,pose,width,height);
    exterior?.soundField(t,pose,Boolean(dialog));
    const exploring=!dialog&&!transitioning&&phase!=='route'&&(!exterior.state.mode||exterior.state.mode==='place');
    positionFacades(pose,width,height,exterior.state.place||launchEntry?.chapter||chapters[active].id,
      exploring,targetSite?.chapter,t,reduceMotion.matches||Boolean(litEntry));
    positionFinds(positionFacades.projector(pose,width,height),width,height,currentPlace(),exploring);
    if (route && t >= route.started+route.duration) {
      const finish = route.complete;
      route = null;
      finish(pose);
    }
  }

  function resize() {
    const oldMobile = width<=700;
    width = embedded ? root.clientWidth : innerWidth;
    height = embedded ? $('.scene').clientHeight : innerHeight;
    if (!width || !height) return;
    if (entryPath && !route && oldMobile !== (width<=700)) {
      const mobile = width<=700;
      const startFov = station ? camera.overview(station,mobile).fov : mobile ? 67 : 62;
      entryPath.start = {...entryPath.start,fov:startFov};
      const dock = camera.overview(entryPath.site,mobile,true);
      entryPath.sample = camera.trajectory(entryPath.start,dock,entryPath.plan);
      frozenPose = dock;
    }
    resizeRenderer();
    if (!embedded) sync();
    render(reduceMotion.matches?0:performance.now(),reduceMotion.matches);
  }

  function resizeRenderer() {
    const cap=embedded||width<700||navigator.hardwareConcurrency<=4?1:1.5;
    renderer.resize(width,height,Math.min(devicePixelRatio||1,cap)*resolutionScale);
  }

  function tuneResolution(t) {
    const floor=width<700 ? .72 : .68;
    if(renderer.software||resolutionScale<=floor+.001)return;
    if(!sampleStart)sampleStart=t;
    sampleFrames++;
    if(t-sampleStart<1750)return;
    if(sampleFrames*1000/(t-sampleStart)<32){
      resolutionScale=Math.max(floor,resolutionScale-.12);
      root.dataset.resolution=resolutionScale.toFixed(2);
      resizeRenderer();
    }
    sampleStart=t;
    sampleFrames=0;
  }

  function showChapter() {
    if (ready && !exterior?.state.place && !fromHistory && !open && waypoint===null && router.current().type==='place'
        && router.current().key!==chapters[active].id) {
      router.write('place',chapters[active].id,{replace:true});
    }
    if (waypoint===active) waypoint=null;
    root.dataset.chapter = String(active);
    chapters.forEach((chapter,i)=>{
      chapter.classList.toggle('active',i===active);
      if (embedded) chapter.inert = i!==active;
    });
  }

  function returnToAvenue() {
    if (!station && phase!=='route') return;
    const from = lastPose;
    station = route = null;
    activeLandmark = null;
    setPhase('avenue');
    if (!reduceMotion.matches && from) rejoin = {from,started:performance.now()};
  }

  function sync() {
    const y = scrollY;
    const delta = Math.abs(y-lastScroll);
    lastScroll = y;
    if (deliberateScroll && delta < 1) { deliberateScroll = false; return; }
    deliberateScroll = false;
    if (open || !width) return;
    if (delta > 1){if(exterior?.state.place){exterior.clear();router.write('place',chapters[active].id,{replace:true});}returnToAvenue();}
    active = chapters.reduce((best,chapter,i)=>
      Math.abs(chapter.offsetTop-y)<Math.abs(chapters[best].offsetTop-y)?i:best,0);
    goal = clamp(y/Math.max(1,document.documentElement.scrollHeight-height)*(chapters.length-1),0,chapters.length-1);
    showChapter();
    if (reduceMotion.matches) { travel=goal; refreshStill(); }
  }

  function setTravel(value) {
    if (open) return;
    if(exterior?.state.place){exterior.clear();router.write('place',chapters[active].id,{replace:true});}
    returnToAvenue();
    goal = clamp(value,0,chapters.length-1);
    active = Math.round(goal);
    showChapter();
    if (reduceMotion.matches) { travel=goal; refreshStill(); }
  }

  function go(i) {
    if (transitioning || dialog===reading) return;
    if (dialog) finishClose(false);
    if(exterior.state.place)exterior.clear();
    returnToAvenue();
    const next = clamp(i,0,chapters.length-1);
    if (!fromHistory) router.write('place',chapters[next].id);
    waypoint=next;
    if (embedded) { setTravel(next); indexOpen.focus({preventScroll:true}); }
    else chapters[next].scrollIntoView({behavior:reduceMotion.matches?'instant':'smooth'});
  }

  function visit(site,immediate=false) {
    if(site?.parent){exterior.visit(site.chapter,'place',immediate);return;}
    if(exterior?.state.place)exterior.clear();
    if (dialog || transitioning || phase==='route') return;
    const fromSite = chapters[active].id;
    if (station===site) return;
    const from = lastPose || scenePose(performance.now());
    const next = chapters.findIndex(chapter=>chapter.id===site.chapter);
    if (next===-1) return;
    if (!fromHistory) router.write('place',site.chapter);
    const plan = config.camera.routes[[fromSite,site.chapter].sort().join(':')] || config.camera.defaultRoute;
    const to = camera.overview(site,width<=700);
    activeLandmark = focusedLandmark = hovered = focused = null;
    updatePreview();
    station = rejoin = null;
    active = next;
    goal = travel = next;
    if (!embedded) {
      chapters[next].scrollIntoView({behavior:'instant'});
      lastScroll = scrollY;
      deliberateScroll = true;
    }
    showChapter();
    indexOpen.focus({preventScroll:true});
    const arrive = () => {
      station = site;
      setPhase('landmark');
      status.textContent = site.label;
      refreshStill();
    };
    if (reduceMotion.matches || immediate) { arrive(); if(immediate)render(performance.now(),true);return; }
    setPhase('route');
    runRoute(globalThis.MidnightExteriorCamera.approach(camera,from,to,plan),plan.duration,arrive);
  }

  function lock(locked) {
    $('#exteriorBar').inert=locked;
    main.inert = shell.inert = layer.inert = $('#finds').inert = locked;
    if (skip) skip.tabIndex = locked ? -1 : 0;
    if (!embedded) document.body.style.overflow = locked?'hidden':'';
  }

  function indexHome() {
    $('#indexHome').hidden=false;
    $('#indexShelf').hidden=true;
    $('#shelfEntries').replaceChildren();
    entryButtons=entryButtons.filter(item=>item.button.isConnected);
  }

  function showShelf(section,trigger) {
    shelfTrigger=trigger;
    const archive=section==='archive';
    const definition=archive?{label:'Archive',description:'Earlier work kept for reference.'}:content.sections[section];
    const records=entries.filter(e=>archive?e.visibility==='archived':e.section===section&&e.visibility==='public');
    $('#indexHome').hidden=true;
    $('#indexShelf').hidden=false;
    $('#shelfTitle').textContent=definition.label;
    $('#shelfDescription').textContent=definition.description;
    $('#shelfEntries').replaceChildren();
    entryButtons=entryButtons.filter(item=>item.button.isConnected);
    const children=records.map(entry=>{
      const item=document.createElement('div');
      const button=buttonFor(entry,'shelf-entry');
      button.textContent=entry.title;
      const detail=document.createElement('p');
      detail.textContent=entry.summary;
      item.append(button,detail);
      return item;
    });
    if (!children.length) {
      const empty=document.createElement('p');
      empty.textContent='No entries yet.';
      children.push(empty);
    }
    $('#shelfEntries').replaceChildren(...children);
    index.scrollTop=0;
    $('#indexBack').focus({preventScroll:true});
  }

  function renderArticle(entry) {
    $('#readTag').textContent=content.sections[entry.section].label;
    $('#readTitle').textContent=entry.title;
    $('#readMetadata').innerHTML=editorial.metadata(entry);
    reading.dataset.layout=entry.layout||'essay';
    $('#readBody').innerHTML=editorial.body(entry,entries,{embedded,prefix:'./',graph,updates:content.updates});
    $('#readProgress').hidden=embedded||(entry.blocks||[]).length<10;
    $('#shareAddress').hidden=true;
    $('#entryStatus').textContent='';
    syncSave();
    reading.scrollTop=0;
    for (const control of $('#readBody').querySelectorAll('[data-related]')) {
      control.onclick=()=>switchArticle(entriesById.get(control.dataset.related));
    }
    for (const control of $('#readBody').querySelectorAll('[data-related-place]')) {
      control.onclick=()=>goToBuilding(control.dataset.relatedPlace);
    }
    for(const control of $('#readBody').querySelectorAll('[data-anchor]')){
      control.onclick=event=>{
        event.preventDefault();
        const target=reading.querySelector('#'+control.dataset.anchor);
        target?.scrollIntoView({block:'start'});
      };
    }
    updateProgress();
  }

  function syncSave() {
    if(!open)return;
    const saved=store.has(open.id),button=$('#saveEntry');
    button.textContent=saved?'Remove from collection':'Save';
    button.setAttribute('aria-pressed',String(saved));
  }

  function updateProgress() {
    const bar=$('#readProgress');
    if(!bar.hidden)bar.value=100*reading.scrollTop/Math.max(1,reading.scrollHeight-reading.clientHeight);
  }

  function switchArticle(entry,write=true) {
    if(!entry||entry===open)return;
    if(write)router.write('read',entry.slug,{from:window.MidnightRouting.hashFor('read',open.slug)});
    open=entry;
    renderArticle(open);
    updatePreview();
    closeRead.focus({preventScroll:true});
  }

  function runWithHistory(fn) {
    fromHistory=true;
    try{return fn();}finally{fromHistory=false;}
  }

  function interrupt() {
    clearTimeout(transitionTimer);
    clearTimeout(flightTimer);
    animation?.cancel();
    launch.classList.remove('active','reverse');
    route=null;
    finishClose(false);
  }

  function goToBuilding(id) {
    const target=sites.get(id);
    if(!target)return;
    if(dialog===reading||transitioning)interrupt();
    else if(dialog)finishClose(false);
    // A related destination becomes a new place in browser history.
    visit(target);
    if(router.current().type!=='place')router.write('place',id);
  }

  function restoreRoute(next) {
    runWithHistory(()=>{
      if(next.type==='read'){
        const entry=entriesBySlug.get(next.key);
        if(!entry){unavailable();return;}
        if(dialog===reading&&!transitioning){switchArticle(entry,false);return;}
        if(transitioning||dialog||phase==='route')interrupt();
        // Initial shared URLs center the associated building before opening the reading room.
        if (initialRoute && !embedded) visit(sites.get(entry.chapter),true);
        openEntry(entry,indexOpen,true);
      }else if(next.type==='place'&&sites.has(next.key)){
        if(open&&dialog===reading&&!transitioning&&currentPlace()===next.key){
          closeDialog(false);
          return;
        }
        if(open||dialog||transitioning||phase==='route')interrupt();
        if(currentPlace()!==next.key||next.key!=='arrival')visit(sites.get(next.key),true);
      }else unavailable();
    });
  }

  function unavailable() {
    if(dialog||transitioning||phase==='route')interrupt();
    openDiscovery('search',searchOpen);
    browse.querySelector('[data-discovery-status]').textContent='This address is unavailable. Search the published collection for a related entry.';
    const notice=document.createElement('p');
    notice.className='discovery-notice';
    notice.textContent='This address is unavailable. Search the published collection.';
    browse.querySelector('[data-discovery-content]').prepend(notice);
  }

  function openDiscovery(mode,control) {
    if(transitioning||dialog===reading)return;
    if(dialog&&dialog!==browse)finishClose(false);
    if(phase==='route')returnToAvenue();
    showDialog(browse);
    dialogOrigin=control?.closest('#indexPanel')?indexOpen:control||searchOpen;
    discovery.open(mode);
  }

  function showDialog(panel) {
    dialog = panel;
    if (panel===index) { indexHome(); index.scrollTop=0; }
    panel.inert = false;
    panel.classList.add('open');
    lock(true);
    panel.querySelector('button').focus();
    indexOpen.setAttribute('aria-expanded', String(panel === index));
  }

  function finishClose(restore = true) {
    dialog?.classList.remove('open');
    if (dialog) dialog.inert = true;
    const previous = origin || dialogOrigin || (shelfTrigger?.classList.contains('chapter-shelf') ? shelfTrigger : indexOpen);
    if (open && !exterior.state.place && !station && lastPose && !reduceMotion.matches) {
      rejoin = {from:lastPose,started:performance.now()};
    }
    origin = open = dialog = frozenPose = hovered = focused = null;
    entryPath = launchEntry = entryControl = shelfTrigger = dialogOrigin = null;
    setPhase(station?'landmark':'avenue');
    transitioning = false;
    lock(false);
    indexOpen.setAttribute('aria-expanded', 'false');
    positionFacades(scenePose(performance.now()),width,height,chapters[active].id,true);
    updatePreview();
    const fallback = entryButtons.find(({button}) =>
      button.classList.contains('action') && button.dataset.read === previous.dataset.read)?.button;
    if(previous.dataset.find&&lastPose)positionFinds(positionFacades.projector(lastPose,width,height),width,height,chapters[active].id,true);
    const target = restore ? (previous.closest('[inert]')||previous.hidden ? fallback||indexOpen : previous) : indexOpen;
    target?.focus({preventScroll:true});
  }

  function playLaunch(button, entry, reverse) {
    const box = $('#launchFrame');
    clearTimeout(flightTimer);
    animation?.cancel();
    $('#launchMeta').textContent = entry.status || content.sections[entry.section].label;
    $('#launchName').textContent = entry.facadeTitle || entry.label || entry.title;
    const bounds = embedded ? root.getBoundingClientRect() : {left:0,top:0};
    const source = button.getBoundingClientRect();
    const rect = {left:source.left-bounds.left,top:source.top-bounds.top,width:source.width,height:source.height};
    launch.style.setProperty('--launch-rgb', rgb(entry.signal));
    launch.style.setProperty('--ox', Math.round(rect.left + rect.width/2) + 'px');
    launch.style.setProperty('--oy', Math.round(rect.top + rect.height/2) + 'px');
    launch.classList.remove('active', 'reverse');
    void launch.offsetWidth;
    launch.classList.toggle('reverse', reverse);
    launch.classList.add('active');
    const fromFacade = button.classList.contains('facade-entry');
    const left = clamp(rect.left, 8, width-24);
    const top = clamp(fromFacade ? rect.top : rect.top + rect.height/2 - 18, 8, height-28);
    const start = {
      left: left + 'px', top: top + 'px',
      width: Math.min(width-left-8, fromFacade ? rect.width : Math.max(140,rect.width+22)) + 'px',
      height: (fromFacade ? rect.height : 36) + 'px',
      transform: 'skewX(-12deg)', opacity: .58,
    };
    const fw = Math.min(560, width-32, Math.max(240, width*.46));
    const fh = Math.min(300, Math.max(180, height*.34));
    const end = { left: (width-fw)/2+'px', top: (height-fh)/2+'px',
      width: fw+'px', height: fh+'px', transform: 'skewX(0deg)', opacity: 1 };
    animation = box.animate(reverse ? [end,start] : [start,end], {
      duration: 660, easing: reverse ? 'cubic-bezier(.76,0,.84,.16)' : 'cubic-bezier(.16,.84,.24,1)',
      fill: 'forwards',
    });
    flightTimer = setTimeout(() => {
      launch.classList.remove('active', 'reverse');
      animation?.cancel();
      animation = null;
    }, 760);
  }

  function launchSource() {
    const display = entryButtons.find(({button,entry})=>entry===launchEntry && button.classList.contains('facade-entry'))?.button;
    return display?.closest('[data-visible]') ? display : entryControl || origin;
  }

  function openEntry(entry,button,instant=false) {
    if(!entry||transitioning||dialog===reading||phase==='route')return;
    const previousPlace=currentPlace();
    if(!fromHistory)router.write('read',entry.slug,{from:window.MidnightRouting.hashFor('place',previousPlace)});
    const fromIndex=dialog===index,fromBrowse=dialog===browse;
    if(fromIndex||fromBrowse){
      dialog.classList.remove('open');
      dialog.inert=true;
      indexOpen.setAttribute('aria-expanded','false');
      dialog=null;
    }
    origin=fromIndex?(shelfTrigger?.classList.contains('chapter-shelf')?shelfTrigger:indexOpen)
      :fromBrowse?(dialogOrigin||searchOpen):button;
    entryControl=fromIndex||fromBrowse?origin:button;
    launchEntry=entry;
    const start = lastPose || scenePose(performance.now());
    const site=editorialSite(entry);
    const onScreen = site?.screen && (entry.facade || button.classList.contains('facade-entry'));
    open = entry;
    rejoin = null;
    updatePreview();
    renderArticle(entry);
    frozenPose = start;
    if (reduceMotion.matches || instant) { setPhase('reading'); showDialog(reading);refreshStill();return; }
    transitioning = true;
    lock(true);
    const reveal = pose => {
      frozenPose = pose;
      if (reduceMotion.matches) {
        showDialog(reading);
        setPhase('reading');
        transitioning = false;
        return;
      }
      setPhase('opening');
      positionFacades(pose,width,height,entry.chapter,false,entry.chapter);
      playLaunch(launchSource(),entry,false);
      transitionTimer=setTimeout(()=>{
        showDialog(reading);
        setPhase('reading');
        transitioning=false;
      },520);
    };
    if (onScreen) {
      const dock = camera.overview(site,width<=700,true);
      const distance=Math.abs(start.e[2]-dock.e[2]);
      const plan=distance>46
        ? {...config.camera.defaultRoute,duration:Math.min(2500,1150+distance*6)}
        : config.camera.approach;
      entryPath = {site,start,plan,sample:globalThis.MidnightExteriorCamera.approach(camera,start,dock,plan),duration:plan.duration};
      setPhase('approach');
      runRoute(entryPath.sample,entryPath.duration,reveal);
    } else reveal(start);
  }

  function closeDialog(updateHistory=true) {
    if (transitioning || !dialog) return;
    const wasReading=dialog===reading;
    const finish=()=>{
      finishClose();
      if(wasReading&&updateHistory)router.leave(currentPlace());
    };
    if (!wasReading || reduceMotion.matches) { finish(); return; }
    transitioning = true;
    setPhase('closing');
    positionFacades(scenePose(performance.now()),width,height,launchEntry.chapter,false,launchEntry.chapter);
    playLaunch(launchSource(),launchEntry,true);
    reading.classList.remove('open');
    reading.inert = true;
    transitionTimer=setTimeout(()=>{
      if (!entryPath || reduceMotion.matches) { finish(); return; }
      setPhase('reversing');
      const path=entryPath;
      runRoute(t=>path.sample(1-t),path.duration,finish);
    },685);
  }

  indexOpen.onclick = () => {
    if (transitioning || dialog) return;
    if (phase==='route') returnToAvenue();
    showDialog(index);
  };
  $('#indexClose').onclick = closeDialog;
  closeRead.onclick=()=>closeDialog();
  $('#readEnd').onclick=()=>closeDialog();
  $('#discoveryClose').onclick=()=>closeDialog();
  $('#findClose').onclick=()=>closeDialog();
  $('#findView').onclick=()=>{
    const item=currentFind;
    if(item?.shot){finishClose(false);exterior.observe(item.shot);return;}
    if(!item?.view)return;
    const site=sites.get(item.chapter);
    finishClose(false);
    visit({...site,camera:{...site.camera,view:item.view}});
  };
  searchOpen.onclick=()=>openDiscovery('search',searchOpen);
  for(const button of root.querySelectorAll('[data-open-discovery]'))button.onclick=()=>openDiscovery(button.dataset.openDiscovery,button);
  reading.addEventListener('scroll',updateProgress,{passive:true});
  $('#saveEntry').onclick=()=>{
    if(!open)return;
    const now=store.toggle(open.id);
    $('#entryStatus').textContent=store.persistent()?(now?'Saved on this device.':'Removed from your collection.'):'Storage unavailable. This selection lasts for the tab.';
    syncSave();
  };
  $('#copyEntry').onclick=async()=>{
    if(!open)return;
    const address=window.MidnightRouting.shareLink(open,content);
    const copied=await window.MidnightCollections.copy(address,$('#shareAddress'));
    $('#entryStatus').textContent=copied
      ?(embedded||location.origin!==new URL(content.publicBase).origin?'Publishing link copied. It resolves after deployment.':'Link copied.')
      :'Select and copy the publishing link.';
  };
  for (const button of root.querySelectorAll('[data-shelf]')) {
    button.onclick=()=>button.dataset.shelf==='library'?openDiscovery('library',button):showShelf(button.dataset.shelf,button);
  }
  $('#indexBack').onclick=()=>{
    const returnTo=shelfTrigger;
    indexHome();
    (returnTo?.closest('#indexHome')?returnTo:$('#indexClose')).focus();
  };
  for (const button of root.querySelectorAll('[data-go]')) {
    button.addEventListener('click', () => go(Number(button.dataset.go)));
  }
  const pointerSurface = embedded?root:window;
  const blocked = target => target.closest?.('button,a,.copy,[role=dialog]');
  function siteAt(event) {
    if (exterior?.skipClick() || (exterior?.state.mode&&exterior.state.mode!=='place') || !lastPose || blocked(event.target) || dialog || transitioning || phase==='route') return null;
    const box = embedded ? root.getBoundingClientRect() : {left:0,top:0};
    return camera.pick(lastPose,width,height,event.clientX-box.left,event.clientY-box.top);
  }
  pointerSurface.addEventListener('click',event=>{
    if (event.defaultPrevented || event.detail===0) return;
    const site = siteAt(event);
    if (site) visit(site);
  });
  pointerSurface.addEventListener('keydown', event => {
    if(!dialog&&exterior.state.place&&event.key==='Escape'){event.preventDefault();exterior.exit();return;}
    if(event.key==='/'&&!event.ctrlKey&&!event.metaKey&&!event.altKey
       && !event.target.closest?.('input,textarea,select,[contenteditable]') && (dialog===index||!dialog)){
      event.preventDefault();openDiscovery('search',searchOpen);return;
    }
    if (transitioning) {
      if (['Escape','Tab','ArrowRight','ArrowLeft'].includes(event.key)) event.preventDefault();
      return;
    }
    if (dialog && event.key === 'Escape') { closeDialog(); return; }
    if (dialog && event.key === 'Tab') {
      const items = [...dialog.querySelectorAll('button,a[href],input,select,summary,[tabindex="0"]')].filter(item=>item.getClientRects().length);
      const from = items[event.shiftKey ? 0 : items.length-1];
      if (document.activeElement === from) {
        event.preventDefault();
        items[event.shiftKey ? items.length-1 : 0].focus();
      }
      return;
    }
    if (!dialog && !event.altKey && !event.ctrlKey && !event.metaKey
        && ['ArrowRight','ArrowLeft'].includes(event.key)) {
      event.preventDefault();
      go(active + (event.key === 'ArrowRight' ? 1 : -1));
    }
  });
  pointerSurface.addEventListener('pointermove',event=>{
    if (event.pointerType!=='mouse' || !width) return;
    const box = embedded?root.getBoundingClientRect():{left:0,top:0};
    mx=((event.clientX-box.left)/width-.5)*2;
    my=((event.clientY-box.top)/height-.5)*2;
    const hit=siteAt(event);
    if (activeLandmark!==hit) {
      activeLandmark=hit;
      root.toggleAttribute('data-building-hover',Boolean(hit && station!==hit));
      refreshStill();
    }
  },{passive:true});
  root.addEventListener('pointerleave',()=>{
    activeLandmark=null;
    root.removeAttribute('data-building-hover');
    refreshStill();
  });

  if (embedded) {
    new ResizeObserver(resize).observe(root);
    new IntersectionObserver(([entry])=>{visible = entry.isIntersecting;}).observe(root);
    window.MidnightScroll(root,{
      value:()=>goal,max:chapters.length-1,height:()=>height,active:()=>active,
      locked:()=>Boolean(dialog || transitioning),move:setTravel,
    });
  } else {
    addEventListener('resize',resize);
    addEventListener('scroll',sync,{passive:true});
    addEventListener('wheel',()=>{if(!open)waypoint=null;},{passive:true});
  }

  let cost=0;
  function loop(t) {
    const elapsed = last ? Math.min(40, t-last) : 16;
    last = t;
    const step = 1 - Math.pow(.86, elapsed/16);
    if (!frozenPose && !route) {
      travel = mix(travel, goal, step);
      px = mix(px, mx, step*.6);
      py = mix(py, my, step*.6);
    }
    const layerMoving=route || transitioning || !dialog;
    const interval=renderer.software?160:exterior.state.mode==='window'?50:embedded||width<700||cost>13?30:15;
    if (visible&&!document.hidden&&layerMoving&&t-lastDraw>interval) {
      const started=performance.now();
      render(t);
      cost=mix(cost,performance.now()-started,.1);
      lastDraw=t;
      if(!route&&!dialog&&!transitioning)tuneResolution(t);
    }
    if(!visible||document.hidden||dialog||route){sampleStart=0;sampleFrames=0;}
    frame = requestAnimationFrame(loop);
  }
  reduceMotion.addEventListener('change', () => {
    cancelAnimationFrame(frame);
    if (reduceMotion.matches) {
      exterior.settle();rejoin = null;
      if (!open) travel = goal;
      if (route) {
        const finish=route.complete, end=route.sample(1);
        route=null;
        finish(end);
      }
      if (!embedded) sync();
      refreshStill();
    }
    else { last = 0; frame = requestAnimationFrame(loop); }
  });
  setPhase('avenue');
  showChapter();
  resize();
  ready=true;
  if(!embedded&&!location.hash)router.write('place','arrival',{replace:true});
  router.initial();
  initialRoute=false;
  if (!reduceMotion.matches) frame = requestAnimationFrame(loop);
};
