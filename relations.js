/* Explicit editorial links first, then grounded topic matches. */
(() => {
  const key=value=>String(value||'').toLowerCase().trim();
  const topics=e=>new Set([e.category,...(e.keywords||[])].map(key).filter(Boolean));
  function connect(entries) {
    const records=new Map(entries.map(e=>[e.id,e]));
    const classification=new Map(entries.map(e=>[e.id,topics(e)]));
    const explicit=e=>[
      ...(e.relationships||[]),
      ...(e.related||[]).map(id=>({id,kind:'companion',note:'Selected related reading.'})),
    ].filter(rel=>records.has(rel.id));
    const outbound=new Map(entries.map(e=>[e.id,explicit(e)]));
    function related(entry,limit=5) {
      const chosen=new Map();
      const add=(id,label)=>{if(id!==entry.id&&!chosen.has(id))chosen.set(id,{entry:records.get(id),label});};
      for(const r of outbound.get(entry.id)||[])add(r.id,r.note);
      for(const other of entries){
        if(outbound.get(other.id).some(r=>r.id===entry.id))add(other.id,'Connected publication');
      }
      for(const other of entries){
        const shared=[...(classification.get(entry.id)||[])].filter(term=>classification.get(other.id).has(term));
        if(shared.length>=2)add(other.id,'Shared topics: '+shared.join(', '));
      }
      return [...chosen.values()].slice(0,limit);
    }
    const edges=[];
    const seen=new Set();
    for(const from of entries)for(const r of explicit(from)){
      const to=records.get(r.id);
      if(from.chapter===to.chapter)continue;
      const pair=[from.chapter,to.chapter].sort();
      const id=pair.join(':');
      if(seen.has(id))continue;
      seen.add(id);edges.push({places:pair,from:from.title,to:to.title,note:r.note});
    }
    return {records,related,edges};
  }
  globalThis.MidnightRelations={connect};
})();
