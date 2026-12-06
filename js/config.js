/* Editorial content and world layout. See README.md for editing examples. */
globalThis.MidnightConfig = {
  chapterColors: [
    [.35, .61, 1], [.24, .83, 1], [.57, .45, 1], [.74, .85, 1],
  ],
  // Coordinates are [x, height, z]. Camera travel goes down negative z.
  // These keys are used in code only.
  landmarks: [
    { chapter: 'arrival', label: 'Arrival', form: 'spire', x: 16.2, z: -42, color: [.39, .66, 1],
      bounds: {w:10.4,d:8.7,h:49}, connections:['writing'],
      roof:[{x:2.7,y:29,z:-1.8}],
      camera: {
        view:{x:2,y:22,distance:41,fov:59,mobileFov:69,aim:[-4,-1.6],mobileAim:[0,-3.5]},
        approach:{x:5,y:23,distance:23,fov:56,mobileFov:67},
      } },
    { chapter: 'research', label: 'Research', form: 'terraces', x: 14.4, z: -89, color: [.25, .76, .99],
      bounds: {w:10.2,d:9,h:36}, connections:['experiments','writing'],
      screen: { y: 23.4, front: 4.5, w: 8.6, h: 3.6, feed:'rotate', seconds:12, sections:['research','library'] },
      roof:[{x:2.9,y:28.52,z:1.1}],
      camera: {
        view:{x:2.7,y:23,distance:34,fov:59,mobileFov:69,aim:[-6,-3],mobileAim:[0,-5]},
        approach:{x:7,y:24,distance:20.5,fov:54,mobileFov:68},
      } },
    { chapter: 'writing', label: 'Writing', form: 'split', x: -15.1, z: -150, color: [.65, .48, 1],
      bounds: {w:10.5,d:9,h:39}, connections:['research','experiments'],
      screen: { y: 23.7, front: 4.5, w: 8.6, h: 3.6, feed:'recent', sections:['writing'] },
      roof:[{x:2.65,y:33.92,z:-.8}],
      camera: {
        view:{x:-2.6,y:23,distance:34,fov:58,mobileFov:69,aim:[7.8,-3],mobileAim:[0,-5]},
        approach:{x:-7,y:24,distance:20,fov:54,mobileFov:68},
      } },
    { chapter: 'experiments', label: 'Projects', form: 'cantilever', x: 14.5, z: -208, color: [.46, .87, .92],
      bounds: {w:13.1,d:9,h:42}, connections:['research','writing'],
      screen: { y: 24.4, front: 4.5, w: 8.6, h: 3.6, feed:'announcement', sections:['projects','currently'] },
      roof:[{x:4.2,y:42.1,z:-1.1}],
      camera: {
        view:{x:3,y:23,distance:35,fov:59,mobileFov:69,aim:[-4.8,-3],mobileAim:[0,-5]},
        approach:{x:7,y:24,distance:20,fov:54,mobileFov:68},
      } },
  ],
  discoveries:[
    {id:'arrival-crown',chapter:'arrival',label:'the stepped crown',point:[14.3,29.0,-37.45],
      title:'The stepped crown',text:'The tower narrows in five setbacks. The mast gives the city a fixed point while everything below it moves.',
      view:{x:3,y:30,distance:35,fov:55,mobileFov:69,aim:[-6,5.3],mobileAim:[0,2]}},
    {id:'research-rail',chapter:'research',label:'the elevated railway',point:[6.5,6,-85.4],
      title:'Two lines',text:'The elevated tracks carry trains in opposite directions. Their staggered schedules keep the avenue moving across several blocks.'},
    {id:'writing-bridge',chapter:'writing',label:'the tower bridge',point:[-13.7,29.7,-145.7],
      title:'Between the towers',text:'The split landmark is joined by two bridges. The reading facade sits below them, facing the avenue.'},
    {id:'projects-terrace',chapter:'experiments',label:'the overhanging terrace',point:[14,31.5,-203],
      title:'Over the street',text:'The upper floors step out past the supporting shaft, leaving a darker recess above the Projects display.'},
  ],
  camera: {
    // Pair-specific choices are shared in both directions along that connection.
    routes: {
      'arrival:writing':{duration:2400,lift:11,crosswind:4,turn:6},
      'experiments:research':{duration:2380,lift:12,crosswind:-5,turn:-6},
      'experiments:writing':{duration:1720,lift:8,crosswind:3,turn:5},
      'research:writing':{duration:1800,lift:7,crosswind:-4,turn:-5},
    },
    defaultRoute:{duration:1650,lift:7,crosswind:2,turn:4},
    approach:{duration:970,lift:2.7,crosswind:-1.2,turn:3},
  },
};
