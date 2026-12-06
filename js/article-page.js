/* Optional controls. All editorial text and links work without this file. */
(() => {
  const save=document.querySelector('[data-page-save]'),button=document.querySelector('[data-page-copy]');
  const field=document.querySelector('[data-page-copy-field]'),status=document.querySelector('[data-page-status]');
  if(!save||!button)return;
  const store=MidnightCollections.create();
  const id=save.dataset.pageSave;
  function sync(){
    const saved=store.has(id);
    save.textContent=saved?'Remove from collection':'Save';
    save.setAttribute('aria-pressed',String(saved));
  }
  save.hidden=button.hidden=false;
  sync();
  save.onclick=()=>{
    const saved=store.toggle(id);
    status.textContent=store.persistent()?(saved?'Saved on this device.':'Removed from this device.'):'Storage unavailable. Changes last for this tab.';
    sync();
  };
  button.onclick=async()=>{
    status.textContent=await MidnightCollections.copy(button.dataset.pageCopy,field)?'Link copied.':'Select and copy the displayed link.';
  };
  const bar=document.createElement('progress');
  bar.className='edition-progress';bar.max=100;bar.setAttribute('aria-label','Reading progress');
  if(document.querySelectorAll('.editorial-article p').length>=8){
    document.body.append(bar);
    const update=()=>{bar.value=100*scrollY/Math.max(1,document.documentElement.scrollHeight-innerHeight);};
    update();addEventListener('scroll',update,{passive:true});
  }
})();
