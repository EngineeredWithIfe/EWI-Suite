(() => {
 const el=id=>document.getElementById(id);
 const tabs=Array.from(document.querySelectorAll('.tab'));
 const destinations=tabs.map(t=>[t.textContent,()=>t.click()]);
 const icons=['M2 17l7-8 5 4 8-10M15 3h7v7','M5 3h14v18l-7-5-7 5Z','M1 12h6l3-9 4 18 3-9h6','M4 5h16v16H4zM8 2v6m8-6v6M4 11h16','M4 20V9m8 11V3m8 17v-7','M4 3h16v18H4zM8 8h8m-8 4h8m-8 4h4','M3 7h5m4 0h9M3 17h10m4 0h4M8 5h4v4H8zM13 15h4v4h-4z'];
 tabs.forEach((t,i)=>{
  t.insertAdjacentHTML('afterbegin','<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="'+icons[i]+'"/></svg>');
  t.onkeydown=e=>{
   const next={ArrowRight:i+1,ArrowLeft:i-1,Home:0,End:tabs.length-1}[e.key];
   if(next===undefined)return;
   e.preventDefault();const target=tabs[(next+tabs.length)%tabs.length];target.focus();target.click();
  };
 });
 destinations.push(['Research desk',()=>{tabs[3].click();el('papers').open=true;el('papers').scrollIntoView()}]);
 for(const [name,file] of [['V7 research','engine7'],['V6 report cards','engine6'],['V5 backtest','engine5'],['Compare V1–V3','compare'],['Adaptive replay','adaptive'],['Historical backtest','backtest']]){
  destinations.push([name,()=>location.assign(file+'.html')]);
 }
 const dialog=el('finder'),input=el('jumpQuery');
 function find(){
  const list=el('matches');list.replaceChildren();
  for(const [title,go] of destinations){
   if(!title.toLowerCase().includes(input.value.toLowerCase().trim()))continue;
   const b=document.createElement('button');b.textContent=title;
   b.onclick=()=>{dialog.close();go()};list.append(b);
  }
  if(!list.childElementCount)list.textContent='No matching sections';
 }
 if(!/Mac/.test(navigator.platform))el('jump').querySelector('kbd').textContent='Ctrl K';
 el('jump').onclick=()=>{input.value='';find();dialog.showModal();input.focus()};
 input.oninput=find;
 input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();el('matches').querySelector('button')?.click()}};
 document.addEventListener('keydown',e=>{
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){
   e.preventDefault();if(dialog.open)dialog.close();else el('jump').click();
  }
 });
 const compact=el('compact');
 function density(on){
  document.body.classList.toggle('dense',on);compact.setAttribute('aria-pressed',String(on));
 }
 try{density(localStorage.getItem('etcc.dense')==='1')}catch{}
 compact.onclick=()=>{const on=!document.body.classList.contains('dense');density(on);try{localStorage.setItem('etcc.dense',on?'1':'0')}catch{}};
 window.deskRows=(pool,h)=>{
  const change=a=>a.changes[h],pos=pool.filter(a=>change(a)>0),neg=pool.filter(a=>change(a)<0);
  const summary=el('breadth');summary.replaceChildren();
  const n=pool.length;
  summary.hidden=!n;
  if(n){
   const field=(label,main,detail,tone)=>{
    const box=document.createElement('div');
    for(const [tag,value] of [['small',label],['strong',main],['span',detail]]){
      const element=document.createElement(tag);element.textContent=value;
      if(tone&&tag==='span')element.className=tone;box.append(element);
    }
    summary.append(box);return box;
   };
   const group=field('Breadth · '+h,n+' symbols',pos.length+' up   /   '+neg.length+' down   /   '+(n-pos.length-neg.length)+' flat');
   const bar=document.createElement('div');bar.className='balance';
   for(const [items,tone] of [[pos,'green'],[neg,'red']]){
    const part=document.createElement('div');part.style.width=(items.length/n*100)+'%';part.style.background='var(--'+tone+')';bar.append(part);
   }
   group.append(bar);
   for(const [label,item,tone] of [['Top gainer',pos[0],'up'],['Top decliner',neg[0],'down']]){
    const box=field(label,item?.symbol||'—',item?(change(item)>0?'+':'')+change(item).toFixed(2)+'%'+(item.saved?' · saved':''):'None',tone);
    const values=item?.closes?.slice(-30);
    if(!values||values.length<2||!values.every(Number.isFinite))continue;
    const lo=Math.min(...values),range=Math.max(...values)-lo||1;
    const points=values.map((p,i)=>[i*110/(values.length-1),34-31*(p-lo)/range].join(',')).join(' ');
    box.insertAdjacentHTML('beforeend','<figure class="'+tone+'"><svg viewBox="0 0 110 38"><polyline points="'+points+'" stroke="currentColor" stroke-width="2" fill="none"/></svg><figcaption>'+values.length+' closes</figcaption></figure>');
   }
  }
  const q=el('query').value.trim().toLowerCase(),side=el('side').value;
  const result=(side==='up'?pos:side==='down'?neg:pool).filter(a=>[a.symbol,a.name,a.sector].join(' ').toLowerCase().includes(q));
  const sort={rise:(a,b)=>change(b)-change(a),fall:(a,b)=>change(a)-change(b),score:(a,b)=>b.score.total-a.score.total,name:(a,b)=>a.symbol.localeCompare(b.symbol)}[el('order').value];
  if(sort)result.sort(sort);
  el('count').textContent=result.length+' of '+n;
  return result;
 };
})();
window.addEventListener('DOMContentLoaded',()=>{if(location.hash==='#plan')document.querySelector('[data-tab=plan]').click();});
