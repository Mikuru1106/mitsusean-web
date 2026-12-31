// Hiding the controls must leave the framing unchanged. The separate manual
// immersion button still selects the close camera and stays on until dismissed.
export function focusControls(dialog){
  const body=document.body
  const reveal=document.getElementById('resume-ui')
  const picker=document.getElementById('period-picker')
  let enabled=false, timer, dragging=false
  const blocked=()=>!enabled || dialog.open || picker?.open || dragging || document.hidden ||
    document.activeElement?.matches('#quick input') ||
    body.classList.contains('quiet') || body.classList.contains('visiting')

  function hide(){
    if(!blocked())body.setAttribute('data-idle','')
  }
  function show(){
    clearTimeout(timer)
    body.removeAttribute('data-idle')
    if(blocked())return
    timer=setTimeout(hide,3000)
  }
  // The transparent button catches the first tap before the controls return.
  // A touch over the cat, cup or portrait must not also activate that hotspot.
  reveal.addEventListener('click',show)
  document.addEventListener('pointermove',e=>{
    if(e.pointerType!=='touch' && !e.buttons)show()
  },{passive:true})
  document.addEventListener('pointerdown',e=>{
    dragging=e.target.matches('input[type=range]')
    if(!body.hasAttribute('data-idle'))clearTimeout(timer)
  },{passive:true})
  document.addEventListener('pointerup',()=>{
    dragging=false
    // On a phone the synthetic click can land on the portrait if the
    // wake layer disappears at pointerup. Keep it until its own click.
    if(!body.hasAttribute('data-idle'))show()
  },{passive:true})
  document.addEventListener('pointercancel',()=>{dragging=false;show()},{passive:true})
  if(picker){
    picker.addEventListener('toggle',show)
    document.getElementById('quick')?.addEventListener('focusout',show)
    document.documentElement.addEventListener('pointerleave',e=>{
      if(e.pointerType==='mouse' && !e.buttons)hide()
    })
  }
  document.addEventListener('wheel',show,{passive:true})
  document.addEventListener('keydown',e=>{
    const hidden=body.hasAttribute('data-idle')
    show()
    if(hidden && ['Enter',' ','Tab','Escape'].includes(e.key)){
      e.preventDefault()
      document.getElementById('start').focus({preventScroll:true})
    }
  },true)
  document.addEventListener('visibilitychange',show)
  dialog.addEventListener('close',show)
  new MutationObserver(show).observe(body,{attributes:true,attributeFilter:['class']})
  return active=>{
    enabled=active
    show()
  }
}
