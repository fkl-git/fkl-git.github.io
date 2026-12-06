/* Small local index. Prepared only when the discovery interface is opened. */
(() => {
  const fold=value=>String(value||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const terms=value=>fold(value).match(/[\p{L}\p{N}]+/gu)||[];
  const textFor=entry=>[
    entry.summary,entry.creator,entry.status,entry.readingStatus,entry.citation,
    ...(entry.blocks||[]).flatMap(b=>[b.text,b.caption,...(b.items||[]),...(b.columns||[]),...(b.rows||[]).flat()]),
    ...(entry.notes||[]).map(n=>n.text),...(entry.media||[]).map(m=>m.caption),
  ].filter(Boolean).join(' ').replace(/\[\^[a-z0-9-]+\]/g,'');
  function excerpt(text,tokens) {
    const lower=fold(text);
    const index=tokens.map(t=>lower.indexOf(t)).filter(i=>i>=0).sort((a,b)=>a-b)[0]||0;
    const start=index>70?text.indexOf(' ',index-65)+1:0;
    const end=text.length>start+174?text.lastIndexOf(' ',start+174):text.length;
    return (start?'…':'')+text.slice(start,Math.max(end,start+1))+(end<text.length?'…':'');
  }
  function build(data) {
    const docs=data.entries.map(entry=>{
      const text=textFor(entry);
      return {entry,text,title:fold(entry.title+' '+entry.label),summary:fold(entry.summary),
        keywords:fold([entry.category,entry.creator,entry.format,data.sections[entry.section]?.label,
          ...(entry.keywords||[]),...(entry.search?.aliases||[])].filter(Boolean).join(' ')),body:fold(text)};
    });
    return function search(query,{section='',from='',to='',format='',saved}={}) {
      const tokens=[...new Set(terms(query))].slice(0,12);
      const phrase=fold(query).trim();
      const results=[];
      for(const row of docs){
        const e=row.entry;
        if(section==='archive'?e.visibility!=='archived':section&&e.section!==section)continue;
        if(format&&e.format!==format||saved&&!saved.has(e.id))continue;
        if((from||to)&&(!e.date||from&&e.date<from||to&&e.date>to))continue;
        let score=e.featured?3:0, matched=true;
        for(const token of tokens){
          const found=(row.title.includes(token)?16:0)+(row.keywords.includes(token)?8:0)
            +(row.summary.includes(token)?5:0)+(row.body.includes(token)?2:0);
          if(!found){matched=false;break;}
          score+=found;
        }
        if(!matched)continue;
        if(phrase&&row.title.includes(phrase))score+=20;
        if(e.visibility==='archived'&&section!=='archive')score-=1;
        results.push({entry:e,score,excerpt:tokens.length?excerpt(row.text,tokens):e.summary});
      }
      return results.sort((a,b)=>b.score-a.score||(b.entry.date||'').localeCompare(a.entry.date||'')||a.entry.title.localeCompare(b.entry.title));
    };
  }
  globalThis.MidnightSearch={build};
})();
