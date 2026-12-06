/* Low-volume traffic turns and roof equipment share the city geometry helpers. */
window.MidnightEnvironment = function ({block,capture,append}, config) {
  const steel = [.15,.19,.23], dark = [.045,.063,.082], lamp = [.45,.63,.74];
  const equipment = config.landmarks.flatMap(site => (site.roof || []).map(roof => ({
    x:site.x+roof.x,y:roof.y,z:site.z+roof.z,
  })));
  for (const {x,y,z} of equipment) {
    block(x,y+.22,z,1.65,.44,1.38,steel,1);
    block(x,y+.49,z,1.15,.12,1.02,dark,1);
    block(x,y+.34,z+.70,.39,.045,.025,lamp,2);
    for (let j=-2;j<=2;j++) block(x+j*.21,y+.18,z+.70,.12,.08,.035,dark,1);
    block(x+.73,y+.72,z-.48,.19,.77,.19,steel,1);
  }
  const rotor = capture(() => {
    block(0,0,0,.87,.032,.145,steel,1);
    block(0,0,0,.145,.032,.87,steel,1);
    block(0,.04,0,.16,.08,.16,lamp,1);
  });
  function rooftop(out,seconds,camZ,dense) {
    if (!dense) return;
    equipment.forEach(({x,y,z},i)=>{
      if (z < camZ-58 || z > camZ+4) return;
      append(out,rotor,x,y+.59,z,seconds*(i%2 ? -.65 : .52)+i);
    });
  }
  return {rooftop};
};
