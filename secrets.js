// Paint a local still immediately. Only the hovered link gets a running 3D scene.
;(()=>{
 const card=document.createElement('div')
 card.id='arenaPeek';card.setAttribute('aria-hidden','true');card.hidden=true
 const still=new Image();still.src='arena.jpg';still.alt=''
 card.append(still);document.body.append(card)
 function hide(){
   card.hidden=true
   card.querySelector('iframe')?.remove()
 }
 function show(e){
   if(e.pointerType==='touch'||!card.hidden)return
   const rect=e.currentTarget.getBoundingClientRect(),w=Math.min(innerWidth-28,440,innerHeight*.56),h=w*760/1080
   card.style.width=w+'px';card.style.left=Math.max(14,Math.min(innerWidth-w-14,rect.left+(rect.width-w)/2))+'px'
   card.style.top=Math.max(8,rect.bottom+h+25<innerHeight?rect.bottom+14:rect.top-h-14)+'px'
   card.hidden=false
   if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
   const frame=document.createElement('iframe')
   frame.title='Kill Ball preview';frame.tabIndex=-1;frame.inert=true
   frame.style.transform='scale('+w/1080+')'
   frame.onload=()=>{if(frame.isConnected)frame.style.opacity=1}
   frame.src='overtime/?preview=1'
   card.append(frame)
 }
 function wire(ball){
 ball.addEventListener('pointerenter',show)
 ball.addEventListener('pointerleave',hide)
 ball.addEventListener('focus',e=>{if(ball.matches(':focus-visible'))show(e)})
 for(const name of ['blur','click','pointercancel'])ball.addEventListener(name,hide)
 }
 document.querySelectorAll('.rim,.last-dot').forEach(wire)
 window.addEventListener('scroll',()=>{if(!document.querySelector('.rim:hover,.last-dot:hover'))hide()},{passive:true})
 for(const name of ['resize','blur','pagehide'])window.addEventListener(name,hide,{passive:true})
 document.addEventListener('keydown',e=>{if(e.key==='Escape')hide()})
})()

;(()=>{
 const modal=document.querySelector('#night'),status=modal.querySelector('span')
 let pending
 modal.querySelector('button').onclick=()=>{
   modal.close()
   window.scrollTo({top:0,behavior:'instant'})
   document.querySelector('header a, header button, .brand')?.focus({preventScroll:true})
 }
 modal.onclose=()=>{pending?.abort();modal.querySelector('iframe')?.remove()}
 document.querySelector('#timecard').onclick=async()=>{
   modal.showModal()
   status.textContent='Clocking in…'
   const controller=pending=new AbortController()
   try{
     const response=await fetch('after-hours.json?v=7',{signal:controller.signal})
     if(!response.ok)throw Error()
     const html=await response.json()
     if(!modal.open||controller.signal.aborted)return
     const frame=document.createElement('iframe')
     frame.title='Shift Ops'; frame.srcdoc=html
     modal.append(frame); status.textContent='Shift Ops'
   }catch(e){if(!controller.signal.aborted)status.textContent='Unable to load. Close and try again.'}
 }
})()

;(()=>{
 const id='ewi-local-v1',incoming=location.hash.match(/^#local-([a-zA-Z0-9_-]{43})$/)
 let enabled=false
 if(incoming)history.replaceState(null,'',location.pathname+location.search)
 async function ready(){
  try{
   const key=incoming?.[1]||localStorage.getItem(id)
   if(!key)return
   const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key))
   if(Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')!=='0fe6641f948613efc8d91962eef0e16bdf46a4372402bf8f52c482bb3f07c2c4')return
   enabled=true
   if(incoming){
    localStorage.setItem(id,key)
    const info=document.createElement('dialog')
    info.innerHTML='<h2>Shortcut enabled</h2><p>Double-click or double-tap EWI at the top left, or press Control + Shift + D to open your Mac’s local dashboard. Keep the local service running.</p><form method="dialog"><button>Done</button></form>'
    document.body.append(info);info.showModal()
   }
  }catch{}
 }
 function openLocal(){
  if(enabled&&!document.querySelector('dialog[open]'))
   window.open('http://localhost:8716/','_blank','noopener,noreferrer')
 }
 ready().then(()=>{
  const logo=document.querySelector('nav .brand')
  if(!enabled||!logo)return
  Object.assign(logo.style,{touchAction:'manipulation',userSelect:'none',webkitUserSelect:'none',cursor:'pointer'})
  let last=null
  logo.addEventListener('click',e=>{
   const now=performance.now()
   if(last!==null&&now-last<=500){
    last=null
    openLocal()
   }else last=now
  })
  window.addEventListener('blur',()=>{last=null})
 })
 document.addEventListener('keydown',e=>{
  if(!enabled||e.repeat||!e.ctrlKey||!e.shiftKey||e.metaKey||e.altKey||e.code!=='KeyD'||e.target.closest('input,textarea,select,[contenteditable]')||document.querySelector('dialog[open]'))return
  e.preventDefault()
  openLocal()
 })
})()
