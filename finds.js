/* Optional things to find are anchored to actual world coordinates. */
(() => {
  function mount(layer,items,onOpen) {
    const pins=items.map(item=>{
      const button=document.createElement('button');
      button.type='button';button.className='city-find';
      button.dataset.find=item.id;button.hidden=true;
      button.setAttribute('aria-label','Inspect '+item.label);
      button.innerHTML='<span aria-hidden="true"></span>';
      button.onclick=()=>onOpen(item,button);
      layer.append(button);
      return {item,button};
    });
    return (project,w,h,chapter,enabled)=>{
      for(const {item,button} of pins){
        const pos=enabled&&item.chapter===chapter&&project(item.point);
        const visible=pos&&pos[0]>=19&&pos[0]<=w-19&&pos[1]>=40&&pos[1]<=h-19;
        button.hidden=!visible;
        if(visible){button.style.left=pos[0]+'px';button.style.top=pos[1]+'px';}
      }
    };
  }
  globalThis.MidnightFinds={mount};
})();
