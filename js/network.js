/* A distance table for each filleted railway loop. Stations and carriages sample the same table. */
(() => {
  const wrap=(v,n)=>(v%n+n)%n;
  const mix=(a,b,t)=>a+(b-a)*t;
  const length=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  function alignment(points,radius){
    const nodes=[];
    points.forEach((p,i)=>{
      const prev=points[wrap(i-1,points.length)],next=points[(i+1)%points.length];
      const towards=q=>p.map((v,j)=>v+(q[j]-v)*Math.min(radius/length(p,q),.45));
      const a=towards(prev),b=towards(next);
      for(let k=0;k<=10;k++){
        const u=k/10;
        nodes.push(p.map((v,j)=>(1-u)**2*a[j]+2*u*(1-u)*v+u*u*b[j]));
      }
    });
    const spans=[];let total=0;
    nodes.forEach((a,i)=>{const b=nodes[(i+1)%nodes.length],size=length(a,b);
      spans.push({a,b,start:total,size,yaw:Math.atan2(b[0]-a[0],b[1]-a[1])});total+=size;});
    function sample(d){
      d=wrap(d,total);
      let lo=0,hi=spans.length-1;
      while(lo<hi){const mid=(lo+hi+1)>>1;if(spans[mid].start<=d)lo=mid;else hi=mid-1;}
      const s=spans[lo],u=(d-s.start)/s.size;
      return {x:mix(s.a[0],s.b[0],u),z:mix(s.a[1],s.b[1],u),yaw:s.yaw};
    }
    function nearest(x,z){
      let dist=Infinity,at=0;
      for(const s of spans){
        const u=Math.max(0,Math.min(1,((x-s.a[0])*(s.b[0]-s.a[0])+(z-s.a[1])*(s.b[1]-s.a[1]))/s.size**2));
        const gap=Math.hypot(x-mix(s.a[0],s.b[0],u),z-mix(s.a[1],s.b[1],u));
        if(gap<dist){dist=gap;at=s.start+s.size*u;}
      }
      return at;
    }
    return {nodes,spans,total,sample,nearest};
  }
  function service(spec){
    const path=alignment(spec.points,spec.radius);
    const stops=spec.stops.map(([id,x,z])=>({id,d:path.nearest(x,z)})).sort((a,b)=>a.d-b.d);
    let period=0;
    stops.forEach((s,i)=>{
      s.length=wrap(stops[(i+1)%stops.length].d-s.d,path.total);
      s.travel=s.length/spec.speed+2;s.at=period;period+=s.travel+spec.dwell;
    });
    function schedule(time){
      const tick=wrap(time,period),s=stops.findLast(v=>v.at<=tick)||stops[0];
      const local=tick-s.at,u=Math.max(0,(local-spec.dwell)/s.travel);
      // Short acceleration ramps with constant cruising speed between them.
      const r=.18,progress=(u<r?u*u/(2*r):u>1-r?(1-r)-(1-u)**2/(2*r):u-r/2)/(1-r);
      const doors=local<spec.dwell?Math.max(0,Math.min(1,local*2,(spec.dwell-local)*2)):0;
      return {d:s.d+progress*s.length,stop:s.id,doors};
    }
    return {...spec,path,stops,period,schedule};
  }
  const city=globalThis.MidnightCity;
  const lines=city.lines.map(service);
  function itinerary(from,to){
    if(from===to)return [];
    const leg=(l,a,b)=>({line:l,from:l.stops.find(s=>s.id===a),to:l.stops.find(s=>s.id===b)});
    const serve=id=>lines.filter(l=>l.stops.some(s=>s.id===id));
    const common=serve(from).find(l=>serve(to).includes(l));
    if(common)return [leg(common,from,to)];
    for(const a of serve(from))for(const b of serve(to)){
      const hub=a.stops.find(s=>b.stops.some(q=>q.id===s.id));
      if(hub)return [leg(a,from,hub.id),leg(b,hub.id,to)];
    }
    return [];
  }
  const junctions=city.roads.xs.flatMap(x=>city.roads.zs.map(z=>[x,z]));
  const circuits=[];
  const {xs,zs,lane,phase}=city.roads;
  for(let i=1;i<xs.length;i++)for(let j=1;j<zs.length;j++){
    const x=xs[i-1],X=xs[i],z=zs[j-1],Z=zs[j];
    const path=alignment([[x+lane,z-lane],[X-lane,z-lane],[X-lane,Z+lane],[x+lane,Z+lane]],2);
    const corners=[[x,z],[X,z],[X,Z],[x,Z]].map(([a,b])=>path.nearest(a,b));
    circuits.push({path,corners});
  }
  function traffic(circuit,time,offset){
    // One direction releases per signal phase; platoons have staggered departures.
    const tick=wrap(time-offset,4*phase),side=Math.floor(tick/phase);
    const u=Math.min(1,Math.max(0,(tick%phase-.4)/(phase-1.8)));
    const corner=circuit.corners[side],d=corner-4.4,span=wrap(circuit.corners[(side+1)%4]-corner,circuit.path.total);
    return circuit.path.sample(d+span*(u*u*(3-2*u))-offset*2.8);
  }
  globalThis.MidnightNetwork={wrap,alignment,lines,itinerary,junctions,circuits,traffic};
})();
