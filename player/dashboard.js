(()=>{
'use strict';
const $=id=>document.getElementById(id),defaults={extension:true,play:'Z',full:'F',mute:'M',focus:'G',back:'J',forward:'L',step:10,percent:true,recovery:true};
const labels={play:'Play / pause',full:'Full screen',mute:'Mute / unmute',focus:'Focus player',back:'Skip backward',forward:'Skip forward'};
const actions=Object.keys(labels),localKey='ewi-player-browser-v1';
const options=location.protocol==='chrome-extension:';
let saved={...defaults},draft,connected=options,dirty=false;
try{Object.assign(saved,JSON.parse(localStorage.getItem(localKey)||'{}'))}catch{}
const note=s=>$('notice').textContent=s;
function mode(){
 $('connection').textContent=connected?'Extension connected':'Preview only';
 $('mode').textContent=(draft.extension?'Enabled':'Disabled')+(connected?' in this profile':' on the test player');
}
function fill(x){draft={...x};for(const k of actions)$(k).value=x[k];$('enabled').checked=x.extension;$('step').value=x.step;$('percent').checked=x.percent;$('recovery').checked=x.recovery;mode()}
function changed(){dirty=true;mode();note('Changes pending. Save to apply.')}
for(const [k,label] of Object.entries(labels)){
 const l=document.createElement('label');l.className='binding';l.textContent=label;const span=document.createElement('span'),kbd=document.createElement('kbd');kbd.textContent='Ctrl +';const s=document.createElement('select');s.id=k;s.setAttribute('aria-label',label);
 s.add(new Option('Off',''));for(const key of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ')s.add(new Option(key,key));
 s.onchange=()=>{const prev=draft[k],next=s.value,other=actions.find(n=>n!==k&&next&&draft[n]===next);if(other){draft[other]=prev;$(other).value=prev}draft[k]=next;changed();if(other)note('Swapped '+label+' and '+labels[other]+'. Save to apply.')};
 span.append(kbd,s);l.append(span);$('bindings').append(l)
}
for(const sec of [5,10,15,20,30,60])$('step').add(new Option(sec+' seconds',sec));
$('step').onchange=()=>{draft.step=Number($('step').value);changed()};
for(const id of ['enabled','percent','recovery'])$(id).onchange=()=>{draft[id==='enabled'?'extension':id]=$(id).checked;changed()};
fill(saved);
let request=0;
function bridge(type,value){
 if(options)return chrome.runtime.sendMessage({type,value});
 return new Promise(resolve=>{
  const token=String(++request);
  function receive(e){if(e.source===window&&e.origin===location.origin&&e.data?.channel==='ewi-player-reply'&&e.data.token===token){window.removeEventListener('message',receive);clearTimeout(timer);resolve(e.data.result)}}
  const timer=setTimeout(()=>{window.removeEventListener('message',receive);resolve(null)},2000);
  window.addEventListener('message',receive);window.postMessage({channel:'ewi-player-settings',type,value,token},location.origin)
 })
}
async function commit(){
 const next={...draft};let success=false;
 try{
  if(connected){
   const r=await bridge('saveSettings',next);
   if(!r?.ok)throw Error('Extension unavailable. Refresh this page before saving.');
   success=true
  }
  localStorage.setItem(localKey,JSON.stringify(next));
  saved=next;dirty=false;note(success?'Saved in this browser. Video tabs update within a few seconds.':'Saved for this preview. Install the extension to use on other sites.')
 }catch(e){note(e.message)}
}
$('enabled').onchange=()=>{draft.extension=$('enabled').checked;mode();commit()};
$('save').onclick=commit;$('reset').onclick=()=>{fill(defaults);changed()};
if(options){$('setup').hidden=true;document.querySelector('header a').href='https://engineeredwithife.github.io/EWI-Suite/'}
async function init(){
 const r=await bridge('getSettings').catch(()=>null);
 if(r?.ok){connected=true;saved=r.value;if(!dirty)fill(saved);else mode();note('Changes apply to this browser profile.')}
 else if(!options)note('Try the controls below or install the extension.')
}
init();
const v=$('clip');function update(){$('counter').textContent=Math.floor(v.currentTime)+' s / 40 s';$('feedback').textContent=(v.paused?'Paused':'Playing')+' · '+(v.muted?'Muted':'Unmuted')}
for(const e of ['timeupdate','volumechange','pause','play','loadedmetadata'])v.addEventListener(e,update);
update();
document.addEventListener('keydown',async e=>{
 if(!saved.extension||e.metaKey||e.shiftKey||e.altKey||e.target.closest?.('input,select,button,textarea,[contenteditable]'))return;
 const arrow=!e.ctrlKey&&['ArrowLeft','ArrowRight'].includes(e.code)&&(document.activeElement===v||document.fullscreenElement);
 if(!arrow&&!e.ctrlKey)return;
 const number=saved.percent&&/^(Digit|Numpad)[0-9]$/.test(e.code);
 const act=number?'jump':arrow?(e.code==='ArrowLeft'?'back':'forward'):actions.find(k=>saved[k]&&e.code==='Key'+saved[k]);
 if(!act)return;e.preventDefault();if(e.repeat&&!['back','forward'].includes(act))return;
 try{
 if(act==='jump')v.currentTime=v.duration*Number(e.code.slice(-1))/10;
 if(act==='play')v.paused?await v.play():v.pause();
 if(act==='mute')v.muted=!v.muted;
 if(act==='full')document.fullscreenElement?await document.exitFullscreen():await v.requestFullscreen();
 if(act==='focus')v.focus();
 if(['back','forward'].includes(act))v.currentTime=Math.min(v.duration,Math.max(0,v.currentTime+(act==='back'?-1:1)*(arrow?5:saved.step)));
 update()
 }catch{note('Focus the loaded video and try again.')}
},true)
})();
