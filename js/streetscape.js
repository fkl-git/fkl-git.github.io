/* Exterior fabric. Only animated components enter the per-frame mesh. */
globalThis.MidnightStreetscape=function({block,beam,front,quad,capture,append,startLandmark,endLandmark},city,net,ambience){
  const stone=[.21,.25,.29],steel=[.12,.17,.23],black=[.042,.062,.092],glass=[.09,.16,.22],
    light=[.60,.73,.80],warm=[.81,.67,.45],red=[.86,.19,.15],green=[.29,.72,.64];
  const edition=city.editions.find(e=>e.id===city.activeEdition);
  const {river,roads}=city;
  function girder(a,b,w=.18,d=w,col=steel,m=1){beam(a,b,w,d,col,m);}
  function along(a,b,width,height,col,m=1){
    block((a[0]+b[0])/2,a[1],(a[2]+b[2])/2,width,height,
      Math.hypot(a[0]-b[0],a[2]-b[2])+.02,col,m,Math.atan2(b[0]-a[0],b[2]-a[2]));
  }
  // Revetments, bollards, landing stairs and a low promenade beside the water.
  for(const x of [river.west,river.east]){
    block(x,.16,-116,1.0,.8,260,stone,1);
    for(let z=-239;z<14;z+=7){
      block(x,1,z,.12,1.5,.12,steel,1);
      if(z%3===0)block(x,1.78,z,.19,.09,.19,warm,2);
    }
    block(x,1.38,-116,.07,.07,260,steel,1);
  }
  for(let k=0;k<6;k++)block(river.west-1-k*.54,.17+k*.24,-42,.58,.32,22,stone,1);
  for(const x of roads.xs)for(const side of [-1,1]){
    block(x+side*roads.halfWidth,.036,-124,.09,.03,224,stone,1);
    for(let z=-225;z<-20;z+=8)block(x+side*.17,.038,z,.065,.025,2.1,light,1);
  }
  for(const z of roads.zs){
    for(const [a,b] of [[-43,river.west],[river.east,65]]){
      for(const side of [-1,1])block((a+b)/2,.035,z+side*roads.halfWidth,b-a,.04,.10,stone,1);
    }
    block((river.west+river.east)/2,.06,z,river.east-river.west,.36,roads.halfWidth*2,steel,1);
    for(const side of [-1,1]){
      const edge=z+side*(roads.halfWidth+.18);
      for(let x=river.west;x<river.east;x+=3.5){
        girder([x,.3,edge],[x+1.75,2.5,edge],.17);
        girder([x+1.75,2.5,edge],[x+3.5,.3,edge],.17);
      }
      block(40.5,2.5,edge,21,.10,.10,light,2);
    }
  }
  for(const [x,z] of net.junctions){
    for(let k=-3;k<=3;k++){
      block(x+k*.8,.092,z+4.2,.44,.024,1.15,light,1);
      block(x-4.2,.092,z+k*.8,1.15,.024,.44,light,1);
    }
    for(const [dx,dz] of [[-4,4],[4,4],[4,-4],[-4,-4]]){
      block(x+dx,1.8,z+dz,.13,3.6,.13,steel,1);
      block(x+dx,3.6,z+dz,.42,.72,.44,black,1);
    }
  }
  function steps(a,b,width,count){
    const yaw=Math.atan2(b[0]-a[0],b[2]-a[2]);
    const depth=Math.hypot(a[0]-b[0],a[2]-b[2])/count;
    for(let k=0;k<count;k++){
      const u=(k+.5)/count;
      block(a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,a[2]+(b[2]-a[2])*u,width,.19,depth+.04,stone,1,yaw);
    }
    for(const side of [-1,1]){
      const dx=side*width*.47*Math.cos(yaw),dz=-side*width*.47*Math.sin(yaw);
      girder([a[0]+dx,a[1]+.83,a[2]+dz],[b[0]+dx,b[1]+.83,b[2]+dz],.065,.075,light);
    }
  }
  function platformPoint(line,d,offset,y){
    const p=line.path.sample(d);
    return [p.x+Math.cos(p.yaw)*offset,y,p.z-Math.sin(p.yaw)*offset];
  }
  for(const line of net.lines){
    for(const s of line.path.spans){
      const {a,b,yaw}=s,off=[Math.cos(yaw),-Math.sin(yaw)];
      for(const [offset,width,height,y,col] of [[0,2.6,.36,-.4,steel],[-.53,.10,.12,-.055,light],[.53,.10,.12,-.055,light],[-1.23,.09,.18,-.13,line.color]]){
        along([a[0]+off[0]*offset,line.height+y,a[1]+off[1]*offset],[b[0]+off[0]*offset,line.height+y,b[1]+off[1]*offset],width,height,col);
      }
    }
    for(let d=0;d<line.path.total;d+=10){
      const p=line.path.sample(d);
      if(!net.junctions.some(([x,z])=>Math.abs(x-p.x)<4&&Math.abs(z-p.z)<4))
        block(p.x,line.height/2-.35,p.z,.56,line.height-.7,.7,steel,1);
    }
    for(const s of line.stops){
      for(let k=-12;k<12;k+=3){
        for(const [x,y,w,h,col] of [[2.62,.12,2.38,.32,stone],[1.52,.315,.10,.022,warm]]){
          const start=platformPoint(line,s.d+k,x,line.height+y),end=platformPoint(line,s.d+k+3,x,line.height+y);
          along(start,end,w,h,col,col===warm?2:1);
        }
        if(k>=-9 && k<9){
          const start=platformPoint(line,s.d+k,2.62,line.height+3.23),end=platformPoint(line,s.d+k+3,2.62,line.height+3.23);
          along(start,end,2.6,.17,steel);
          if(k%6===0)block(start[0],line.height+1.75,start[2],.13,2.9,.13,stone,1);
        }
      }
      if(s.id==='station'){
        const top=platformPoint(line,s.d-9,2.80,13.65),foot=platformPoint(line,s.d+9,2.80,line.height+.32);
        steps(top,foot,1.25,32);
        const hub=city.site('station');
        const landing=[hub.x+2,13.65,hub.z];
        along(top,landing,2.05,.29,stone);
        for(const dz of [-.75,.75])girder([top[0],14.6,top[2]+dz],[landing[0],14.6,landing[2]+dz],.085,.085,light);
        block(landing[0],7,landing[2],1.45,13.5,1.35,glass,1);
      }
    }
  }
  // The harbor viaduct has a shallow tied arch at each bank crossing.
  const harborLine=net.lines.find(l=>l.stops.some(s=>s.id==='gallery'));
  for(const z of [harborLine.points[0][1],harborLine.points[2][1]]){
    for(const edge of [-1.65,1.65])for(let i=0;i<10;i++){
      const arc=k=>[river.west+(river.east-river.west)*k/10,harborLine.height-.23+2.85*Math.sin(k*Math.PI/10),z+edge];
      girder(arc(i),arc(i+1),.16,.18,stone);
      if(i%2)girder(arc(i),[arc(i)[0],harborLine.height-.24,z+edge],.075,.07,light);
    }
  }
  // Distinct forms reuse the existing architectural mesh builder and physical screen mounts.
  for(const s of city.wings){
    const start=startLandmark();
    const {x,z,form,bounds:{w,d,h}}=s;
    const box=(dx,y,dz,W,H,D,c=stone,m=1,angle=0,tilt=0)=>block(x+dx,y,z+dz,W,H,D,c,m,angle,tilt);
    const bar=(a,b,width,col=stone)=>girder([x+a[0],a[1],z+a[2]],[x+b[0],b[1],z+b[2]],width,width,col);
    if(form==='lantern'){
      for(const side of [-1,1])box(side*5.55,8,0,1.1,16,10);
      for(let k=0;k<5;k++){
        box(0,3.7+k*3.1,-.45,w-.9,2.75,d-1.4,glass);
        box(0,5.1+k*3.1,0,w,.30,d,stone);
        box(0,4.4+k*3.1,3.9,w-1,.15,.08,warm,2);
      }
      for(let k=-4;k<=4;k++)box(k*1.07,10,4.85,.13,15.7,.44,stone);
    }else if(form==='gallery'){
      box(0,1.3,0,w,2.6,d);box(0,5.4,-1,w-1,6,d-2,glass);
      for(let k=-2;k<=2;k++){
        box(k*3.6,10.4,0,3.75,.45,d,light,1,0,.29);
        box(k*3.6-1.65,9.65,0,.15,1.4,d,glass);
      }
    }else if(form==='needle'){
      for(const side of [-1,1]){
        box(side*2,h*.42,0,1.65,h*.84,4,stone);
        box(side*2.82,h*.42,1.5,.065,h*.82,.08,light,2);
      }
      for(const [y,W,D] of [[36,7,6],[40,10,9],[44,8,7]]){
        box(0,y,0,W,1,D);box(0,y+1,0,W-.7,1.25,D-.65,glass);
      }
      box(0,47,0,.20,10,.20,light,2);box(0,21,2.15,.76,42,.16,black);
    }else{
      box(0,4,0,w,1.2,d);
      for(let k=-3;k<=3;k++){
        const dx=k*2.1;
        bar([dx,4,-4],[dx,11,0],.32);bar([dx,11,0],[dx,7,4.3],.32);
        box(dx,5.35,4.3,.21,3.15,.21,steel);
      }
      box(0,10.95,0,w,.15,1.1,light,2);box(0,6.8,4.1,w,.16,1.2,steel);
      bar([5,5.2,0],[8,8,-3],1.0,stone);
    }
    // Recessed public entrance and apron reserved for the interior round.
    box(0,1.3,d/2+.06,2.6,2.6,.17,black);box(0,2.72,d/2+.46,3.5,.15,.95,light);
    endLandmark(s,start);
  }
  for(const s of city.landmarks.slice(0,4)){
    const start=startLandmark();
    const {x,z,bounds,color}=s,w=bounds.w;
    if(s.form==='terraces')for(const sign of [-1,1]){
      girder([x+sign*(w*.5+1),.2,z+5],[x+sign*w*.36,19,z+4.7],.79,.9,stone);
      block(x+sign*(w*.5+1),1.5,z+5.1,.22,2.6,.12,warm,2);
    }
    if(s.form==='split')for(let i=0;i<9;i++)block(x-w*.48,5+i*2,z+4.6,.75,1.54,.32,i%3?stone:color,i%3?1:2);
    if(s.form==='cantilever')for(let i=0;i<5;i++){
      girder([x-3.8,1+i*4,z+4.15],[x+3.8,5+i*4,z+4.15],.19);
      girder([x+3.8,1+i*4,z+4.15],[x-3.8,5+i*4,z+4.15],.19);
    }
    if(s.form==='spire'){
      for(let i=0;i<5;i++)block(x,1.2-i*.22,z+5.2+i*.57,w+2+i*.7,.34,.64,stone);
      for(const side of [-1,1])for(let flute=0;flute<3;flute++){
        const dx=side*(1.65+flute*.56),top=34-flute*1.6;
        block(x+dx,top/2,z+4.52,.28,top,.34,stone,1);
        block(x+dx,top/2+1,z+4.71,.046,top-3,.027,flute===0?warm:light,2);
      }
    }
    const frontZ=z+s.bounds.d/2;
    for(const sign of [-1,1]){
      block(x+sign*w*.28,2.1,frontZ+.11,w*.29,2.7,.16,glass,1);
      for(let k=-1;k<=1;k++)block(x+sign*w*.28+k*w*.09,2.0,frontZ+.21,.08,2.4,.04,stone,1);
      block(x+sign*w*.28,3.42,frontZ+.49,w*.33,.095,.91,stone,1);
      block(x+sign*w*.28,3.34,frontZ+.55,w*.30,.035,.10,warm,2);
    }
    endLandmark(s,start);
  }
  const installation=city.site(edition.installation),installationStart=startLandmark();
  const sill=installation.bounds.h*.90,frontEdge=installation.z+7;
  block(installation.x,sill,frontEdge,15,1.8,.34,steel,1);
  for(const sign of [-1,1])girder([installation.x+sign*7,sill-.8,frontEdge],[installation.x+sign*7,4,frontEdge],.17,.24,stone);

  for(let k=0;k<edition.pylons;k++){
    const x=installation.x-8+k*16/Math.max(1,edition.pylons-1),z=installation.z+7;
    const h=4+3*Math.sin(k*Math.PI/(edition.pylons-1));
    block(x,h/2,z,.30,h,.68,light,1);block(x+.17,h/2,z+.3,.055,h,.07,edition.color,2);
    girder([x,h,z],[x+.7,h+.7,z-2],.15,.15,stone);
  }
  endLandmark(installation,installationStart);
  const lamp=capture(()=>block(0,0,0,.25,.18,.46,green,2)),stop=capture(()=>block(0,0,0,.25,.17,.46,red,2));
  const vessel=capture(()=>{block(0,.2,0,1.8,.65,5.7,steel);block(0,.8,-.7,1.48,.85,2.1,glass);
    block(0,1,.42,1.16,.25,.03,warm,2);});
  const cabin=capture(()=>{block(0,0,0,1.18,1.6,1.25,steel);block(0,.2,.64,.92,.65,.04,light,2);});
  const panel=capture(()=>{block(0,0,0,.66,3.2,.34,steel);block(0,0,.18,.065,3.1,.03,light,2);});
  const wing=capture(()=>{block(0,0,0,.47,.38,2.8,stone);block(0,0,-.2,3.8,.1,.64,steel);block(-1.9,0,-.2,.12,.10,.12,red,2);block(1.9,0,-.2,.12,.10,.12,light,2);});
  return (out,time,pose,dense)=>{
    const near=(x,z,r)=>Math.hypot(x-pose.e[0],z-pose.e[2])<r;
    const phase=Math.floor(time/roads.phase)%4;
    for(const [x,z] of net.junctions)if(near(x,z,dense?68:40))for(const [direction,[dx,dz]] of [[-4,4],[4,4],[4,-4],[-4,-4]].entries()){
      append(out,phase===direction&&time%roads.phase<roads.phase-.8?lamp:stop,x+dx,3.64,z+dz,Math.PI/2*direction);
    }
    const vz=-111+105*Math.sin(time*.017);
    if(near(40,vz,105))append(out,vessel,40,.1,vz,Math.cos(time*.017)>0?0:Math.PI);
    const tower=city.site('observation');
    if(near(tower.x,tower.z,100))append(out,cabin,tower.x,20+17*Math.sin(time*.12),tower.z+2.7,0);
    append(out,wing,65*Math.sin(time*.014),55+Math.sin(time*.04),-115+85*Math.cos(time*.014),Math.atan2(65*Math.cos(time*.014),-85*Math.sin(time*.014)));
    for(const s of city.landmarks.filter(s=>s.screen)){
      if(!near(s.x,s.z,68))continue;
      const amount=city.state.shutters?.[s.chapter]||0;
      if(city.state.related.includes(s.chapter))append(out,lamp,s.x,s.screen.y+s.screen.h*.65,s.z+s.screen.front+.18,0);
      for(const side of [-1,1])append(out,panel,s.x+side*(s.screen.w*.53+.8*amount),s.screen.y,
        s.z+s.screen.front+.22,side*amount*(s.form==='terraces'?1.05:.58));
      if(s.form==='split'||s.form==='gallery')for(const side of [-1,1]){
        append(out,panel,s.x+side*(.41+1.12*amount),1.68+(s.form==='gallery'?amount:0),s.z+s.bounds.d/2+.20,0);
      }
    }
  };
};
