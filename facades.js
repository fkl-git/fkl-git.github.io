/* Project the four corners of a physical building screen into CSS pixels. */
window.MidnightFacades = function (root, entries, sites, buttonFor, {offset=0,embedded=false}={}) {
  const city=globalThis.MidnightCity,edition=city.editions.find(e=>e.id===city.activeEdition);
  const panelWidth = 320;
  const panelHeight = 134;
  const panels = sites.filter(site => site.screen).map(site => {
    const panel = document.createElement('div');
    panel.className = 'facade-display';
    const assignments=[...(edition.features[site.chapter]||[]),...(site.chapter===edition.installation?edition.features.photography||[]:[])];
    const pool=entries.filter(e=>assignments.includes(e.id)||(site.parent?site.sections.includes(e.section):e.chapter===site.chapter&&(e.facade||(site.screen.sections||[]).includes(e.section))));
    panel.dataset.exteriorForm=site.form;
    const pinned=pool.filter(e=>e.facade).sort((a,b)=>a.facade-b.facade);
    const remainder=pool.filter(e=>!e.facade).sort((a,b)=>{
      const date=(b.date||'').localeCompare(a.date||'');
      const featured=Number(Boolean(b.featured))-Number(Boolean(a.featured));
      if(site.screen.feed==='recent')return date||featured;
      if(site.screen.feed==='announcement')return Number(Boolean(b.announcement))-Number(Boolean(a.announcement))||date||featured;
      return featured||date;
    });
    let key='';
    function update(time,freeze){
      if(key&&freeze)return;
      if(panel.matches(':hover,:focus-within'))return;
      const cadence=(site.screen.seconds||15)*1000;
      const spin=site.screen.feed==='rotate'&&remainder.length?
        (Math.floor((time+offset*1000)/cadence)%remainder.length):0;
      const rotated=remainder.slice(spin).concat(remainder.slice(0,spin));
      const picks=assignments.map(id=>pool.find(e=>e.id===id)).filter(Boolean);
      const slots=[...new Set([...picks,...pinned,...rotated])].slice(0,2);
      const next=slots.map(e=>e.id).join('+')||'empty';
      if(next===key)return;
      key=next;
      panel.replaceChildren(...slots.map(entry=>{
        const button=buttonFor(entry,'facade-entry');
        button.dataset.facadeCategory=entry.section;
        button.title=entry.summary;
        const image=entry.facadeImage;
        const url=image&&(!embedded||!image.src.startsWith('assets/'))?MidnightEditorial.url(image.src):null;
        if(url)button.style.setProperty('--facade-image','url('+JSON.stringify(url)+')');
        return button;
      }));
      panel.dataset.feed=site.screen.feed||'featured';
    }
    update(0,false);
    const { y, front, w, h } = site.screen;
    const x = site.x, z = site.z + front + .01;
    const corners = [
      [x-w/2, y+h/2, z], [x+w/2, y+h/2, z],
      [x+w/2, y-h/2, z], [x-w/2, y-h/2, z],
    ];
    root.append(panel);
    return { panel, corners, chapter: site.chapter, populated: pool.length > 0, update };
  });

  const dot = (a,b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const unit = a => a.map(v => v / Math.hypot(...a));

  function projector({e, target, fov}, width, height) {
    const forward = unit(target.map((v,i) => v-e[i]));
    const right = unit(cross(forward, [0,1,0]));
    const up = cross(right, forward);
    const scale = height / (2 * Math.tan(fov * Math.PI / 360));
    return point => {
      const offset = point.map((v,i) => v-e[i]);
      const depth = dot(offset, forward);
      if (depth < .18 || depth > 125) return null;
      return [width/2 + scale*dot(offset,right)/depth, height/2 - scale*dot(offset,up)/depth];
    };
  }

  function matrix([a,b,c,d]) {
    // Homography from the CSS rectangle to the world screen's projected quadrilateral.
    const dx = b[0] - c[0], dy = b[1] - c[1], ex = d[0] - c[0], ey = d[1] - c[1];
    const sx = a[0] - b[0] + c[0] - d[0], sy = a[1] - b[1] + c[1] - d[1];
    const determinant = dx*ey - ex*dy;
    if (Math.abs(determinant) < .001) return null;
    const g = (sx*ey - ex*sy) / determinant;
    const h = (dx*sy - sx*dy) / determinant;
    return [
      (b[0]-a[0]+g*b[0])/panelWidth, (b[1]-a[1]+g*b[1])/panelWidth, 0, g/panelWidth,
      (d[0]-a[0]+h*d[0])/panelHeight, (d[1]-a[1]+h*d[1])/panelHeight, 0, h/panelHeight,
      0, 0, 1, 0, a[0], a[1], 0, 1,
    ];
  }

  function position(pose, width, height, chapter, interactive, attention, time=0, freeze=true) {
    const project = projector(pose, width, height);
    for (const {panel, corners, chapter: name, populated, update} of panels) {
      if(name===chapter&&interactive)update(time,freeze);
      const points = corners.map(project);
      panel._corners=points;
      const onScreen = points.every(Boolean)
        && points.some(([x,y]) => x > 0 && x < width && y > 0 && y < height);
      const transform = onScreen && populated && name === chapter && matrix(points);
      if (transform) panel.style.transform = 'matrix3d(' + transform.join(',') + ')';
      panel.toggleAttribute('data-attention', attention === name);
      panel.toggleAttribute('data-visible', Boolean(transform));
      panel.toggleAttribute('data-interactive', Boolean(transform && interactive));
      panel.inert = !(transform && interactive);
    }
  }
  position.paint=(ctx,sx,sy)=>{
    for(const {panel} of panels){
      if(!panel.hasAttribute('data-visible')||!panel._corners?.every(Boolean))continue;
      const [a,b,,d]=panel._corners;
      ctx.save();ctx.scale(sx,sy);ctx.transform((b[0]-a[0])/320,(b[1]-a[1])/320,(d[0]-a[0])/134,(d[1]-a[1])/134,a[0],a[1]);
      ctx.beginPath();ctx.rect(0,0,320,134);ctx.clip();ctx.fillStyle='#101d2b';ctx.fillRect(0,0,320,134);
      const buttons=[...panel.querySelectorAll('button')];
      buttons.forEach((button,i)=>{const y=134*i/buttons.length;
        ctx.fillStyle='#a6bfd0';ctx.font='11px monospace';ctx.fillText(button.querySelector('span').textContent,10,y+18,300);
        ctx.fillStyle='#e5eef2';ctx.font='22px Georgia';ctx.fillText(button.querySelector('strong').textContent,10,y+46,300);});
      ctx.restore();
    }
  };
  position.projector=projector;
  return position;
};
