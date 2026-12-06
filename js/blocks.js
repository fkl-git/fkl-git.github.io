/* Buildable parcels are generated once. Collision checks, drawing and atlas use these records. */
(() => {
  const city=globalThis.MidnightCity,net=globalThis.MidnightNetwork;
  let seed=93821;
  const noise=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const points=city.views.map(v=>v.eye).concat(city.landmarks.flatMap(s=>
    [s.camera.view,s.camera.approach].map(v=>[v.x,v.y,s.z+v.distance])));
  const blocks=[];
  function overlaps(x,z,w,d,p,pad=0){
    return Math.abs(x-p.x)<(w+p.bounds.w)/2+pad && Math.abs(z-p.z)<(d+p.bounds.d)/2+pad;
  }
  for(const row of [-72,-56,-46,-29,-18,17,24,61,75]){
    for(let z=7;z>=-249;z-=11.7){
      const x=row+(noise()-.5)*3.5,Z=z+(noise()-.5)*2.5,outer=Math.abs(row)>39;
      const w=5+noise()*(outer?5:3),d=5+noise()*3.7;
      if(x+w/2>city.river.west-1&&x-w/2<city.river.east+1)continue;
      if(city.landmarks.some(s=>overlaps(x,Z,w,d,s,2.2))||blocks.some(s=>overlaps(x,Z,w,d,s,.65)))continue;
      if(points.some(p=>Math.abs(p[0]-x)<w/2+2.4&&Math.abs(p[2]-Z)<d/2+2.4))continue;
      if(city.roads.xs.some(v=>Math.abs(v-x)<w/2+city.roads.halfWidth+.35)||city.roads.zs.some(v=>Math.abs(v-Z)<d/2+city.roads.halfWidth+.35))continue;
      if(net.lines.some(l=>{const p=l.path.sample(l.path.nearest(x,Z));
        return Math.abs(p.x-x)<w/2+3&&Math.abs(p.z-Z)<d/2+3;}))continue;
      const h=outer?24+noise()*34:9+noise()*21;
      blocks.push({x,z:Z,bounds:{w,h,d},kind:Math.floor(noise()*4),detail:!outer});
    }
  }
  city.blocks=blocks;
})();
