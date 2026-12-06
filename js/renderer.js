/* V5.1 renderer and scenery. The Phase II geometry plugs into its mesh builders. */
window.MidnightRenderer = function (canvas, config, ambience) {
  const city=globalThis.MidnightCity,net=globalThis.MidnightNetwork;
  const mix = (a, b, t) => a + (b - a) * t;
  const cssRGB = color => 'rgb(' + color.map(c => Math.round(c * 255)).join(',') + ')';
  let signal = config.chapterColors[0];
  const gl = canvas.getContext('webgl', {
    alpha: false,
    antialias: true,
    powerPreference: 'high-performance'
  });
  const VS = `attribute vec3 p,n,c;attribute float material;uniform mat4 vp;uniform vec3 eye;uniform float reflected;varying vec3 vP,vN,vC;varying float vM;void main(){vec3 q=p;vec3 nn=n;if(reflected>0.5){q.y=-q.y;nn.y=-nn.y;}vP=q;vN=nn;vC=c;vM=material;gl_Position=vp*vec4(q,1.);}`;
  const FS = `precision highp float;varying vec3 vP,vN,vC;varying float vM;uniform vec3 eye;uniform float reflected;uniform float floorPass;uniform float t;uniform vec3 signal;uniform vec3 landmark;uniform vec3 landmarkColor;uniform vec2 ambience;uniform vec3 weather;uniform vec2 riverEdges;float hash(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}void main(){vec3 N=normalize(vN);vec3 V=normalize(eye-vP);float d=length(vP-eye);vec3 col;vec3 light=normalize(vec3(-.62,.82,.36));float diffuse=max(dot(N,light),0.);float rim=pow(1.-max(dot(N,V),0.),3.);float noise=hash(floor(vP*65.));float bands=0.5+0.5*sin(vP.y*5.1+vP.x*.23);float spec=pow(max(dot(N,normalize(light+V)),0.),26.);if(vM>3.5){float streak=pow(max(0.,sin(vP.z*.19+t*.0017+vP.x*.7)),14.);col=mix(vC,signal,.7)*(.19+streak*1.9);}else if(vM>2.5){col=mix(vC,signal,.82)*(1.55+.09*sin(t*.00045+vP.z*.15));}else if(vM>1.5){col=vC*(.91+.18*sin(t*.00014+floor(vP.x*.071)*2.1+floor(vP.y*.38))+.22*sin(t*.00064+floor(vP.z*.38)*2.2+floor(vP.y*.69)*.83+ambience.x));}else{col=vC*(.43+.80*diffuse)+vec3(.06,.10,.17)*rim+vec3(.18,.23,.30)*spec*(vM>.5?.9:.19);col*=.94+.11*noise;col*=.95+.05*bands;if(vM>.5)col+=vec3(.025,.045,.079)*pow(1.-abs(N.y),2.);}vec2 focusDelta=(vP.xz-landmark.xy)*vec2(.15,.17);float focus=exp(-dot(focusDelta,focusDelta)*1.65)*landmark.z*smoothstep(2.,12.,abs(vP.y));col+=landmarkColor*focus*(vM>1.5?.35:.075);float low=1.-smoothstep(1.,39.,abs(vP.y));float coastal=exp(-abs(vP.x-(riverEdges.x+riverEdges.y)*.5)*.054);float fog=1.-exp(-d*(1.+coastal*(weather.z-.8)) *(.0082+low*.006)*ambience.y);vec3 atm=vec3(.023,.032,.051)+signal*.018+vec3(.013,.021,.032)*low;col=mix(col,atm,fog);if(reflected>.5){col*=.48;col=mix(col,vec3(.013,.023,.039),.23);}if(floorPass>.5){float seams=step(.978,fract(vP.x*.25))*0.04+step(.986,fract(vP.z*.25))*.026;float streak=pow(max(0.,1.-abs(vP.x-7.)*.14),3.)*.025;col=vec3(.016,.023,.034)+vec3(.38,.55,.75)*(seams+streak)+noise*.008;float wet=.032*sin(vP.x*1.8+vP.z*.13)+.045*noise;float water=step(riverEdges.x,vP.x)*(1.-step(riverEdges.y,vP.x));float wave=sin(vP.z*3.+vP.x*.46+t*.0008)*.5+.5;
      col=mix(col,vec3(.025,.054,.080)+pow(wave,12.)*.055+vec3(.13,.21,.31)*pow(.5+.5*cos(vP.z*.47+sin(vP.x*1.5+t*.00032)*.65),12.)*(.45+.55*wave)*exp(-abs(vP.x-riverEdges.x)*.065),water);
      gl_FragColor=vec4(col,mix(.80-.28*weather.x+wet,.51+.13*wave,water));return;}gl_FragColor=vec4(col,1.);}`;
  function shader(type, src) {
    let x = gl.createShader(type);
    gl.shaderSource(x, src);
    gl.compileShader(x);
    if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x));
    return x;
  }
  function program(v, f) {
    let p = gl.createProgram();
    gl.attachShader(p, shader(gl.VERTEX_SHADER, v));
    gl.attachShader(p, shader(gl.FRAGMENT_SHADER, f));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    return p;
  }
  const data = [],
    floor = [];
  const A = [.24, .27, .32],
    B = [.10, .13, .18],
    C = [.37, .40, .45],
    DARK = [.032, .045, .068],
    BLUE = [.21, .49, .91],
    WHITE = [.72, .85, 1.0],
    STEEL = [.10, .16, .24];
  const sub = (a, b) => a.map((x, i) => x - b[i]),
    cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    norm = a => {
      let l = Math.hypot(...a) || 1;
      return a.map(x => x / l);
    },
    dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
  function tri(a, b, c, col, m = 0, arr = data) {
    let n = norm(cross(sub(b, a), sub(c, a)));
    for (let p of [a, b, c]) arr.push(...p, ...n, ...col, m);
  }
  function quad(a, b, c, d, col, m = 0, arr = data) {
    tri(a, b, c, col, m, arr);
    tri(a, c, d, col, m, arr);
  }
  function block(x, y, z, w, h, d, col = A, m = 0, angle = 0, tilt = 0) {
    let pts = [];
    for (let j = 0; j < 8; j++) {
      let a = j & 1 ? w / 2 : -w / 2,
        b = j & 2 ? h / 2 : -h / 2,
        c = j & 4 ? d / 2 : -d / 2;
      let aa = a * Math.cos(tilt) - b * Math.sin(tilt),
        bb = a * Math.sin(tilt) + b * Math.cos(tilt);
      pts.push([x + aa * Math.cos(angle) + c * Math.sin(angle), y + bb, z - aa * Math.sin(angle) + c * Math.cos(angle)]);
    }
    for (let f of [[0, 2, 3, 1], [4, 5, 7, 6], [0, 4, 6, 2], [1, 3, 7, 5], [2, 6, 7, 3], [0, 1, 5, 4]]) quad(...f.map(i => pts[i]), col, m);
  }
  function beam(a, b, w, d, col, m = 0) {
    let axis = norm(sub(b, a)),
      u = norm(cross(axis, Math.abs(axis[1]) > .95 ? [1, 0, 0] : [0, 1, 0])),
      v = norm(cross(axis, u));
    let pts = [];
    for (let p of [a, b]) for (let [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pts.push(p.map((x, k) => x + u[k] * i * w / 2 + v[k] * j * d / 2));
    quad(pts[3], pts[2], pts[1], pts[0], col, m);
    quad(pts[4], pts[5], pts[6], pts[7], col, m);
    for (let i = 0; i < 4; i++) quad(pts[i], pts[(i + 1) % 4], pts[(i + 1) % 4 + 4], pts[i + 4], col, m);
  }
  // The city is a layered elevated urban canyon, with deliberately different districts.
  let seed = 93821;
  function rnd() {
    seed = Math.imul(seed, 1664525) + 1013904223 >>> 0;
    return seed / 4294967296;
  }
  const lerp = (a, b, t) => a + (b - a) * t;
  const coal = [.027, .038, .058],
    glass = [.045, .073, .105],
    metal = [.12, .15, .19],
    lit = [.30, .58, .87],
    warm = [.92, .73, .46],
    soft = [.46, .61, .76];
  function facade(x, y, z, w, h, col, m = 2, side = 1) {
    const a = [x, y - h / 2, z - w / 2],
      b = [x, y - h / 2, z + w / 2],
      c = [x, y + h / 2, z + w / 2],
      d = [x, y + h / 2, z - w / 2];
    if (side > 0) quad(a, b, c, d, col, m);else quad(d, c, b, a, col, m);
  }
  function faceFront(x, y, z, w, h, col, m = 2) {
    quad([x - w / 2, y - h / 2, z], [x + w / 2, y - h / 2, z], [x + w / 2, y + h / 2, z], [x - w / 2, y + h / 2, z], col, m);
  }
  function tower(x, z, w, d, h, kind, detail) {
    let side = x > 0 ? 1 : -1;
    let xface = x - side * w / 2;
    let zface = z + d / 2;
    let dark = [.033 + rnd() * .04, .045 + rnd() * .045, .067 + rnd() * .06];
    block(x, h / 2, z, w, h, d, dark, 1);
    if (kind === 0) {
      block(x, h + 1.1, z, w * .69, 2.2, d * .68, glass, 1);
      block(x, h + 3.4, z, w * .35, 2.4, d * .35, coal, 1);
      if (detail) beam([x, h + 4.6, z], [x, h + 7.5, z], .075, .075, soft, 2);
    }
    if (kind === 1) {
      for (let k = 0; k < 3; k++) block(x + side * k * .25, h + k * 1.05, z - k * .22, w * (.94 - k * .20), 1.2, d * (.92 - k * .18), metal, 1);
    }
    if (kind === 2) {
      block(x + side * w * .14, h * .78, z - d * .1, w * .66, h * .55, d * .62, glass, 1);
      block(x - side * w * .13, h * .31, z + d * .08, w * .82, h * .56, d * 1.06, coal, 1);
    }
    if (kind === 3) {
      block(x, h * .52, z, w + .5, h * .94, d + .5, glass, 1);
      block(x, h + 1.2, z, w * .96, .35, d * .96, metal, 1);
      block(x, h + 2.1, z, w * .64, 1.8, d * .55, coal, 1);
      xface -= side * .26;
      zface += .26;
    }
    const levels = Math.min(detail ? 30 : 16, Math.floor(h / (detail ? .76 : 1.25))),
      rows = detail ? Math.max(3, Math.floor(d / .95)) : 2;
    let floorH = h / (levels + 1);
    for (let j = 1; j <= levels; j++) {
      let y = j * floorH;
      if (detail && j % 5 === 0) {
        facade(xface - side * .018, y, z, d * .98, .035, metal, 1, side);
        faceFront(x, y, zface + .018, w * .98, .035, metal, 1);
      }
      for (let k = 0; k < rows; k++) {
        if (rnd() > .48) continue;
        let zz = z - d * .43 + (k + .5) * d * .86 / rows;
        let color = rnd() < .13 ? warm : rnd() < .24 ? soft : lit,
          m = color === lit ? rnd() < .53 ? 3 : 2 : 2;
        facade(xface - side * .032, y, zz, d / rows * (rnd() * .35 + .30), floorH * (rnd() * .27 + .12), color, m, side);
      }
      if (detail && rnd() < .75) {
        for (let k = 0; k < 3; k++) if (rnd() < .52) faceFront(x - w * .36 + (k + .5) * w * .24, y, zface + .031, w * .12, floorH * .20, rnd() < .15 ? warm : soft, 2);
      }
    }
    if (detail) {
      for (let k = 0; k < 4; k++) {
        let zz = z - d * .45 + k * d * .30;
        block(xface - side * .05, h * .49, zz, .075, h * .94, .065, metal, 1);
      }
      if (kind === 1 || kind === 3) facade(xface - side * .09, h * .64, z + d * .44, .065, h * .60, lit, 3, side);
    }
  }
  for(const parcel of city.blocks){
    const {x,z,kind,detail,bounds:{w,h,d}}=parcel;
    tower(x,z,w,d,h,kind,detail);
  }
  for(const {z,y} of city.bridges){
    block(0,y,z,28,.45,2.3,metal,1);
    for(const edge of [-1,1]){
      block(0,y+.92,z+edge*1.05,28,.08,.08,soft,2);
      for(let x=-13;x<14;x+=2.6)beam([x,y+.22,z+edge*1.05],[x+1,y+.9,z+edge*1.05],.065,.065,metal,1);
    }
  }
  // Phase II landmarks replace the original freestanding district screens.
  // Record the source vertex ranges as geometry is built, including later exterior additions.
  const landmarkRanges=new Map(city.landmarks.map(s=>[s,[]]));
  function startLandmark(){return data.length;}
  function endLandmark(site,start){landmarkRanges.get(site).push([start,data.length]);}
  for(const site of city.landmarks){
    const start=startLandmark();
    MidnightArchitecture({block,beam,facade,front:faceFront},[site]);
    endLandmark(site,start);
  }
  // Extra skyline refinements: rooftop beacons, hanging sign slats and light masts.
  for (let k = 0; k < 22; k++) {
    let side = k % 2 ? 1 : -1;
    let z = -6 - k * 10.8 + (rnd() - .5) * 2;
    let x = side * (10.4 + rnd() * 10.5);
    let y = 7 + rnd() * 20;
    if (rnd() > .32) {
      beam([x, y, z], [x, y + 4.5 + rnd() * 6, z], .055, .055, rnd() > .5 ? soft : lit, 2);
    }
    if (rnd() > .45) {
      facade(x - side * (.45 + rnd() * .35), y + (rnd() * 3 - 1.5), z, 1.7 + rnd() * 1.6, .09, rnd() > .5 ? lit : [.68, .56, 1], 3, side);
    }
  }
  for (let z = -10; z > -220; z -= 28) {
    for (let side of [-1, 1]) {
      let x = side * (13.2 + rnd() * 5.4);
      block(x, 3.9 + rnd() * 3.0, z, .18, 6.2 + rnd() * 5.2, .18, metal, 1);
      block(x, 7.8 + rnd() * 5.0, z, .06, .06, .9, rnd() > .55 ? [.84, .55, .90] : lit, 4);
    }
  }

  // Thin, moving signal ribbons below the camera, over a dark reflective surface.
  for (let k = 0; k < 26; k++) {
    let z = -k * 9.5;
    for (let side of [-1, 1]) {
      block(side * 3.1, .035, z, .035, .035, 8.8, lit, 4);
      block(side * 5.8, .025, z, .035, .035, 8.8, soft, 2);
    }
  }
  quad([-85, 0, 16], [-85, 0, -300], [85, 0, -300], [85, 0, 16], B, 0, floor);
  // Ground-level street layout. The road is continuous; cross streets span the central canyon.
  const asphalt = [.024, .032, .046],
    laneMark = [.25, .32, .39];
  for (let k = 0; k < 38; k++) {
    let z = 8 - k * 7;
    for (let x of [-4.35, -1.48, 1.48, 4.35]) block(x, .047, z, .045, .015, 2.2, laneMark, 1);
  }
  // Reusable actual 3D vehicle meshes. Positions are dynamic; the city mesh stays static.
  // Both renderers consume the same moving world geometry.
  function appendMesh(out, mesh, x, y, z, angle) {
    const cos = Math.cos(angle),
      sin = Math.sin(angle);
    for (let i = 0; i < mesh.length; i += 10) {
      const X = mesh[i],
        Y = mesh[i + 1],
        Z = mesh[i + 2];
      const nx = mesh[i + 3],
        ny = mesh[i + 4],
        nz = mesh[i + 5];
      out.push(x + X * cos + Z * sin, y + Y, z - X * sin + Z * cos, nx * cos + nz * sin, ny, -nx * sin + nz * cos, mesh[i + 6], mesh[i + 7], mesh[i + 8], mesh[i + 9]);
    }
  }
  function capture(build) {
    const offset = data.length;
    build();
    return data.splice(offset);
  }
  const citySystems = MidnightEnvironment({block,capture,append:appendMesh}, config);
  const exterior=globalThis.MidnightStreetscape({block,beam,front:faceFront,quad,capture,append:appendMesh,startLandmark,endLandmark},city,net,ambience);
  const trains = MidnightTransit({
    block,
    quad,
    capture,
    append: appendMesh
  });
  function vehicleMesh(body) {
    const start = data.length;
    block(0, .31, 0, .88, .35, 1.98, body, 1);
    block(0, .54, .04, .72, .26, .98, [.045, .075, .108], 1);
    block(0, .69, .02, .71, .045, .69, body, 1);
    for (let x of [-.32, .32]) {
      block(x, .32, 1.001, .19, .105, .038, [.92, .95, 1], 2);
      block(x, .31, -1.001, .19, .085, .038, [1, .10, .16], 2);
    }
    for (let x of [-.44, .44]) for (let z of [-.63, .63]) block(x, .16, z, .12, .30, .31, [.017, .022, .03], 0);
    return data.splice(start);
  }
  const cars = [vehicleMesh([.16, .20, .25]), vehicleMesh([.38, .32, .19]), vehicleMesh([.11, .23, .31]), vehicleMesh([.35, .37, .42])];
  const bus=capture(()=>{
    block(0,.75,0,1.08,1.35,3.7,[.27,.34,.39],1);
    for(const sign of [-1,1]){
      for(let k=-2;k<=2;k++)block(sign*.546,1.03,k*.61,.015,.4,.5,[.54,.65,.72],2);
      block(sign*.39,.41,1.86,.18,.11,.03,WHITE,2);
    }
  });
  function movingGeometry(t,pose,dense){
    const out=[],sec=t*.001*ambience.trafficRate+ambience.trafficOffset;
    for(const [i,circuit] of net.circuits.entries()){
      for(let n=0;n<city.roads.density;n++){
        const p=net.traffic(circuit,sec,n*1.2);
        if(Math.hypot(p.x-pose.e[0],p.z-pose.e[2])>(dense?90:56))continue;
        appendMesh(out,(i+n)%6===0?bus:cars[(i+n)%cars.length],p.x,.12,p.z,p.yaw);
      }
    }
    citySystems.rooftop(out,sec,pose.z,dense);
    exterior(out,sec,pose,dense);
    trains(out,city.clock.time(t),pose);
    return out;
  }
  function cameraPose(travel, px, py, mobile) {
    let z = 2 - travel * 58,
      x = 2.35 * Math.sin(travel * 2.12) + 1.25 * Math.sin(travel * 4.1) + px * .65;
    let e = [x, 18.2 + py * .35 + Math.sin(travel * .9) * 1.9 - .85 * Math.sin(travel * 2.15), z];
    const opening=Math.max(0,1-travel)**2;
    e[0]+=opening*26;e[1]+=opening*2.5;e[2]+=opening*5;
    // Aim toward the active building on phones where the horizontal view is narrow.
    const writingCurve = Math.exp(-Math.pow((travel - 2) * 2.6, 2));
    const lastChapterTurn = 3 * Math.max(0, (travel - 2.4) / .6);
    const lookX = mobile ? 5.3 - 13.5 * writingCurve + lastChapterTurn : 8.6 - 13.5 * writingCurve;
    const target = [
      x + lookX + px * 1.2 + Math.sin(travel * 2.1) * 1.8,
      e[1] + (mobile ? -.2 : -2) - py * .6,
      z - 22,
    ];
    target[0]=mix(target[0],13.3,opening);target[2]=mix(target[2],-43,opening);
    return {
      z:e[2],
      e,
      target, fov: mobile ? 67 : 62
    };
  }
  // Canvas software renderer uses the identical mesh, camera and lighting.
  if (!gl) {
    const ctx = canvas.getContext('2d');
    const glowCanvas = document.createElement("canvas"),
      glowCtx = glowCanvas.getContext("2d");
    let w = 0,
      h = 0,
      scale = 1;
    let triangles = [];
    for (let i = 0; i < data.length; i += 30) {
      let a = data.slice(i, i + 3),
        b = data.slice(i + 10, i + 13),
        c = data.slice(i + 20, i + 23),
        n = data.slice(i + 3, i + 6),
        col = data.slice(i + 6, i + 9),
        m = data[i + 9];
      triangles.push({
        a,
        b,
        c,
        n,
        col,
        m,
        z: (a[2] + b[2] + c[2]) / 3
      });
    }
    for(const [site,ranges] of landmarkRanges)for(const [start,end] of ranges){
      for(let i=start;i<end;i+=30)triangles[i/30].owner=site;
    }
    const light = norm([-.62, .82, .36]);
    const buckets = new Map();
    for (const o of triangles) {
      let k = Math.floor(o.z / 12);
      if (!buckets.has(k)) buckets.set(k, []);
      buckets.get(k).push(o);
    }
    function resize(w0, h0, d) {
      w = w0;
      h = h0;
      scale = Math.min(d, 1.25, 1600 / w);
      canvas.width = w * scale;
      canvas.height = h * scale;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      glowCanvas.width = Math.max(1, Math.floor(w / 3));
      glowCanvas.height = Math.max(1, Math.floor(h / 3));
    }
    function draw(t, pose, accent, attention) {
      signal = accent;
      if (!w || !h) return;
      const {z,e,target,fov} = pose;
      const fwd = norm(sub(target,e)), right = norm(cross(fwd,[0,1,0])), up = cross(right,fwd);
      const f = h / (2 * Math.tan(fov * Math.PI / 360));
      let bg = ctx.createRadialGradient(w * .69, h * .43, 0, w * .69, h * .43, Math.max(w, h) * .8);
      bg.addColorStop(0, cssRGB(signal.map((v, i) => v * .23 + [.02, .034, .055][i])));
      bg.addColorStop(.42, '#111d31');
      bg.addColorStop(1, '#04070c');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      let groundY = h / 2 + f * fwd[1] / Math.hypot(fwd[0], fwd[2]);
      let fg = ctx.createLinearGradient(0, groundY, 0, h);
      fg.addColorStop(0, '#111e2c');
      fg.addColorStop(1, '#080d15');
      ctx.fillStyle = fg;
      ctx.fillRect(0, groundY, w, h - groundY);
      function camera(p, reflection) {
        let q = sub(reflection ? [p[0], -p[1], p[2]] : p, e);
        return [dot(q, right), dot(q, up), dot(q, fwd)];
      }
      function clip(pts) {
        let r = [];
        for (let i = 0; i < pts.length; i++) {
          let a = pts[i],
            b = pts[(i + 1) % pts.length],
            ina = a[2] > .18,
            inb = b[2] > .18;
          if (ina) r.push(a);
          if (ina !== inb) {
            let k = (.18 - a[2]) / (b[2] - a[2]);
            r.push(a.map((v, j) => v + (b[j] - v) * k));
          }
        }
        return r;
      }
      const moving = city.state.model?[]:movingGeometry(t, pose, false),
        vehicles = [];
      for (let i = 0; i < moving.length; i += 30) {
        let a = moving.slice(i, i + 3),
          b = moving.slice(i + 10, i + 13),
          c = moving.slice(i + 20, i + 23);
        vehicles.push({
          a,
          b,
          c,
          n: moving.slice(i + 3, i + 6),
          col: moving.slice(i + 6, i + 9),
          m: moving[i + 9],
          z: (a[2] + b[2] + c[2]) / 3
        });
      }
      function drawMesh(reflection) {
        let faces = [];
        let visible = vehicles.slice();
        for (let k = Math.floor((z - 125) / 12); k <= Math.floor((z + (fwd[2]<-.6?16:110)) / 12); k++) {
          if (buckets.has(k)) visible.push(...buckets.get(k));
        }
        for (let o of visible) {
          if(city.state.model&&o.owner!==city.state.model)continue;
          if (o.z > z + (fwd[2]<-.6?16:110) || o.z < z - 125 || reflection && o.m < 1.5) continue;
          let nn = reflection ? [o.n[0], -o.n[1], o.n[2]] : o.n;
          let pp = reflection ? [o.a[0], -o.a[1], o.a[2]] : o.a;
          if (dot(nn, sub(e, pp)) < 0) continue;
          let pts = clip([camera(o.a, reflection), camera(o.b, reflection), camera(o.c, reflection)]);
          if (pts.length < 3) continue;
          let screen = pts.map(p => [w / 2 + p[0] * f / p[2], h / 2 - p[1] * f / p[2]]);
          if (screen.every(p => p[0] < -3) || screen.every(p => p[0] > w + 3) || screen.every(p => p[1] < -3) || screen.every(p => p[1] > h + 3)) continue;
          let d = pts.reduce((a, b) => a + b[2], 0) / pts.length,
            fog = 1 - Math.exp(-d * (.014 + .010 * Math.max(0,1-Math.abs(pp[1])/39))*ambience.haze*city.scenarios[city.state.weather].haze),
            diff = Math.max(dot(nn, light), 0),
            v = norm(sub(e, pp)),
            rim = (1 - Math.max(dot(nn, v), 0)) ** 3,
            spec = Math.max(dot(nn, norm(light.map((a, i) => a + v[i]))), 0) ** 26;
          const [lx,lz,strength] = attention.position;
          const focus = strength ? Math.exp(-1.65*((pp[0]-lx)**2*.0225+(pp[2]-lz)**2*.0289))
            *strength*Math.min(1,Math.abs(pp[1])/12)*(o.m>1.5?.35:.075) : 0;
          let color = o.col.map((a, i) => {
            let c = o.m > 3.5 ? mix(a, signal[i], .7) * (.25 + 1.6 * Math.max(0, Math.sin(o.z * .19 + t * .0017 + o.a[0] * .7)) ** 14) : o.m > 2.5 ? mix(a, signal[i], .82) * 1.55 : o.m > 1.5 ? a * (1.34+.09*Math.sin(t*.00064+Math.floor(o.z*.38)*2.2+Math.floor(o.a[1]*.69)*.83+ambience.windowPhase)) : a * (.66 + .85 * diff) + [.06, .10, .17][i] * rim + [.18, .23, .30][i] * spec * (o.m > .5 ? .9 : .19);
            c += attention.color[i]*focus;
            c = c * (1 - fog) + ([.021, .033, .056][i] + signal[i] * .025) * fog;
            if (reflection) c = c * .43 + [.013, .023, .039][i] * .25;
            return Math.round(Math.max(0, Math.min(1, c)) * 255);
          });
          faces.push({
            screen,
            d,
            color,
            m: o.m
          });
        }
        faces.sort((a, b) => b.d - a.d);
        for (let a of faces) {
          let color = 'rgb(' + a.color.join(',') + ')';
          ctx.fillStyle = color;
          ctx.strokeStyle = color;
          ctx.lineWidth = .5;
          ctx.beginPath();
          a.screen.forEach((p, i) => i ? ctx.lineTo(...p) : ctx.moveTo(...p));
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          if (a.m > 1.5 && !reflection && a.d < 50) {
            ctx.strokeStyle = 'rgba(' + a.color.join(',') + ',.16)';
            ctx.lineWidth = 2.3;
            ctx.stroke();
          }
        }
      }
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, groundY, w, h - groundY);
      ctx.clip();
      drawMesh(true);
      ctx.fillStyle = 'rgba(5,10,18,'+(.65-city.scenarios[city.state.weather].wet*.3)+')';
      ctx.fillRect(0, groundY, w, h - groundY);
      ctx.restore();
      drawMesh(false);
      glowCtx.clearRect(0, 0, glowCanvas.width, glowCanvas.height);
      glowCtx.drawImage(canvas, 0, 0, glowCanvas.width, glowCanvas.height);
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = .48;
      ctx.filter = 'blur(8px)';
      ctx.drawImage(glowCanvas, 0, 0, w, h);
      ctx.restore();
      let vignette = ctx.createRadialGradient(w * .55, h * .45, h * .18, w * .55, h * .45, Math.max(w, h) * .72);
      vignette.addColorStop(0, 'transparent');
      vignette.addColorStop(1, 'rgba(0,0,0,.35)');
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, w, h);
    }
    return {
      resize,
      draw,
      cameraPose,
      software: true
    };
  }
  const pr = program(VS, FS);
  function buffer(a) {
    let b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a), gl.STATIC_DRAW);
    return {
      b,
      count: a.length / 10
    };
  }
  // Reflections need lit faces and silhouettes, not the full opaque city a second time.
  const reflected=[];
  for(let i=0;i<data.length;i+=30)if(data[i+9]>=2)for(let k=0;k<30;k++)reflected.push(data[i+k]);
  function partition(vertices){
    const bins=new Map();
    for(let i=0;i<vertices.length;i+=30){
      const x=(vertices[i]+vertices[i+10]+vertices[i+20])/3;
      const z=(vertices[i+2]+vertices[i+12]+vertices[i+22])/3;
      const key=Math.floor(z/24)*100+Math.floor(x/22);
      if(!bins.has(key))bins.set(key,{ids:[],min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]});
      const cell=bins.get(key);
      cell.ids.push(i);
      for(let j=0;j<30;j+=10)for(let axis=0;axis<3;axis++){
        const value=vertices[i+j+axis];
        cell.min[axis]=Math.min(cell.min[axis],value);cell.max[axis]=Math.max(cell.max[axis],value);
      }
    }
    const ordered=new Float32Array(vertices.length),ranges=[];let index=0;
    for(const cell of bins.values()){
      const start=index/10;
      for(const id of cell.ids)for(let k=0;k<30;k++)ordered[index++]=vertices[id+k];
      const center=cell.min.map((v,i)=>(v+cell.max[i])/2);
      ranges.push({start,count:index/10-start,center,radius:Math.hypot(...center.map((v,i)=>cell.max[i]-v))});
    }
    return {...buffer(ordered),ranges};
  }
  function drawCity(mesh,pose,mirrored){
    bind(mesh);
    if(!mesh.ranges){gl.drawArrays(gl.TRIANGLES,0,mesh.count);return;}
    const forward=norm(sub(pose.target,pose.e)),right=norm(cross(forward,[0,1,0])),up=cross(right,forward);
    const ty=Math.tan(pose.fov*Math.PI/360),tx=ty*rw/rh,marginX=Math.hypot(1,tx),marginY=Math.hypot(1,ty);
    let first=0,count=0;
    for(const cell of mesh.ranges){
      const center=cell.center,delta=[center[0]-pose.e[0],(mirrored?-center[1]:center[1])-pose.e[1],center[2]-pose.e[2]];
      const depth=dot(forward,delta),r=cell.radius;
      const visible=depth+r>.12&&depth-r<200&&Math.abs(dot(right,delta))<=tx*depth+r*marginX&&Math.abs(dot(up,delta))<=ty*depth+r*marginY;
      if(visible){if(!count)first=cell.start;count+=cell.count;}
      else if(count){gl.drawArrays(gl.TRIANGLES,first,count);count=0;}
    }
    if(count)gl.drawArrays(gl.TRIANGLES,first,count);
  }
  const reflectionMesh=partition(reflected);
  let geo = partition(data),
    ground = buffer(floor),
    traffic = {
      b: gl.createBuffer(),
      count: 0
    };
  const models=new Map();
  for(const [site,ranges] of landmarkRanges){
    const selection=[];
    for(const [start,end] of ranges)for(let i=start;i<end;i++)selection.push(data[i]);
    models.set(site,buffer(selection));
  }
  const modelBuffer=site=>models.get(site);
  data.length=0;reflected.length=0;
  const uniforms = {};
  for (let n of ['vp', 'eye', 'reflected', 'floorPass', 't', 'signal', 'landmark', 'landmarkColor', 'ambience','weather','riverEdges']) uniforms[n] = gl.getUniformLocation(pr, n);
  const attrs = ['p', 'n', 'c', 'material'].map(n => gl.getAttribLocation(pr, n));
  function bind(g) {
    gl.bindBuffer(gl.ARRAY_BUFFER, g.b);
    for (let i = 0; i < 4; i++) {
      gl.enableVertexAttribArray(attrs[i]);
      gl.vertexAttribPointer(attrs[i], i === 3 ? 1 : 3, gl.FLOAT, false, 40, [0, 12, 24, 36][i]);
    }
  }
  function mul(a, b) {
    let c = new Float32Array(16);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) c[i * 4 + j] += a[k * 4 + j] * b[i * 4 + k];
    return c;
  }
  function view(e, target) {
    let z = norm(sub(e, target)),
      x = norm(cross([0, 1, 0], z)),
      y = cross(z, x);
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]);
  }
  function perspective(fov, a, n, f) {
    let q = 1 / Math.tan(fov / 2);
    return new Float32Array([q / a, 0, 0, 0, 0, q, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]);
  }
  // Small post-processing pass: actual rendered light bloom and lens falloff.
  const pp = program('attribute vec2 a;varying vec2 uv;void main(){uv=a*.5+.5;gl_Position=vec4(a,0.,1.);}', `precision mediump float;varying vec2 uv;uniform sampler2D img;uniform vec2 res;uniform vec3 sky;uniform float tick;uniform float economical;void main(){vec3 c=texture2D(img,uv).rgb;vec3 bloom=vec3(0.);for(int i=0;i<6;i++){if(economical>.5&&i>=3)break;float a=float(i)*(economical>.5?2.094395:1.047198);vec2 v=vec2(cos(a),sin(a))/res;vec3 x=texture2D(img,uv+v*8.).rgb;vec3 y=texture2D(img,uv+v*21.).rgb;bloom+=max(x-.39,0.)*.072+max(y-.48,0.)*.035;}c+=bloom*1.15;
      vec2 rainUV=vec2((uv.x+.045*uv.y)*153.,uv.y*9.+tick*.00096);
      float line=pow(max(0.,1.-abs(fract(rainUV.x)-.5)*2.),12.);
      float drop=pow(fract(rainUV.y+sin(floor(rainUV.x)*23.16)*93.),13.);
      c+=vec3(.32,.42,.53)*line*drop*sky.x;
      float cloud=.5+.5*sin(uv.x*8.+tick*.000035+sin(uv.y*12.));
      c+=vec3(.033,.050,.082)*cloud*smoothstep(.45,.95,uv.y)*(sky.y-.72);float v=1.-.32*pow(length((uv-.5)*vec2(1.1,1.)),1.7);c*=v;gl_FragColor=vec4(c,1.);}`);
  const post = {economical:gl.getUniformLocation(pp,'economical'),sky:gl.getUniformLocation(pp,'sky'),tick:gl.getUniformLocation(pp,'tick'),img:gl.getUniformLocation(pp,'img'),res:gl.getUniformLocation(pp,'res'),vertex:gl.getAttribLocation(pp,'a')};
  const fsb = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, fsb);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  let fb, tex, depth, rw, rh;
  function resize(w, h, d) {
    let scale = Math.min(d, 1.25, 1600 / w);
    rw = Math.max(1, Math.round(w * scale));
    rh = Math.max(1, Math.round(h * scale));
    canvas.width = rw;
    canvas.height = rh;
    if (fb) {
      gl.deleteFramebuffer(fb);
      gl.deleteTexture(tex);
      gl.deleteRenderbuffer(depth);
    }
    fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, rw, rh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    depth = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, rw, rh);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw Error('Framebuffer incomplete');
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  let movingUpload=new Float32Array(0);
  function draw(t, pose, accent, attention) {
    signal = accent;
    if (!fb) return;
    const {z,e,target,fov} = pose;
    const moving = city.state.model?[]:movingGeometry(t, pose, canvas.clientWidth > 700);
    gl.bindBuffer(gl.ARRAY_BUFFER, traffic.b);
    if(moving.length>movingUpload.length){
      movingUpload=new Float32Array(2**Math.ceil(Math.log2(moving.length)));
    }
    movingUpload.set(moving);
    // Give the GPU fresh stream storage to avoid waiting on the preceding frame.
    if(moving.length)gl.bufferData(gl.ARRAY_BUFFER,movingUpload.subarray(0,moving.length),gl.STREAM_DRAW);
    traffic.count = moving.length / 10;
    let vp = mul(perspective(fov * Math.PI / 180, rw / rh, .12, 200), view(e, target));
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.viewport(0, 0, rw, rh);
    gl.clearColor(.018 + signal[0] * .025, .024 + signal[1] * .025, .043 + signal[2] * .03, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    gl.useProgram(pr);
    gl.uniformMatrix4fv(uniforms.vp, false, vp);
    gl.uniform3fv(uniforms.eye, e);
    gl.uniform1f(uniforms.t, t);
    gl.uniform3fv(uniforms.signal, signal);
    gl.uniform3fv(uniforms.landmark, attention.position);
    gl.uniform3fv(uniforms.landmarkColor, attention.color);
    const weather=city.scenarios[city.state.weather];
    gl.uniform2f(uniforms.ambience,ambience.windowPhase,ambience.haze*weather.haze);
    gl.uniform3f(uniforms.weather,weather.wet,weather.rain,weather.horizon);
    gl.uniform2f(uniforms.riverEdges,city.river.west,city.river.east);
    gl.uniform1f(uniforms.floorPass, 0);
    gl.uniform1f(uniforms.reflected, 1);
    const reflection=city.state.model?modelBuffer(city.state.model):reflectionMesh;
    drawCity(reflection,pose,true);
    bind(traffic);
    gl.drawArrays(gl.TRIANGLES, 0, traffic.count);
    gl.uniform1f(uniforms.reflected, 0);
    gl.uniform1f(uniforms.floorPass, 1);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    bind(ground);
    gl.drawArrays(gl.TRIANGLES, 0, ground.count);
    gl.disable(gl.BLEND);
    gl.uniform1f(uniforms.floorPass, 0);
    const worldMesh=city.state.model?modelBuffer(city.state.model):geo;
    drawCity(worldMesh,pose,false);
    bind(traffic);
    gl.drawArrays(gl.TRIANGLES, 0, traffic.count);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(pp);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(post.img, 0);
    gl.uniform1f(post.economical,rw<canvas.clientWidth*.93||canvas.clientWidth<=700?1:0);
    gl.uniform3f(post.sky,weather.rain,weather.horizon,0);gl.uniform1f(post.tick,t);
    gl.uniform2f(post.res, rw, rh);
    gl.bindBuffer(gl.ARRAY_BUFFER, fsb);
    const a = post.vertex;
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  return {
    resize,
    draw,
    cameraPose
  };
};
