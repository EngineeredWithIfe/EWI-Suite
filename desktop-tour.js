// Deterministic screen recording simulation. Every visual is derived from the playhead.
window.setupDesktopTour=function(el,update){
 const screen=el('desktopFilm'),g=screen.getContext('2d'),guide=el('guide'),play=el('playFilm'),seek=el('seekFilm')
 const white='#fff',ink='#162138',gray='#697388',blue='#146deb',mint='#83e9c9'
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 const starts=[0,7,16,22,29,32.8,36],names=['Download','Extract','Copy','Search','Paste','Checks','Launch']
 let t=0,last=0,frame=0,running=false,chapter=-1,os,mac,win,term,files,cmd,launcher
 function rect(x,y,w,h,c,r=0){
   g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=c;g.fill()
 }
 function text(v,x,y,size=21,color=ink,weight=500,align='left',mono=false){
   g.font=weight+' '+size+'px '+(mono?'Menlo,Consolas,monospace':'-apple-system,BlinkMacSystemFont,system-ui,sans-serif')
   g.textAlign=align;g.fillStyle=color;g.fillText(v,x,y)
 }
 function center(v,x,y,size,color,weight){text(v,x,y,size,color,weight,'center')}
 function circle(x,y,r,c){g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=c;g.fill()}
 function pane(x,y,w,h,c){
   g.save();g.shadowColor='#07162f70';g.shadowBlur=32;g.shadowOffsetY=13;rect(x,y,w,h,c,19);g.restore()
 }
 function dots(x,y){
   if(mac)['#ff605b','#ffbd44','#28c840'].forEach((c,i)=>circle(x+i*23,y,7,c))
   else text('—    □    ×',x-5,y+5,16,gray)
 }
 function folder(x,y){
   rect(x,y,35,23,'#1483df',5);rect(x,y+6,70,45,'#228fe9',6)
   rect(x,y+11,70,41,'#72ceff',5)
 }
 function clamp(x){return Math.min(1,Math.max(0,x))}
 function ease(x){x=clamp(x);return x*x*(3-2*x)}
 const bg=document.createElement('canvas');bg.width=1080;bg.height=620
 const b=bg.getContext('2d')
 b.fillStyle='#255fab';b.fillRect(0,0,1080,620);b.globalCompositeOperation='source-over'
 for(let i=0;i<6;i++){
   const z=b.createLinearGradient(0,0,1080,560)
   z.addColorStop(0,['#71beff','#c3eaff','#568aff','#034bcc','#2827ae','#111758'][i])
   z.addColorStop(1,['#ffac6d','#ff8376','#ff5377','#b943e2','#5c2ee9','#222872'][i])
   b.fillStyle=z;b.beginPath();b.moveTo(0,i*95-150);b.bezierCurveTo(330,500+i*95,780,-280+i*108,1080,i*90-38);b.lineTo(1080,620);b.lineTo(0,620);b.fill()
 }
 function desktop(app){
   g.drawImage(bg,0,0)
   rect(0,0,1080,34,'#10234077')
   text(app,29,23,17,white,750);text('File     Edit     View     Window     Help',190,23,16,white)
   text('Wi-Fi     100%     9:41 AM',849,23,16,white,600)
   rect(337,539,406,73,'#fff6',21)
   ;[files,'Web','Mail','Notes',term,'↓'].forEach((v,i)=>{
     const x=353+i*64
     rect(x,549,53,53,[blue,white,'#128dea','#fff','#191d27','#3383ed'][i],13)
     if(i===0){
       rect(x,549,26,53,'#7fd6ff',11);circle(x+14,567,2,ink);circle(x+39,567,2,white)
       g.beginPath();g.moveTo(x+11,581);g.quadraticCurveTo(x+25,592,x+43,580);g.strokeStyle=ink;g.lineWidth=2;g.stroke()
     }else if(i===1){
       circle(x+26,575,22,blue);g.save();g.translate(x+26,575);g.rotate(.7);rect(-2,-20,4,40,white);rect(-2,-20,4,20,'#ea4658');g.restore()
     }else if(i===3){rect(x,549,53,14,'#ffd658',6);[574,583,592].forEach(y=>rect(x+7,y,39,1,'#c3c6d2'))}
     else center(i===4?'>_':i===2?'✉':'↓',x+26,584,24,white,700)
   })
 }
 function site(){
   pane(91,58,898,459,white);rect(91,58,898,57,'#edf0f6',17);dots(121,86)
   rect(278,69,524,34,white,10);center('engineeredwithife.github.io/EWI-Suite/',540,92,16,gray,600)
   center('↓',944,94,26,ink,700)
   text('EWI',126,151,23,ink,800);text('Setup',202,151,17,gray);text('◐   Light',870,151,17,gray)
   rect(111,168,858,1,'#dedfe6')
   if(t<1.15){
     center('Engineered With Love.',540,274,52,blue,760)
     center('Built to last.',540,337,52,ink,760)
     center('EWI  /  Engineered With Ife',540,403,20,gray)
     return
   }
   center('Run the Suite on your computer',540,232,37,ink,760)
   const downloading=t>=3&&t<6
   rect(286,265,198,51,ink,26)
   center(downloading?'Downloading…':'↓  Download ZIP',385,298,20,white,640)
   rect(497,265,162,51,'#eff2f7',26);center('▶ Watch setup',578,297,18,ink,600)
   rect(672,265,124,51,'#eff2f7',26);center((mac?'macOS':win?'Windows':'Linux')+'  ▾',734,297,17)
   center('Open the extracted launcher or copy one command for '+term+'.',540,361,20,gray)
   rect(116,389,848,87,'#edf1f7',17)
   text(cmd.slice(0,42)+'…',135,422,18,ink,500,'left',true)
   text('Command preview · Copy gets the entire line',135,450,16,gray)

   const copied=t>=19&&t<29
   rect(693,405,253,55,copied?'#057e67':ink,27)
   center(copied?'✓  Copied':'Copy launch command',819,439,19,white,660)
   if(t>=3&&t<7){
     pane(616,112,345,105,white);text('ewi-suite-….zip',641,151,20,ink,680)
     text(t<5.4?'Saving to Downloads':'✓  Saved in Downloads',641,181,16,gray)
     rect(641,195,290,6,'#e2e7ef',4);rect(641,195,290*clamp((t-3)/2.4),6,blue,4)
   }
 }
 function finder(){
   pane(119,68,842,436,white)
   rect(119,68,219,436,'#e9edf6',17);dots(146,100)
   text('Favorites',142,163,16,gray,650)
   ;['Desktop','Documents','Downloads'].forEach((s,i)=>{
     if(i===2)rect(133,276,189,40,'#cedcf9',9)
     text(s,158,205+i*49,20,i===2?blue:ink,550)
   })
   text('‹   ›',367,113,28,gray)
   text(t>=13.8?'EWI-Suite':'Downloads',447,113,24,ink,700)
   rect(338,139,623,1,'#dee2ec')
   if(t<13.8){
     rect(449,185,60,79,'#e1e6ef',7)
     rect(475,185,8,76,'#8c95a4');rect(454,226,50,24,ink,4);center('ZIP',479,244,16,white,700)
     center('ewi-suite-….zip',479,297,19)
     if(t>=9.6&&t<12.1){
       pane(381,324,455,111,'#f2f5fc');text('Extracting EWI-Suite…',408,368,21)
       rect(409,389,394,9,'#d8ddea',6);rect(409,389,394*clamp((t-9.6)/2.3),9,blue,6)
     }
     if(t>=12.1){folder(727,202);center('EWI-Suite',762,297,19,ink,650)}
     if(!mac&&t>=8.8&&t<9.6){pane(485,238,220,60,white);text(win?'Extract All':'Extract Here',505,276)}
   }else{
     rect(359,169,574,50,blue,10);text(launcher,381,202,21,white,650)
     ;['README.txt','ewi-lens','ewi-reel','ewi-cosmos'].forEach((f,j)=>text(f,381,256+j*49,20,gray))
   }
 }
 function terminal(){
   pane(111,73,858,425,'#101826')
   rect(111,73,858,52,'#293448',16);dots(145,99);center(term,540,106,19,white,650)
   const line=(v,y,c=white)=>text(v,149,y,21,c,500,'left',true)
   line(win?'PS >':'guest@desktop ~ %',175,mint)
   if(t>=31)line(cmd.slice(0,50)+'…',213)
   if(t<32.8)rect(t<31?386:151+51*12.65,t<31?155:194,11,24,white)
   else if(t<36){
     const progress=(t-32.8)/3.2
     ;['Find, verify and extract the Suite','Check Python or install a private copy','Install missing tools and check dependencies'].forEach((msg,i)=>{if(progress*3>=i)line((progress*3>i+.85?'✓  ':'…  ')+msg,270+i*55,mint)})
     rect(149,435,760*progress,7,mint,3)
   }
   else{
     line('EWI Suite   /   Select an app',260,mint)
     line('3)  Lens',306);line('4)  Mind',340);line('5)  Reel',374)
     line('Your choice  ›  '+(t>=38.5?'3':''),424,mint)
     if(t>=39.7)line('Starting Lens at http://localhost:8720',462)
   }
 }
 const waypoints=[[0,393,300],[1,231,144],[1.35,231,144],[2.9,400,295],[4.7,400,295],[5.6,892,184],[6.9,376,567],[7.4,376,567],[8.8,475,224],[9.2,475,224],[9.6,531,268],[11.8,553,383],[13.5,760,231],[14.4,760,231],[15.9,443,570],[16.5,443,570],[18.9,816,428],[20.2,816,428],[22,852,470],[28.8,778,374],[30.4,750,280],[32,750,280],[35.8,858,396],[38.3,288,306],[40.9,352,430],[43.7,704,374]]
 function cursor(){
   let i=waypoints.findIndex(p=>p[0]>t)
   if(i<0)i=waypoints.length
   const [a,x,y]=waypoints[i-1],[end,u,v]=waypoints[i]||[50,x,y],f=ease((t-a)/(end-a))
   g.save();g.translate(x+(u-x)*f,y+(v-y)*f)
   for(const click of [1.1,3,7,8.85,9.2,9.6,13.65,13.8,16,19]){
     const p=(t-click)/.45
     if(p>=0&&p<=1){g.strokeStyle='rgba(31,147,255,'+(1-p)+')';g.lineWidth=4;g.beginPath();g.arc(0,0,6+p*38,0,7);g.stroke()}
   }
   g.fillStyle='#111';g.strokeStyle=white;g.lineWidth=2.3;g.lineJoin='round'
   const arrow=new Path2D('M0 0L1 35L10 26L17 41L24 38L17 23L30 22Z')
   g.stroke(arrow);g.fill(arrow);g.restore()
 }
 function paint(){
   const c=starts.filter(a=>a<=t).length-1
   if(c!==chapter){
     chapter=c
     const steps=[
       ['Option A · Open a file','Choose your computer and Download ZIP. Prefer automatic extraction? Jump to Copy for option B. This animation is a demonstration.'],
       ['Open Downloads in '+files,(mac?'Double-click the ZIP. If Safari already extracted it, open the folder.':win?'Right-click the ZIP and choose Extract All. Choose Downloads.':'Right-click the ZIP and choose Extract Here.')+(os==='linux'?' Choose Run in Terminal for ':' Double-click ')+launcher+'. Jump to Checks.'],
       ['Option B · One command','Skip the ZIP steps. Select your computer and choose Copy launch command. The animation shortens the preview. Copy from the setup page.'],
       ['Open '+term, (mac?'Press ⌘ Space for Spotlight.':win?'Press the Windows key.':'Open the applications menu.')+' Type '+term+' and press Enter.'],
       ['Paste and run','Press '+(mac?'⌘ V':win?'Ctrl + V':'Ctrl + Shift + V')+' to paste the line. Press Enter once, then wait for the menu. The first launch can take longer.'],
       ['Wait for setup','Setup checks your OS and processor, locates or downloads the Suite, then installs missing Python and tools. Allow several minutes. Reopen to retry. Working tools are reused.'],
       ['Launch an app','Type 3 and press Enter to open Lens. Keep this window open. Press Enter here to stop, then R to repair or Q to quit.']
     ]
     el('counter').textContent=(mac?'macOS':win?'Windows':'Linux')+'   /   '+(c+1)+' OF '+names.length
     el('label').textContent=steps[c][0];el('explain').textContent=steps[c][1]
     Array.from(el('filmChapters').children).forEach((btn,i)=>btn.setAttribute('aria-current',String(i===c)))
   }
   desktop(c===1?files:t>=29&&t<41.5?term:mac?'Safari':'Browser')
   if(c===1)finder()
   else if(t<29)site()
   else terminal()
   if(t>=22.7&&t<29){
     rect(0,34,1080,586,'#0005');pane(215,175,650,175,'#f5f8ff')
     const q=term.slice(0,Math.floor((t-23)*3.3))
     text(q|| (mac?'Spotlight Search':'Search'),258,235,32,q?ink:gray)
     if(t>=25){rect(232,268,616,62,blue,12);text('>_   '+term,256,309,23,white,650);text('↵',794,309,27,white)}
   }
   if(t>=41.5){
     pane(87,66,906,453,white);dots(119,101)
     rect(272,83,536,37,'#eef1f7',11);center('localhost:8720',540,109,19,gray)
     circle(540,251,63,'#e4f2ff');circle(540,251,41,blue);circle(540,251,29,white);circle(540,251,19,ink)
     center('Lens',540,366,38,ink,770);center('Running on this computer',540,410,22,'#02785e',600)
   }
   let key=t>=22&&t<23.6?(mac?'⌘  Space':win?'Win':'Search'):t>=27.8&&t<29.5?'Enter ↵':t>=30.5&&t<32.2?(mac?'⌘  V':win?'Ctrl + V':'Ctrl + Shift + V'):t>=32.4&&t<33.7?'Enter ↵':t>=38.2&&t<39.5?'3':t>=39.5&&t<40.7?'Enter ↵':''
   if(key){rect(786,539,270,66,'#111827e8',15);center(key,921,582,26,white,650)}
   cursor()
   seek.value=t
   el('clockFilm').textContent='0:'+String(Math.floor(t)).padStart(2,'0')+' / 0:45'
   play.textContent=running?'Pause':t===45?'Replay':'Play'
   el('prev').disabled=t===0;el('next').disabled=t===45
 }
 function tick(now){
   if(!running)return
   if(now-last>=32){
     t=Math.min(45,t+Math.min(.25,(now-last)/1000)*parseFloat(el('speedFilm').value))
     last=now
     if(t>=45)running=false
     paint()
   }
   if(running)frame=requestAnimationFrame(tick)
 }
 function run(on){
   cancelAnimationFrame(frame);running=on;last=performance.now()
   if(on&&t===45)t=0
   paint()
   if(on)frame=requestAnimationFrame(tick)
 }
 function jump(at){t=at;run(t<45&&running)}
 function reset(){
   os=el('platform').value;mac=os==='mac';win=os==='win'
   files=mac?'Finder':win?'File Explorer':'Files'
   term=el('term').textContent;cmd=el('ewiRunCmd').textContent;launcher=el('launchName').textContent
   chapter=-1;t=0;run(!guide.hidden&&!reduced)
 }
 function toggle(){
   guide.hidden=!guide.hidden
   const btn=el('guideOpen')
   btn.setAttribute('aria-expanded',String(!guide.hidden))
   btn.textContent=guide.hidden?'▶ Watch setup':'Close tutorial ×'
   if(guide.hidden){
     running=false;cancelAnimationFrame(frame);guide.classList.remove('wide')
     document.body.classList.remove('film-open');el('fullFilm').textContent='Expand';btn.focus()
   }else{
     reset();guide.scrollIntoView({block:'start'})
   }
 }
 function expand(){
   const open=guide.classList.toggle('wide')
   document.body.classList.toggle('film-open',open)
   el('fullFilm').textContent=open?'Shrink':'Expand'
 }
 names.forEach((title,i)=>{
   const b=document.createElement('button');b.textContent=(i+1)+' '+title
   b.onclick=()=>jump(starts[i]);el('filmChapters').append(b)
 })
 el('prev').onclick=()=>jump(starts[Math.max(0,chapter-1)])
 el('next').onclick=()=>jump(starts[chapter+1]??45)
 play.onclick=()=>run(!running)
 screen.onclick=play.onclick
 seek.oninput=()=>jump(seek.valueAsNumber)
 el('guideOpen').onclick=el('endFilm').onclick=toggle
 el('fullFilm').onclick=expand
 el('platform').onchange=()=>{update();reset()}
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&running)run(false)})
 document.addEventListener('keydown',e=>{
   if(guide.hidden)return
   if(e.key==='Escape'){guide.classList.contains('wide')?expand():toggle()}
 })
}
