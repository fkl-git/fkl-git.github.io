/* One device, one collection. Storage failures retain the current tab's set. */
(() => {
  const key='midnight.saved.v1';
  function create(storageFactory=()=>localStorage) {
    let stored, persistent=true, saved=new Set();
    try{
      stored=storageFactory();
      const raw=JSON.parse(stored.getItem(key)||'[]');
      if(Array.isArray(raw))saved=new Set(raw.filter(v=>typeof v==='string').slice(0,400));
    }catch{persistent=false;}
    const listeners=new Set();
    function change(){
      if(persistent)try{stored.setItem(key,JSON.stringify([...saved]));}catch{persistent=false;}
      for(const fn of listeners)fn();
    }
    return {
      has:id=>saved.has(id),items:()=>new Set(saved),persistent:()=>persistent,
      toggle(id){if(saved.has(id))saved.delete(id);else if(saved.size<400)saved.add(id);change();return saved.has(id);},
      clear(){saved.clear();change();},
      subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn);},
    };
  }
  async function copy(text,input) {
    try{await navigator.clipboard.writeText(text);return true;}catch{
      if(input){input.hidden=false;input.value=text;input.focus();input.select();}
      return false;
    }
  }
  globalThis.MidnightCollections={create,copy};
})();
