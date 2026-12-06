/* Hash routes travel with the files on subpaths and need no server rewriting. */
(() => {
  const parse=hash=>{
    if(!hash||hash==='#'||hash==='#arrival')return {type:'place',key:'arrival'};
    const old=hash.slice(1);
    if(['research','writing','experiments'].includes(old))return {type:'place',key:old};
    const m=old.match(/^(place|read)\/([a-z0-9]+(?:-[a-z0-9]+)*)$/);
    return m?{type:m[1],key:m[2]}:{type:'invalid',key:old};
  };
  const hashFor=(type,key)=>'#'+type+'/'+key;
  function start(onChange,{embedded=false}={}) {
    let current=embedded?{type:'place',key:'arrival'}:parse(location.hash);
    let handled=embedded?'':location.hash;
    let suppress=null;
    const dispatch=()=>{
      if(location.hash===handled)return;
      handled=location.hash;
      current=parse(handled);
      const quiet=suppress===handled;
      suppress=null;
      if(!quiet)onChange(current);
    };
    if(!embedded){
      addEventListener('popstate',dispatch);
      addEventListener('hashchange',dispatch);
      if('scrollRestoration' in history)history.scrollRestoration='manual';
    }
    function write(type,key,{replace=false,from}={}) {
      const hash=hashFor(type,key);
      current={type,key};
      if(embedded||location.hash===hash)return;
      history[replace?'replaceState':'pushState']({midnight:true,from:from||null},'',hash);
      handled=hash;
    }
    function leave(place) {
      if(current.type!=='read')return;
      const previous=!embedded&&history.state?.midnight&&history.state.from;
      // Only traverse history if our preceding entry is the intended city view.
      if(previous===hashFor('place',place)){
        suppress=previous;
        history.back();
      } else write('place',place,{replace:true});
    }
    return {write,leave,current:()=>current,initial:()=>onChange(current)};
  }
  function localLink(entry,{edition=false,base='./'}={}) {
    return base+(edition?'read/'+entry.slug+'.html':'index.html'+hashFor('read',entry.slug));
  }
  function shareLink(entry,data) {
    return new URL('read/'+entry.slug+'.html',data.publicBase).href;
  }
  globalThis.MidnightRouting={start,parse,hashFor,localLink,shareLink};
})();
