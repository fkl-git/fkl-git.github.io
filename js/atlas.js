/* Overhead projection from the exact world-space positions used by the city. */
(() => {
  const viewport={width:420,height:360};
  const project=(x,z)=>[151+x*3.05,19+(13-z)*1.26];
  function mount(container,config,data,graph,pose,visit) {
    const e=MidnightEditorial.escape;
    const map=container.querySelector('[data-map]');
    const city=globalThis.MidnightCity,net=globalThis.MidnightNetwork;
    const path=pts=>pts.map(([x,z],i)=>(i?'L':'M')+project(x,z).join(' ')).join(' ');
    const {xs,zs}=city.roads,river=city.river;
    const water='<path class="atlas-water" d="'+path([[river.west,river.south],[river.east,river.south],[river.east,river.north],[river.west,river.north]])+'Z"/>';
    const roads=[...xs.map(x=>[[x,zs[0]],[x,zs.at(-1)]]),...zs.map(z=>[[-43,z],[65,z]])].map(p=>'<path class="atlas-cross" d="'+path(p)+'"/>').join('');
    const rail=net.lines.map(l=>'<path class="atlas-rail" style="stroke:rgb('+l.color.map(n=>n*255).join(',')+')" d="'+path(l.path.nodes)+'Z"/>'+
      l.stops.map(s=>{const v=l.path.sample(s.d),[x,y]=project(v.x,v.z);return '<circle class="atlas-stop" cx="'+x+'" cy="'+y+'" r="2.5"/>';}).join('')).join('');
    const silhouettes=config.landmarks.map(s=>{
      const [x,y]=project(s.x,s.z),w=s.bounds.w*3.05,d=s.bounds.d*1.26;
      const color='rgb('+s.color.map(v=>Math.round(v*255)).join(',')+')';
      const inset=s.form==='split'?w*.15:w*.26;
      return '<g class="map-house" style="--map-ink:'+color+'"><rect x="'+(x-w/2)+'" y="'+(y-d/2)+'" width="'+w+
        '" height="'+d+'"/><path d="M'+(x-inset)+' '+(y-d*.21)+' H'+(x+inset)+' V'+(y+d*.21)+' H'+(x-inset)+' Z"/></g>';
    }).join('');
    const route=graph.edges.map(edge=>{
      const [a,b]=edge.places.map(id=>config.landmarks.find(s=>s.chapter===id));
      if(!a||!b)return '';
      const p=project(a.x,a.z),q=project(b.x,b.z);
      return '<path d="M'+p.join(' ')+' Q'+(a.x+b.x>0?348:103)+' '+((p[1]+q[1])/2)+' '+q.join(' ')+'" class="atlas-relation"/>';
    }).join('');
    const blocks=city.blocks.map(s=>{
      const [x,y]=project(s.x-s.bounds.w/2,s.z+s.bounds.d/2);
      return '<rect class="atlas-block" x="'+x+'" y="'+y+'" width="'+s.bounds.w*3.05+'" height="'+s.bounds.d*1.26+'"/>';
    }).join('');
    const dot=project(pose?.e?.[0]||0,pose?.e?.[2]||2);
    map.innerHTML='<svg viewBox="0 0 '+viewport.width+' '+viewport.height+'" aria-hidden="true" preserveAspectRatio="none">'+
      water+blocks+roads+rail+route+silhouettes+
      '<circle cx="'+dot[0]+'" cy="'+dot[1]+'" r="4" class="atlas-position"/></svg>';
    for(const site of config.landmarks){
      const [x,y]=project(site.x,site.z);
      const button=document.createElement('button');
      button.type='button';button.className='atlas-building';
      button.style.left=x/viewport.width*100+'%';button.style.top=y/viewport.height*100+'%';
      button.dataset.atlasPlace=site.chapter;
      button.textContent=data.chapters.find(c=>c.id===site.chapter)?.label||site.label;
      button.onclick=()=>visit(site.chapter);
      map.append(button);
    }
    const list=container.querySelector('[data-atlas-relations]');
    list.innerHTML=graph.edges.map(edge=>'<li>'+e(edge.from)+' <span>and</span> '+e(edge.to)+'</li>').join('');
  }
  globalThis.MidnightAtlas={mount};
})();
