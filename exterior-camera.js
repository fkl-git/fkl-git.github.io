/* Camera paths can be sampled in either direction. Detours use a clear flight level. */
(() => {
  const city=globalThis.MidnightCity,net=globalThis.MidnightNetwork;
  const pose=(e,target,fov=55)=>({e,target,z:e[2],fov});
  function obstruction(p,pad=.65){
    return city.landmarks.concat(city.blocks||[]).some(s=>Math.abs(s.x-p[0])<s.bounds.w/2+pad&&Math.abs(s.z-p[2])<s.bounds.d/2+pad&&p[1]<s.bounds.h+pad)
      ||city.bridges.some(b=>Math.abs(p[0])<14.3&&Math.abs(p[2]-b.z)<1.45&&Math.abs(p[1]-b.y)<1.3);
  }
  function approach(camera,a,b,style={}){
    const base=camera.trajectory(a,b,style);
    const steps=Math.max(64,Math.ceil(Math.hypot(...a.e.map((v,i)=>v-b.e[i]))*4));
    let clear=true;
    for(let i=0;i<=steps;i++)if(obstruction(base(i/steps).e,1.25)){clear=false;break;}
    if(clear)return base;
    const flight=Math.max(76,a.e[1],b.e[1]);
    const upper=p=>pose([p.e[0],flight,p.e[2]],p.target.map((n,i)=>i===1?n+flight-p.e[1]:n),p.fov);
    const up=upper(a),down=upper(b);
    const paths=[camera.trajectory(a,up),camera.trajectory(up,down),camera.trajectory(down,b)];
    return u=>u<.26?paths[0](u/.26):u>.74?paths[2]((u-.74)/.26):paths[1]((u-.26)/.48);
  }
  function view(id,mobile){
    const v=city.views.find(v=>v.id===id);
    return pose(v.eye,v.aim,mobile?67:55);
  }
  function model(site,yaw,lift,zoom,mobile){
    const h=site.bounds.h,r=(Math.max(site.bounds.w,site.bounds.d)*.85+h*.95)*zoom;
    const angle=yaw*Math.PI/180;
    return pose([site.x+Math.sin(angle)*r,h*lift,site.z+Math.cos(angle)*r],[site.x,h*.5,site.z],mobile?67:54);
  }
  function ridePath(camera,start,end,from,to){
    const legs=net.itinerary(from,to);
    const parts=[];let prior=start,duration=0,world=city.clock.time(performance.now());
    function add(ms,sample){parts.push({ms,sample,start:duration});duration+=ms;}
    function following(line,clock){
      const d=line.schedule(clock).d,p=line.path.sample(d-12),q=line.path.sample(d+7);
      // Above the rear carriage with a forward sightline along the current rail.
      let y=line.height+6.9;
      if(Math.abs(p.x)<15)for(const bridge of city.bridges)y=Math.max(y,line.height+6.9+(bridge.y+2.7-line.height-6.9)*Math.exp(-((p.z-bridge.z)**2)/50));
      return pose([p.x,y,p.z],[q.x,line.height+1.1,q.z],62);
    }
    for(const leg of legs){
      const {line,from:a,to:b}=leg;
      const clock0=a.at+.25,sec=net.wrap(b.at-a.at,line.period)+line.dwell*.6;
      const entry=following(line,clock0);
      const offsets=Array.from({length:line.trains},(_,n)=>n*line.period/line.trains);
      const train=offsets.reduce((best,offset)=>net.wrap(clock0-world-offset,line.period)<net.wrap(clock0-world-best,line.period)?offset:best,0);
      const before=world,wait=net.wrap(clock0-world-train,line.period),board=before+wait;
      const approachStation=approach(camera,prior,entry,{lift:3});
      add(1500,(u,t)=>{city.clock.set(t,before+wait*u);return approachStation(u);});
      add(Math.max(1500,sec*210),(u,t)=>{
        const clock=clock0+sec*u;city.clock.set(t,board+sec*u);
        city.state.ride={line:line.id,clock};
        return following(line,clock);
      });
      prior=following(line,clock0+sec);world=board+sec;
    }
    add(1150,approach(camera,prior,end,{lift:2}));
    return {duration,sample:(u,t=performance.now())=>{
      city.state.ride=null;
      const time=u*duration,p=parts.find(s=>time<s.start+s.ms)||parts.at(-1);
      return p.sample(Math.max(0,Math.min(1,(time-p.start)/p.ms)),t);
    },label:legs.map(l=>l.line.id).join(' / ')};
  }
  globalThis.MidnightExteriorCamera={pose,view,model,obstruction,approach,ridePath};
})();
