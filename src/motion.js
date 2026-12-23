// Motion is decoration. Focus, selection, routing and confirmation remain native.
export function motion(){
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  document.addEventListener("click",e=>{
    if(reduced.matches)return;
    const button=e.target.closest?.("button");
    if(!button||button.disabled||!button.animate)return;
    const group=button.closest(".seg,.activity-filters");
    if(!group)return;
    const last=group.querySelector(".selected,.active,[aria-pressed=true]");
    if(!last||last===button)return;
    const a=last.getBoundingClientRect(),b=button.getBoundingClientRect();
    if(!a.width||!b.width)return;
    requestAnimationFrame(()=>{
      if(reduced.matches||!button.isConnected||!button.matches(".selected,.active,[aria-pressed=true]"))return;
      const x=a.x-b.x+(a.width-b.width)/2,y=a.y-b.y+(a.height-b.height)/2;
      if(Math.abs(y)>120||Math.abs(x)>400)return;
      // Translate the selection background. Labels and click targets stay still.
      try{button.animate([{transform:'translate('+x+'px,'+y+'px) scaleX('+a.width/b.width+')'},
        {transform:'translate('+x*.13+'px,'+y*.13+'px) scaleX(1.08)',offset:.58},{transform:"none"}],
        {duration:315,easing:"cubic-bezier(.2,.74,.2,1)",pseudoElement:"::before"})}catch{}
    });
  },true);
  const fine=matchMedia("(hover:hover) and (pointer:fine)");
  let prev=null;
  function clear(){if(prev){prev.style.removeProperty("translate");prev=null}}
  document.addEventListener("pointermove",e=>{
    if(reduced.matches||!fine.matches||e.pointerType!=="mouse")return clear();
    const c=e.target.closest?.(".bp-cta,.bp-sign");
    if(c!==prev)clear();
    if(!c)return;
    prev=c;const r=c.getBoundingClientRect();
    c.style.translate=(e.clientX-r.left-r.width/2)*.044+"px "+(e.clientY-r.top-r.height/2)*.07+"px";
  },{passive:true});
  document.addEventListener("pointerleave",clear);
  reduced.addEventListener?.("change",clear);
}
