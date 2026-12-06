/* All renderers and hit tests use the same camera pose and vertical field of view. */
window.MidnightCamera = function (config) {
  const radians = Math.PI / 180;
  const lerp = (a,b,t) => a+(b-a)*t;
  const turned = (a,b) => Math.atan2(Math.sin(b-a),Math.cos(b-a));
  const ease = t => t*t*t*(10+t*(-15+6*t));
  const vector = (a,b,t) => a.map((v,i)=>lerp(v,b[i],t));
  const sub = (a,b) => a.map((v,i)=>v-b[i]);
  const dot = (a,b) => a.reduce((sum,v,i)=>sum+v*b[i],0);
  const unit = a => a.map(v=>v/Math.hypot(...a));
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];

  function overview(site, mobile, close = false) {
    const shot = close ? site.camera.approach : site.camera.view;
    const e = [shot.x, shot.y, site.z + shot.distance];
    const [pan,tilt] = (mobile ? shot.mobileAim : shot.aim) || [0,0];
    return {
      e, z:e[2], fov:mobile ? shot.mobileFov : shot.fov,
      target:[site.x+pan, (site.screen?.y ?? 24)+tilt, site.z + (site.screen?.front ?? 0)],
    };
  }

  function angles(pose) {
    const [x,y,z] = sub(pose.target,pose.e);
    return [Math.atan2(x,-z), Math.atan2(y,Math.hypot(x,z))];
  }

  function trajectory(from,to,shape = {}) {
    const {lift=0,crosswind=0,turn=0} = shape;
    const a = angles(from), b = angles(to);
    return t => {
      if (t <= 0) return from;
      if (t >= 1) return to;
      const u = ease(t);
      const arc = Math.sin(Math.PI*u)**2;
      const e = vector(from.e,to.e,u);
      e[0] += arc*crosswind;
      e[1] += arc*lift;
      const yaw = a[0]+turned(a[0],b[0])*u+arc*turn*radians;
      const pitch = lerp(a[1],b[1],u);
      const target = [
        e[0]+Math.sin(yaw)*Math.cos(pitch)*22, e[1]+Math.sin(pitch)*22,
        e[2]-Math.cos(yaw)*Math.cos(pitch)*22,
      ];
      return { e, z:e[2], target, fov:lerp(from.fov,to.fov,u) };
    };
  }

  function pick(pose, width, height, x, y) {
    const forward = unit(sub(pose.target,pose.e));
    const right = unit(cross(forward,[0,1,0]));
    const up = cross(right,forward);
    const focal = height/(2*Math.tan(pose.fov*radians/2));
    const ray = forward.map((v,i)=>v+right[i]*(x-width/2)/focal-up[i]*(y-height/2)/focal);
    let nearest = Infinity, found = null;
    for (const site of config.landmarks) {
      const {w,d,h} = site.bounds;
      const lo = [site.x-w/2,0,site.z-d/2];
      const hi = [site.x+w/2,h,site.z+d/2];
      let entry = 0, exit = 95;
      for (let i=0;i<3;i++) {
        if (Math.abs(ray[i]) < 1e-6) {
          if (pose.e[i]<lo[i] || pose.e[i]>hi[i]) exit = -1;
          continue;
        }
        const a = (lo[i]-pose.e[i])/ray[i], b = (hi[i]-pose.e[i])/ray[i];
        entry = Math.max(entry,Math.min(a,b));
        exit = Math.min(exit,Math.max(a,b));
      }
      if (entry <= exit && entry < nearest) { nearest = entry; found = site; }
    }
    return found;
  }

  return {overview,trajectory,pick};
};
