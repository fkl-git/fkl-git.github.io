/* Rail dimensions and vehicle paths share the same world coordinates. */
window.MidnightTransit = function ({ block, quad, capture, append }) {
  const track = [.18, .23, .30];
  const white = [.82, .94, 1];
  const red = [1, .17, .22];

  function buildCar(color, end) {
    return capture(() => {
      const shell = [.35, .43, .51];
      const inset = [.047, .088, .129];
      const litGlass = [.36, .62, .74];
      const profile = [
        [-.69, .18], [.69, .18], [.82, .40], [.82, 1.30],
        [.67, 1.53], [-.67, 1.53], [-.82, 1.30], [-.82, .40],
      ];
      const ends = [
        [-3.54, end === 'tail' ? .78 : .96],
        [-2.96, 1], [2.96, 1], [3.54, end === 'nose' ? .78 : .96],
      ];
      const section = ([z, scale]) => profile.map(([x, y]) => [x * scale, .87 + (y - .87) * scale, z]);
      const rings = ends.map(section);
      for (let j = 0; j < rings.length - 1; j++) {
        for (let k = 0; k < profile.length; k++) {
          const i = (k + 1) % profile.length;
          quad(rings[j][k], rings[j][i], rings[j + 1][i], rings[j + 1][k], shell, 1);
        }
      }
      for (const [ring, reverse] of [[rings[0], true], [rings[3], false]]) {
        for (let k = 1; k + 1 < ring.length; k += 2) {
          const face = [ring[0], ring[k], ring[k + 1], ring[k + 2]];
          quad(...(reverse ? face.reverse() : face), inset, 1);
        }
      }
      for (const side of [-1, 1]) {
        block(side * .825, .62, 0, .03, .12, 6.04, color, 2);
        for (const z of [-2.39, -1.44, -.49, .49, 1.44, 2.39]) {
          block(side * .83, 1.08, z, .032, .41, .73, inset, 1);
          block(side * .852, 1.09, z, .012, .29, .60, litGlass, 2);
        }
        for (const z of [-1.91, 1.91]) {
          block(side * .842, .81, z, .027, .87, .24, color, 1);
          block(side * .86, 1.10, z, .018, .27, .10, litGlass, 2);
        }
        for (const z of [-2.40, 2.40]) {
          block(side * .53, .15, z, .31, .30, .65, inset, 1);
        }
      }
      block(0, 1.57, 0, .86, .1, 3.9, track, 1);
      if (end) {
        const sign = end === 'nose' ? 1 : -1;
        block(0, 1.07, sign * 3.548, 1.13, .34, .031, litGlass, 2);
        for (const x of [-.42, .42]) block(x, .66, sign * 3.55, .23, .12, .04, sign > 0 ? white : red, 2);
      }
    });
  }

  const lines=globalThis.MidnightNetwork.lines;
  const door=capture(()=>block(0,0,0,.035,.83,.28,[.23,.30,.35],1));
  const fleet=lines.map(line=>({line,cars:['nose',null,'tail'].map(end=>buildCar(line.color,end)),
    distant:capture(()=>{block(0,.74,0,1.6,1.18,6.95,[.28,.35,.42],1);
      for(const x of [-.81,.81])block(x,.99,0,.03,.30,5.75,line.color,2);})}));
  return function trains(out,seconds,pose){
    for(const {line,cars,distant} of fleet){
      const time=seconds;
      for(let n=0;n<line.trains;n++){
        const {d,doors}=line.schedule(time+n*line.period/line.trains);
        cars.forEach((mesh,i)=>{
          const p=line.path.sample(d+7.32*(1-i));
          const distance=Math.hypot(p.x-pose.e[0],p.z-pose.e[2]);
          if(distance>110)return;
          append(out,distance<43?mesh:distant,p.x,line.height,p.z,p.yaw);
          if(distance>25)return;
          for(const sign of [-1,1])for(const half of [-1,1]){
            const dz=1.9+half*(.16+.27*doors),dx=.868*sign;
            append(out,door,p.x+dx*Math.cos(p.yaw)+dz*Math.sin(p.yaw),line.height+.8,
              p.z-dx*Math.sin(p.yaw)+dz*Math.cos(p.yaw),p.yaw);
          }
        });
      }
    }
  };
};
