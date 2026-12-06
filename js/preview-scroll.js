/* The in-chat frame translates gestures onto the same avenue as native page scroll. */
window.MidnightScroll = function (root, state) {
  root.addEventListener('wheel', event=>{
    if (state.locked() || event.ctrlKey || event.metaKey ||
        Math.abs(event.deltaX)>Math.abs(event.deltaY)) return;
    const unit=event.deltaMode===1?16:event.deltaMode===2?state.height():1;
    const current=state.value();
    const next=Math.max(0,Math.min(state.max,current+event.deltaY*unit/(state.height()*.78)));
    if (next===current) return;
    event.preventDefault();
    state.move(next);
  },{passive:false});

  let gesture=null;
  root.addEventListener('touchstart',event=>{
    gesture=null;
    if (event.touches.length!==1 || state.locked()) return;
    const {clientX,clientY}=event.touches[0];
    gesture={x:clientX,y:clientY,distance:0,claimed:false};
  },{passive:true});
  root.addEventListener('touchmove',event=>{
    if (!gesture || event.touches.length!==1) { gesture=null; return; }
    const {clientX,clientY}=event.touches[0], dy=gesture.y-clientY;
    if (!gesture.claimed) {
      if (Math.abs(dy)<9 || Math.abs(dy)<Math.abs(gesture.x-clientX)) return;
      if ((state.value()===0&&dy<0)||(state.value()===state.max&&dy>0)) {
        gesture=null;
        return;
      }
      gesture.claimed=true;
    }
    if (event.cancelable) event.preventDefault();
    gesture.distance=dy;
  },{passive:false});
  root.addEventListener('touchend',()=>{
    if (gesture?.claimed && Math.abs(gesture.distance)>=34 && !state.locked()) {
      state.move(state.active()+Math.sign(gesture.distance));
    }
    gesture=null;
  },{passive:true});
  root.addEventListener('touchcancel',()=>{gesture=null;},{passive:true});
};
