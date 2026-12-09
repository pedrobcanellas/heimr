// Motion is optional: all state changes work with reduced motion enabled.
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const motionToken = name => getComputedStyle(document.documentElement).getPropertyValue(`--motion-${name}`).trim();
export const motionDuration = name => Number.parseFloat(motionToken(name));
const motionEnabled = () => !motionPreference.matches;
export function playMotion(element, frames, duration=motionDuration('view')) {
  if (!element || !motionEnabled() || !element.animate) return null;
  return element.animate(frames,{duration,easing:motionToken('ease')});
}
export function enterView(element, distance=10) {
  playMotion(element,[{opacity:0,transform:`translateY(${distance}px)`},{opacity:1,transform:'translateY(0)'}],motionDuration('view'));
}
export function showLayer(dialog) {
  if(dialog.open)return;
  dialog.classList.remove('closing');
  dialog.showModal();
}
export function closeLayer(dialog, after=()=>{}) {
  if(!dialog.open || dialog.classList.contains('closing')) return;
  const finish=()=>{dialog.close();dialog.classList.remove('closing');after();};
  if(!motionEnabled()||typeof dialog.animate!=='function'){finish();return;}
  const style=getComputedStyle(dialog), start={opacity:style.opacity,transform:style.transform};
  dialog.classList.add('closing');
  let animation;try{animation=dialog.animate([start,{opacity:0,transform:'translateY(16px) scale(.975)'}],{duration:motionDuration('close'),easing:motionToken('exit'),fill:'forwards'});}catch{finish();return;}
  animation.finished.then(()=>{finish();animation.cancel();},()=>{if(dialog.open)finish();});
}
export function installLayerEvents(dialog) {
  dialog.addEventListener('cancel',event=>{event.preventDefault();closeLayer(dialog);});
}
// FLIP: calculate displacement from the actual layout, not estimated row heights.
function reorderLayout(list,row,before) {
  const others=[...list.children].filter(el=>el!==row);
  const previous=new Map(others.map(el=>[el,el.getBoundingClientRect().top]));
  list.insertBefore(row,before);
  for(const el of others){
    el.getAnimations().forEach(a=>a.cancel());
    const dy=previous.get(el)-el.getBoundingClientRect().top;
    if(Math.abs(dy)>1)playMotion(el,[{transform:`translateY(${dy}px)`},{transform:'translateY(0)'}],motionDuration('reorder'));
  }
}
export function createReorderController({root,commit,announce}) {
  let drag=null;
  const clear=()=>{
    if(!drag)return;
    const d=drag;drag=null;cancelAnimationFrame(d.frame);
    d.ghost.remove();d.row.classList.remove('drag-source');document.body.classList.remove('is-dragging');
    if(root.hasPointerCapture(d.pointer))root.releasePointerCapture(d.pointer);
    return d;
  };
  function restore(d){for(const id of d.original){const el=[...d.list.children].find(r=>r.dataset.entryId===id);if(el)d.list.append(el);} }
  function cancel(){const d=clear();if(d)restore(d);}
  function update(){
    const d=drag;if(!d)return;
    const top=d.y-d.offsetY;
    d.ghost.style.transform=`translate3d(0,${top-d.top}px,0)`;
    const rows=[...d.list.children].filter(el=>el!==d.row);
    // Compare layout boxes (not transient animation transforms).
    const before=rows.find(el=>d.y<el.offsetTop+d.list.getBoundingClientRect().top+el.offsetHeight/2);
    const next=before||null;
    if(d.row.nextElementSibling!==next)reorderLayout(d.list,d.row,next);
  }
  function tick(){
    if(!drag)return;
    const y=drag.y;const edge=65;
    const speed=y<edge?-Math.min(16,(edge-y)*.28):y>innerHeight-edge?Math.min(16,(y-innerHeight+edge)*.28):0;
    if(speed){window.scrollBy(0,speed);update();}
    drag.frame=requestAnimationFrame(tick);
  }
  root.addEventListener('pointerdown',e=>{
    const handle=e.target.closest('.drag-handle');if(!handle||e.button!==0||drag)return;
    const row=handle.closest('[data-entry-id]'),list=row.parentElement;
    if(list.children.length<2)return;
    e.preventDefault();handle.focus({preventScroll:true});
    const rect=row.getBoundingClientRect(),ghost=row.cloneNode(true);
    ghost.removeAttribute('id');ghost.removeAttribute('data-entry-id');ghost.setAttribute('aria-hidden','true');ghost.inert=true;ghost.classList.add('drag-ghost');
    Object.assign(ghost.style,{top:`${rect.top}px`,left:`${rect.left}px`,width:`${rect.width}px`,height:`${rect.height}px`});
    document.body.append(ghost);row.classList.add('drag-source');document.body.classList.add('is-dragging');
    drag={handle,row,list,ghost,pointer:e.pointerId,top:rect.top,offsetY:e.clientY-rect.top,y:e.clientY,original:[...list.children].map(r=>r.dataset.entryId)};
    root.setPointerCapture(e.pointerId);drag.frame=requestAnimationFrame(tick);
  });
  root.addEventListener('pointermove',e=>{if(drag&&e.pointerId===drag.pointer){drag.y=e.clientY;update();}});
  root.addEventListener('pointerup',e=>{
    if(!drag||e.pointerId!==drag.pointer)return;
    const d=clear(),ids=[...d.list.children].map(r=>r.dataset.entryId),id=d.row.dataset.entryId;
    const dy=d.y-d.offsetY-d.row.getBoundingClientRect().top;
    if(ids.join()===d.original.join()){playMotion(d.row,[{transform:`translateY(${dy}px)`},{transform:'translateY(0)'}],motionDuration('settle'));return;}
    commit(ids,id,dy);
  });
  root.addEventListener('pointercancel',cancel);root.addEventListener('lostpointercapture',cancel);
  window.addEventListener('blur',cancel);
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&drag){e.preventDefault();cancel();announce('Reorder canceled.');return;}
    const handle=e.target.closest?.('.drag-handle');if(!handle||!['ArrowUp','ArrowDown'].includes(e.key)||drag)return;
    e.preventDefault();const row=handle.closest('[data-entry-id]'),list=row.parentElement,rows=[...list.children];
    const i=rows.indexOf(row),j=i+(e.key==='ArrowUp'?-1:1);if(j<0||j>=rows.length)return;
    [rows[i],rows[j]]=[rows[j],rows[i]];commit(rows.map(r=>r.dataset.entryId),row.dataset.entryId,0);
  });
  return {cancel};
}
