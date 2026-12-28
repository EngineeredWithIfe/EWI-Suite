(()=>{
 const dlg=document.createElement('dialog')
 dlg.className='secret'
 dlg.setAttribute('aria-labelledby','game-title')
 dlg.innerHTML='<h2 id="game-title"></h2><p id="objective"></p><div id="playfield"></div><p role="status"></p><button id="restart">Replay</button> <button id="closeSecret">Close ×</button>'
 document.body.append(dlg)
 const field=dlg.querySelector('#playfield'),msg=dlg.querySelector('[role=status]')
 function play(stars){
   dlg.querySelector('h2').textContent=stars?'Written in the stars':'Heart sync'
   dlg.querySelector('#objective').textContent=stars?'Connect the stars from 1 to 7 to reveal the hidden shape.':'Tap the heart eight times. Aim for one tap per second.'
   field.replaceChildren()
   let count=0
   if(stars){
     const shuffled=[[12,26],[25,76],[38,30],[52,76],[65,26],[80,26],[80,76]]
     field.innerHTML='<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path stroke="#9df7ff" fill="none" stroke-width="1"/></svg>'
     const path=field.querySelector('path')
     msg.textContent='Find star 1'
     shuffled.forEach(([x,y],i)=>{
       const btn=document.createElement('button')
       btn.className='star';btn.style.left=x+'%';btn.style.top=y+'%';btn.textContent=i+1
       btn.onclick=()=>{
         if(i!==count){msg.textContent='Look for '+(count+1)+' next.';return}
         btn.classList.add('caught');btn.disabled=true
         path.setAttribute('d',(path.getAttribute('d')||'')+(i===0||i===5?'M':'L')+x+' '+y)
         count++;msg.textContent=count===7?'WI · With Ife ✦':'Find star '+(count+1)
       }
       field.append(btn)
     })
   }else{
     field.innerHTML='<button id="pulse" aria-label="Tap heartbeat">♥</button>'
     let last=0,sum=0
     msg.textContent='Tap to start'
     field.firstChild.onclick=e=>{
       const now=performance.now()
       if(count)sum+=Math.abs(now-last-1000)
       last=now;count++
       msg.textContent=count+' / 8 beats'
       if(count===8){
         const score=Math.max(0,100-Math.round(sum/70))
         msg.textContent=score+'% sync · '+Math.round(sum/7)+' ms average difference'
         e.currentTarget.disabled=true
       }
     }
   }
   dlg.querySelector('#restart').onclick=()=>play(stars)
   if(!dlg.open)dlg.showModal()
 }
 dlg.querySelector('#closeSecret').onclick=()=>dlg.close()
 document.querySelector('button.brand').onclick=()=>play(true)
 document.querySelector('button.g2').onclick=()=>play(false)
})()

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
     const response=await fetch('after-hours.json?v=2',{signal:controller.signal})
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
 const desk=document.getElementById('deskDoor')
 document.getElementById('bell').onclick=()=>desk.showModal()
 document.getElementById('deskSetup').onclick=()=>{
   desk.close()
   document.getElementById('ewi-run').scrollIntoView({block:'center'})
   document.getElementById('platform').focus({preventScroll:true})
 }
})()
