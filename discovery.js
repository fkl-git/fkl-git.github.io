/* Search, atlas, library and personal collection share one quiet browsing surface. */
(() => {
  const escape=()=>MidnightEditorial.escape;
  const formats=['Books','Papers','Magazines','Essays','Films','Podcasts','Reports','Other'];
  function create(panel,{data,world,graph,store,read,visit,pose,embedded}) {
    const $=selector=>panel.querySelector(selector);
    const shell=$('[data-discovery-content]'),announce=$('[data-discovery-status]');
    let mode='search', index, filter={}, limit=10, clearing=false;
    const sectionOptions=()=>Object.entries(data.sections).map(([id,s])=>[id,s.label]).concat([['archive','Archive']]);
    const option=(values,blank)=>'<option value="">'+blank+'</option>'+values.map(([id,label])=>'<option value="'+escape()(id)+'">'+escape()(label)+'</option>').join('');
    function setMode(next) {
      mode=next;filter={};clearing=false;limit=10;
      for(const control of panel.querySelectorAll('[data-discovery-tab]')){
        control.setAttribute('aria-pressed',String(control.dataset.discoveryTab===mode));
      }
      const headings={search:'Search the city',atlas:'City atlas',library:'Library',collection:'Your collection'};
      $('#discoveryTitle').textContent=headings[mode];
      announce.textContent='';
      if(mode==='atlas'){
        shell.innerHTML='<div class="atlas-layout"><div class="atlas-frame" data-map></div><div class="atlas-key">'+
          '<p><i class="key-dot"></i> Your position</p><p><i class="key-line"></i> Editorial connection</p><p>Blue · Line A<br>Ochre · Line B<br>Stops meet at Central station.</p>'+
          '<details><summary>Connected publications</summary><ul data-atlas-relations></ul></details></div></div>';
        MidnightAtlas.mount(shell,world,data,graph,pose(),visit);
        $('details').open=panel.clientWidth>=700;
        return;
      }
      index ||= MidnightSearch.build(data);
      shell.innerHTML=(mode==='collection'?'<p class="collection-note" data-collection-note></p>':'')+
        (mode==='library'?'<p class="discovery-deck">Sources and references from the work published here.</p>':'')+
        '<form data-filter-form class="discovery-filters">'+
        (mode!=='collection'?'<label class="query-label">Find '+(mode==='search'?'a subject or title':'a resource')+
          '<input type="search" name="query" autocomplete="off" placeholder="'+(mode==='search'?'Try public finance':'Search the library')+'"></label>':'')+
        '<div class="filter-row">'+(mode==='library'?'<label>Format <select name="format">'+
          option(formats.map(v=>[v,v]),'All formats')+'</select></label>':
          '<label>Section <select name="section">'+option(sectionOptions(),'All sections')+'</select></label>')+
        (mode==='search'?'<label>From <input type="date" name="from"></label><label>Through <input type="date" name="to"></label>':'')+
        '</div></form><div data-results></div>';
      if(mode==='collection'){
        shell.insertAdjacentHTML('beforeend','<div class="collection-clear"><button type="button" data-clear>Clear collection</button><span data-clear-confirm hidden>Remove every saved entry? <button type="button" data-confirm>Clear</button><button type="button" data-cancel>Keep</button></span></div>');
        $('[data-clear]').onclick=()=>{
          clearing=true;$('[data-clear]').hidden=true;$('[data-clear-confirm]').hidden=false;$('[data-cancel]').focus();
        };
        $('[data-confirm]').onclick=()=>{store.clear();setMode('collection');panel.querySelector('[data-discovery-tab="collection"]').focus();};
        $('[data-cancel]').onclick=()=>{clearing=false;$('[data-clear]').hidden=false;$('[data-clear-confirm]').hidden=true;$('[data-clear]').focus();};
      }
      const form=$('[data-filter-form]');
      form.addEventListener('submit',event=>event.preventDefault());
      form.addEventListener('input',()=>{
        filter=Object.fromEntries(new FormData(form));limit=10;display();
      });
      form.addEventListener('keydown',event=>{
        if(event.key!=='ArrowDown' || event.target.name!=='query')return;
        const first=$('[data-result-read]');
        if(first){event.preventDefault();first.focus();}
      });
      display();
    }
    function display() {
      if(!index||mode==='atlas')return;
      const collection=mode==='collection', library=mode==='library';
      const saved=store.items();
      const results=index(filter.query||'',{...filter,section:library?'library':filter.section,saved:collection?saved:undefined});
      const missing=collection?[...saved].filter(id=>!graph.records.has(id)):[];
      if(collection){
        $('[data-collection-note]').textContent=store.persistent()
          ?'Saved on this device. Your collection is not synchronized.'
          :'Browser storage is unavailable. Your collection lasts until this tab closes or refreshes.';
        if(!clearing)$('[data-clear]').hidden=!saved.size;
      }
      const output=$('[data-results]'),e=escape();
      announce.textContent=results.length+(results.length===1?' result':' results');
      const invalid=filter.from&&filter.to&&filter.from>filter.to;
      if(invalid){output.innerHTML='<p class="discovery-empty">The end date must be on or after the start date.</p>';return;}
      const items=results.slice(0,limit).map(({entry:item,excerpt})=>{
        const label=[data.sections[item.section]?.label,item.format,item.date,item.visibility==='archived'?'Archive':null,library&&item.featured?'Featured':null].filter(Boolean).join(' · ');
        const related=graph.related(item,1)[0]?.entry;
        return '<li class="discovery-result"><p class="result-meta">'+e(label)+'</p>'+
          '<button type="button" class="result-title" data-result-read="'+e(item.id)+'">'+e(item.title)+'</button>'+
          '<p>'+e(excerpt)+'</p><div class="result-actions">'+
          '<button type="button" data-result-place="'+e(item.chapter)+'">Visit the building</button>'+
          (!embedded?'<a href="./read/'+e(item.slug)+'.html">Read without the city</a>':'')+
          (related?'<button type="button" data-result-read="'+e(related.id)+'">Related: '+e(related.label)+'</button>':'')+
          (collection?'<button type="button" data-result-remove="'+e(item.id)+'">Remove</button>':'')+
          '</div></li>';
      });
      output.innerHTML=(items.length?'<ol class="discovery-results">'+items.join('')+'</ol>':
        '<p class="discovery-empty">'+(collection&&!saved.size?'Nothing saved yet. Save a publication from its reading room.':library?'No resources in this selection. Try another format.':'No matching entries. Try fewer terms or clear the filters.')+'</p>')+
        (missing.length?'<div class="unavailable-saved"><p>Some saved entries are no longer available.</p>'+missing.map(id=>'<button type="button" data-result-remove="'+e(id)+'">Remove unavailable entry: '+e(id)+'</button>').join('')+'</div>':'')+
        (results.length>limit?'<button type="button" data-more>Show more results</button>':'');
      for(const button of output.querySelectorAll('[data-result-read]')){
        button.onclick=()=>read(button.dataset.resultRead,button);
      }
      for(const button of output.querySelectorAll('[data-result-place]'))button.onclick=()=>visit(button.dataset.resultPlace);
      for(const button of output.querySelectorAll('[data-result-remove]'))button.onclick=()=>{
        store.toggle(button.dataset.resultRemove);display();($('[data-result-remove]')||panel.querySelector('[data-discovery-tab="collection"]')).focus();
      };
      const more=$('[data-more]');
      if(more)more.onclick=()=>{limit+=10;display();output.querySelectorAll('.result-title')[limit-10]?.focus();};
      output.onkeydown=event=>{
        if(!['ArrowUp','ArrowDown'].includes(event.key))return;
        const controls=[...output.querySelectorAll('.result-title')];
        const current=controls.indexOf(event.target);
        if(current<0)return;
        event.preventDefault();
        if(current===0&&event.key==='ArrowUp'&&$('input[name="query"]'))$('input[name="query"]').focus();
        else controls[Math.max(0,Math.min(controls.length-1,current+(event.key==='ArrowDown'?1:-1)))]?.focus();
      };
    }
    for(const tab of panel.querySelectorAll('[data-discovery-tab]'))tab.onclick=()=>setMode(tab.dataset.discoveryTab);
    return {open(next){
      setMode(next);panel.scrollTop=0;
      const target=$('input[name="query"]')||panel.querySelector('[data-discovery-tab="'+next+'"]');
      target?.focus();
      if(document.activeElement!==target)requestAnimationFrame(()=>{
        if(panel.classList.contains('open')&&target?.isConnected)target.focus();
      });
    }};
  }
  globalThis.MidnightDiscovery={create};
})();
