/* Session-local ambience. The seed is never transmitted or used to identify a visitor. */
(() => {
  const key='midnight.city-weather';
  function session(){
    let seed;
    try{seed=Number(sessionStorage.getItem(key));}catch{}
    if(!seed){
      seed=Math.floor(Math.random()*2147483646)+1;
      try{sessionStorage.setItem(key,String(seed));}catch{}
    }
    return seed;
  }
  function settings(seed) {
    let state=seed>>>0;
    const next=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
    return {windowPhase:next()*Math.PI*2,haze:.92+next()*.16,railRate:.88+next()*.23,
      railOffset:next()*14,trafficOffset:next()*17,trafficRate:.9+next()*.20,editorialOffset:next()*17};
  }
  globalThis.MidnightAmbience={session,settings};
})();
