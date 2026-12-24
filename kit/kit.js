'use strict';
const el=s=>document.querySelector(s),tools=['Create QR','Scan QR image','JSON formatter','Base64 text','URL component','Word count','Change case','Clean lines'],box=el('#controls'),statusBox=el('#status'),out=el('#out')
let current=0,revision=0
function menu(){
 const query=el('#find').value.trim().toLowerCase()
 el('nav').innerHTML=tools.map((name,i)=>name.toLowerCase().includes(query)?'<button class="'+(current===i?'active':'')+'" onclick="choose('+i+')">'+name+'</button>':'').join('')||'<small>No matching tool</small>'
}
function choose(i){
 revision++;current=i;menu();el('h2').textContent=tools[i];statusBox.textContent='';out.value='';el('#result').hidden=i===0
 const actions=[[],[],['Format','Minify'],['Encode','Decode'],['Encode','Decode'],[],['Uppercase','Lowercase','Sentence case'],['Trim lines','Unique lines','Remove blanks']][i]
 box.innerHTML=i===1?'<p>Choose a PNG, JPEG or WebP image. Scanned links stay as plain text.</p><input type=file accept="image/png,image/jpeg,image/webp" aria-label="Choose QR image">':'<label>'+(i===0?'Website or plain text':'Input')+'<textarea id=src placeholder="Paste here…" spellcheck=false></textarea></label><div class=row>'+actions.map((a,k)=>'<button onclick="convert('+k+')">'+a+'</button>').join('')+'<button onclick="choose(current)">Clear</button></div>'+(i===0?'<div id=qr>Enter text to generate a code</div>':'')
 if(i===1)box.querySelector('input').onchange=scan
 else el('#src').oninput=()=>{out.value='';statusBox.textContent='';if(i===0||i===5)convert(0)}
}
function make(value){
 const slot=el('#qr');slot.replaceChildren()
 if(!value){slot.textContent='Enter text to generate a code';return}
 if(new TextEncoder().encode(value).length>2300)throw Error('Shorten the text to fit a QR code.')
 const qr=qrcode(0,'M');qr.addData(value,'Byte');qr.make()
 const n=qr.getModuleCount(),size=(n+8)*8,c=document.createElement('canvas'),ctx=c.getContext('2d')
 c.width=c.height=size;c.setAttribute('aria-label','QR preview');ctx.fillStyle='white';ctx.fillRect(0,0,size,size);ctx.fillStyle='black'
 for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(qr.isDark(y,x))ctx.fillRect((x+4)*8,(y+4)*8,8,8)
 slot.append(c)
 for(let ext of ['png','svg']){
  const a=document.createElement('a');a.className='download';a.download='EWI-QR.'+ext;a.textContent='Save '+ext.toUpperCase()
  a.href=ext==='png'?c.toDataURL():'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(qr.createSvgTag(8,32));slot.append(a)
 }
}
async function scan(e){
 const id=++revision,file=e.target.files[0];statusBox.textContent='';out.value='';if(!file)return
 const link=URL.createObjectURL(file)
 try{
  if(file.size>25000000)throw Error('Choose an image below 25 MB.')
  const img=new Image();img.src=link;await img.decode();if(id!==revision)return
  const scale=Math.min(1,2200/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*scale);c.height=Math.round(img.height*scale)
  const ctx=c.getContext('2d');ctx.drawImage(img,0,0,c.width,c.height)
  const r=jsQR(ctx.getImageData(0,0,c.width,c.height).data,c.width,c.height)
  if(!r)throw Error('No readable code found. Try cropping around the code with a white margin.')
  out.value=r.data
 }catch(err){if(id===revision)statusBox.textContent=err.message}finally{URL.revokeObjectURL(link)}
}
function convert(k){
 const s=el('#src').value;statusBox.textContent='';out.value=''
 try{
  if(current===0)return make(s)
  if(current===2){const obj=JSON.parse(s,(key,v)=>{if(typeof v==='number'&&(!Number.isFinite(v)||Number.isInteger(v)&&!Number.isSafeInteger(v)))throw Error('Large numeric value. Quote long identifiers to avoid rounding.');return v});out.value=JSON.stringify(obj,null,k?0:2)}
  if(current===3)out.value=k?new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(s),c=>c.charCodeAt(0))):btoa(Array.from(new TextEncoder().encode(s),n=>String.fromCharCode(n)).join(''))
  if(current===4)out.value=k?decodeURIComponent(s):encodeURIComponent(s)
  if(current===5)out.value=(s.trim()?s.trim().split(/\s+/).length:0)+' whitespace-separated words\n'+Array.from(s).length+' Unicode code points\n'+(s?s.split('\n').length:0)+' lines'
  if(current===6)out.value=k===0?s.toUpperCase():k===1?s.toLowerCase():s.toLowerCase().replace(/(^|[.!?]\s+)\s*\p{L}/gu,v=>v.toUpperCase())
  if(current===7){let rows=s.split('\n');out.value=(k===0?rows.map(v=>v.trim()):k===1?[...new Set(rows)]:rows.filter(v=>v.trim())).join('\n')}
 }catch(err){statusBox.textContent=err.message||'Check the input and try again.'}
}
el('#find').oninput=menu
el('#copy').onclick=async()=>{try{await navigator.clipboard.writeText(out.value);statusBox.textContent='Copied.'}catch{out.select();statusBox.textContent='Use your device’s Copy command.'}}
el('#save').onclick=()=>{const a=document.createElement('a');a.download='EWI-Kit.txt';a.href=URL.createObjectURL(new Blob([out.value],{type:'text/plain'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)}
choose(0)
