/* Reusable lettering panels, painted onto the projected face of a real mesh. */
globalThis.MidnightStationGraphics=function(canvas,city,net,entries,projector){
  const ctx=canvas.getContext('2d'),edition=city.editions.find(e=>e.id===city.activeEdition);
  const entriesById=new Map(entries.map(e=>[e.id,e])),surfaces=[];
  for(const l of net.lines)for(const s of l.stops){
    const p=l.path.sample(s.d),right=[Math.cos(p.yaw),-Math.sin(p.yaw)];
    const center=[p.x+right[0]*2.62,l.height+2.46,p.z+right[1]*2.62];
    surfaces.push({center,angle:p.yaw,width:5.5,height:.94,id:l.id,
      title:city.site(s.id).label,detail:l.stops[(l.stops.indexOf(s)+1)%l.stops.length].id,
      station:s,line:l});
  }
  const gallery=city.site(edition.installation);
  surfaces.push({center:[gallery.x,gallery.bounds.h*.90,gallery.z+7.19],angle:Math.PI/2,
    width:14.8,height:1.72,title:edition.title,detail:edition.period,id:'',exhibition:true});
  function obstructed(eye,center){
    const distance=Math.hypot(...eye.map((v,i)=>v-center[i]));
    for(let t=.12;t<1-.65/distance;t+=Math.max(.035,3/distance)){
      const x=eye[0]+(center[0]-eye[0])*t,y=eye[1]+(center[1]-eye[1])*t,z=eye[2]+(center[2]-eye[2])*t;
      if(city.blocks.some(s=>Math.abs(x-s.x)<s.bounds.w/2&&Math.abs(z-s.z)<s.bounds.d/2&&y<s.bounds.h))return true;
      if(city.landmarks.some(s=>Math.abs(x-s.x)<s.bounds.w/2&&Math.abs(z-s.z)<s.bounds.d/2&&y<s.bounds.h))return true;
    }
    return false;
  }
  let W=0,H=0;
  return function draw(t,pose,w,h){
    if(w!==W||h!==H){canvas.width=W=w;canvas.height=H=h;}
    ctx.clearRect(0,0,w,h);
    if(city.state.model)return;
    const project=projector(pose,w,h);
    for(const s of surfaces){
      const [x,y,z]=s.center;
      if(Math.hypot(x-pose.e[0],z-pose.e[2])>(s.exhibition?85:45))continue;
      const dx=Math.sin(s.angle)*s.width/2,dz=Math.cos(s.angle)*s.width/2;
      let a=project([x-dx,y+s.height/2,z-dz]),b=project([x+dx,y+s.height/2,z+dz]),c=project([x-dx,y-s.height/2,z-dz]);
      if(!a||!b||!c||Math.abs(b[0]-a[0])<13||obstructed(pose.e,s.center))continue;
      if(b[0]<a[0]){const temp=a;a=b;b=temp;c=project([x+dx,y-s.height/2,z+dz]);if(!c)continue;}
      ctx.save();
      ctx.setTransform((b[0]-a[0])/440,(b[1]-a[1])/440,(c[0]-a[0])/85,(c[1]-a[1])/85,a[0],a[1]);
      ctx.beginPath();ctx.rect(0,0,440,85);ctx.clip();
      ctx.fillStyle=s.exhibition?'#c5c9c7':'#11202a';ctx.fillRect(0,0,440,85);
      ctx.fillStyle=s.exhibition?'#1a2833':'#d2e3e5';
      if(s.exhibition){
        ctx.font='15px monospace';ctx.fillText('MIDNIGHT EDITIONS',12,22);
        ctx.font='italic 38px Georgia';ctx.fillText(s.title,10,63);
        ctx.fillRect(309,15,116,1);
        for(let i=0;i<13;i++)ctx.fillRect(320+i*7,31+8*Math.sin(i*.65+t*.00029),2,33);
      }else{
        ctx.font='bold 45px sans-serif';ctx.fillText(s.id,9,53);ctx.fillRect(53,12,2,60);
        ctx.font='bold 29px sans-serif';ctx.fillText(s.title,70,40);
        const pick=edition.features[s.station.id]?.[0];
        ctx.font='16px monospace';ctx.fillText((pick&&Math.floor(t/8000)%2)?entriesById.get(pick)?.label||s.title:'Next · '+city.site(s.detail).label,70,67);
      }
      ctx.restore();
    }
  };
};
