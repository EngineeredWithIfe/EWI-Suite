;(()=>{
const el=id=>document.getElementById(id),found=el('found'),status=el('scanStatus'),clear=el('clearList')
for(const paired of [true,false]){
 el(paired?'pairTab':'soloTab').onclick=()=>{
 el('soloPanel').hidden=paired;el('pairPanel').hidden=!paired
 el('soloTab').setAttribute('aria-selected',String(!paired));el('pairTab').setAttribute('aria-selected',String(paired))
 }
}
const media=/\.(?:mp4|m4a|mp3|m4v|webm|mov|wav|aac|ogg|flac|jpe?g|png|webp|avif|gif|heic|pdf|zip|vtt|srt)$/i
let reserved=0
const urls=new Set(),resolved=new Set(),objects=new Set()
function safe(s,base){
 try{const u=new URL(s,base);if(u.protocol==='https:'&&!u.username&&!u.password&&!/^(?:localhost|\[|\d+\.)|\.(?:local|internal)$/i.test(u.hostname))return u}catch{}
}
function append(parent,tag,label){
 const x=document.createElement(tag);x.textContent=label;parent.append(x);return x
}
function link(parent,label,u){
 const a=append(parent,'a',label);a.href=u;a.rel='noopener noreferrer';a.target='_blank';return a
}
function file(row,u,type='',bytes=0){
 if(resolved.has(u.href)){append(row,'span','Already listed.');return}
 resolved.add(u.href)
 const name=u.pathname.split('/').pop()||'file',info=append(row,'span',u.hostname+' · '+name+(bytes?' · '+(bytes/1048576).toFixed(1)+' MB':''))
 const button=append(row,'button','Prepare download')
 const direct=()=>{button.remove();const a=link(row,'Open original file ↗',u.href);a.className='saveNow';append(row,'span','Use your browser’s Save or Share menu. This file is too large for in-memory saving or the host controls delivery.')}
 if(bytes>96*1048576)return direct()
 button.onclick=async()=>{
 button.disabled=true;button.textContent='Preparing…'
 try{
 const r=await fetch(u.href,{credentials:'omit',referrerPolicy:'no-referrer'})
 if(!r.ok||!r.body||Number(r.headers.get('Content-Length'))>96*1048576||/html|javascript|svg|mpegurl/i.test(r.headers.get('Content-Type')||'')){await r.body?.cancel();return direct()}
 const chunks=[],reader=r.body.getReader();let n=0
 for(;;){
 const {value,done}=await reader.read();if(done)break
 n+=value.length
 if(n+reserved>96*1048576){await reader.cancel();return direct()}
 chunks.push(value);button.textContent='Preparing · '+(n/1048576).toFixed(1)+' MB'
 }
 if(!n||!row.isConnected)throw Error()
 const blob=new Blob(chunks,{type:'application/octet-stream'}),path=URL.createObjectURL(blob)
 objects.add(path);reserved+=n
 const a=link(row,'Save to device · '+(n/1048576).toFixed(2)+' MB',path)
 a.download=media.test(name)?name:'reel.'+({'video/mp4':'mp4','audio/mpeg':'mp3','image/jpeg':'jpg','image/png':'png','video/webm':'webm'}[type]||'bin')
 a.removeAttribute('target');a.className='saveNow';button.remove()
 a.onclick=()=>setTimeout(()=>{URL.revokeObjectURL(path);if(objects.delete(path))reserved-=n;a.replaceWith(button);button.disabled=false;button.textContent='Prepare again'},60000)
 }catch{direct()}
 }
}
async function scan(u,row){
 const ctrl=new AbortController(),tm=setTimeout(()=>ctrl.abort(),12000)
 const expected=media.test(u.pathname)
 try{
 const response=await fetch(u.href,{signal:ctrl.signal,credentials:'omit',referrerPolicy:'no-referrer'})
 if(!response.ok)throw Error()
 const type=(response.headers.get('Content-Type')||'').split(';')[0],size=Number(response.headers.get('Content-Length'))
 if(/mpegurl/i.test(type)&&!/\.m3u$/i.test(u.pathname))throw Error()
 if(/^(video|audio|image)\//.test(type)&&!type.includes('svg')&&!type.includes('mpegurl')||expected&&type==='application/octet-stream'||type==='application/pdf'||type==='application/zip'){
 await response.body?.cancel();return file(row,u,type,size)
 }
 if(size>3000000||!response.body)throw Error()
 const reader=response.body.getReader(),decoder=new TextDecoder();let raw='',count=0
 while(true){const v=await reader.read();if(v.done)break;count+=v.value.length;if(count>3000000){await reader.cancel();throw Error()}raw+=decoder.decode(v.value,{stream:true})}
 const links=new Set()
 function take(value,force=false){const a=value&&safe(value,response.url);if(a&&(media.test(a.pathname)||force&&!/\.m3u8$|\.mpd$/i.test(a.pathname)))links.add(a.href)}
 if(/\.m3u$/i.test(u.pathname)&&!raw.includes('#EXT-X-')){
 for(const line of raw.split(/\r?\n/))if(line&&!line.startsWith('#'))take(line.trim())
 }else if(type==='text/html'){
 // Only read metadata strings. Never insert the remote page into this document.
 for(const [tag] of raw.matchAll(/<(?:meta|video|audio|source)\s[^>]{0,5000}>/gi)){
 const attrs=Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*["']([^"']*)["']/g)].map(x=>[x[1].toLowerCase(),x[2].replace(/&amp;/g,'&')]))
 if(/^og:(video|audio|image)(:secure_url|:url)?$/.test(attrs.property))take(attrs.content)
 if(!/^<meta/i.test(tag))take(attrs.src,true)
 }
 }
 if(!links.size)throw Error()
 for(const entry of [...links].slice(0,100))file(row,new URL(entry))
 if(links.size>100)append(row,'span','First 100 entries shown.')
 }catch{
 if(expected)return file(row,u)
 append(row,'span','No browser-readable media found. Check the link or use the source’s own download option.')
 link(row,'Open original post ↗',u.href)
 }finally{clearTimeout(tm);ctrl.abort()}
}
el('linkList').onsubmit=async e=>{
 e.preventDefault()
 const input=el('links'),queue=[],btn=e.target.querySelector('button')
 let skipped=0
 for(const x of input.value.trim().split(/\s+/)){
 const u=safe(x)
 if(!u||urls.has(u.href)||queue.length>=100){skipped++;continue}
 urls.add(u.href);queue.push(u)
 }
 const total=queue.length
 btn.disabled=clear.disabled=true;clear.hidden=false
 status.textContent='Checking '+total+' links…'
 async function worker(){
 while(queue.length){
 const u=queue.shift(),row=append(found,'article','')
 append(row,'b',u.hostname)
 await scan(u,row)
 }}
 await Promise.all([worker(),worker(),worker()])
 status.textContent=total+' checked · '+resolved.size+' file links in results'+(skipped?' · '+skipped+' skipped (duplicate, invalid or over 100)':'')
 btn.disabled=clear.disabled=false
}
clear.onclick=()=>{objects.forEach(x=>URL.revokeObjectURL(x));objects.clear();reserved=0;urls.clear();resolved.clear();found.replaceChildren();el('links').value=status.textContent='';clear.hidden=true}
})()
