'use strict';
const WebFeed=(()=>{
 const $=id=>document.getElementById(id);
 const eastern=ms=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(ms));
 const fields='name description currency time open close change close[1] open[1] time[1] close[2] open[2] time[2] RSI SMA50 SMA200 SMA50[1] SMA200[1] ATR ADX MACD.macd MACD.signal MACD.macd[1] MACD.signal[1] relative_volume_10d_calc price_52_week_high price_52_week_low BB.upper BB.lower Stoch.K Stoch.K[1] Perf.3M Perf.6M Perf.5Y Perf.10Y Perf.20Y'.split(' ');
 const finite=Number.isFinite;
 async function get(url,options={},timeout=14000){
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
   try{
    const r=await fetch(url,{...options,credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal});
    if(!r.ok)throw Error('HTTP '+r.status);
    return await r.text();
   }finally{clearTimeout(timer)}
 }
 async function quotes(symbols){
   const index=new Map(symbols.map(s=>[s.replace('-','.'),s]));
   const body=JSON.stringify({filter:[{left:'name',operation:'in_range',right:[...index.keys()]}],range:[0,1000],columns:fields});
   const scan=JSON.parse(await get('https://scanner.tradingview.com/america/scan',{method:'POST',body}));
   const out={},today=eastern(Date.now());
   for(const {d,s} of scan.data){
    const m=Object.fromEntries(fields.map((k,i)=>[k,d[i]])),symbol=index.get(m.name),price=m.close;
    if(!symbol||m.currency!=='USD'||!finite(price)||price<=0||!finite(m.time)||!finite(m.change)||!s.endsWith(':'+m.name))continue;
    const day=eastern(m.time*1000), history=[];
    for(const suffix of ['[2]','[1]','']){
     const t=m['time'+suffix],open=m['open'+suffix],close=m['close'+suffix];
     if(finite(t)&&open>0&&close>0)history.push({day:eastern(t*1000),open,close});
    }
    const atr14=m.ATR,high52w=m.price_52_week_high,upper=m['BB.upper'],lower=m['BB.lower'];
    const macd=m['MACD.macd'],signal=m['MACD.signal'],p=m['MACD.macd[1]'],q=m['MACD.signal[1]'];
    out[symbol]={symbol,name:m.description||symbol,price,day,history,current:day<=today&&Date.parse(today)-Date.parse(day)<=4*86400000,quarter:m['Perf.3M'],changePct:m.change,
     indicators:{closes:history.map(b=>b.close),changes:{'24h':m.change,'6m':m['Perf.6M'],'5y':m['Perf.5Y'],'10y':m['Perf.10Y'],'20y':m['Perf.20Y']},
     sma50:m.SMA50,sma200:m.SMA200,prevSma50:m['SMA50[1]'],prevSma200:m['SMA200[1]'],rsi14:m.RSI,adx14:m.ADX,atr14,atrPct:atr14?100*atr14/price:null,
     high52w,low52w:m.price_52_week_low,nearHighPct:high52w?100*price/high52w:null,volSurge:m.relative_volume_10d_calc,
     gapPct:m.open&&m['close[1]']?100*(m.open/m['close[1]']-1):null,
     macdData:[macd,signal,p,q].every(finite)?{macd,histogram:macd-signal,prevHistogram:p-q}:null,
     boll:upper>lower&&lower>0?{bandwidth:2*(upper-lower)/(upper+lower),pctB:(price-lower)/(upper-lower)}:null,
     stoch:{k:m['Stoch.K'],prevK:m['Stoch.K[1]']},obvSlp:null,roc12:null,maxDD5y:null,cagr5y:finite(m['Perf.5Y'])?100*(Math.pow(1+m['Perf.5Y']/100,.2)-1):null}};
   }
   const latest=out.SPY?.day||Object.values(out).map(x=>x.day).sort().at(-1);
   for(const row of Object.values(out))row.current=row.current&&row.day===latest;
   return out;
 }
 let articles=[];
 async function news(refresh=false){
   if(!refresh&&articles.length)return articles;
   const feeds=[['CNBC','https://www.cnbc.com/id/100003114/device/rss/rss.html'],['MarketWatch','https://feeds.content.dowjones.io/public/rss/mw_topstories']];
   const batches=await Promise.allSettled(feeds.map(async([source,url])=>{
    const xml=new DOMParser().parseFromString(await get(url,{},8500),'application/xml');
    return [...xml.querySelectorAll('item')].map(i=>{
      const field=k=>i.querySelector(k)?.textContent.trim()||'';
      return {headline:field('title'),url:field('link'),datetime:Date.parse(field('pubDate')),source};
    }).filter(i=>/^https:\/\//.test(i.url)&&i.headline&&i.datetime);
   }));
   const items=batches.flatMap(r=>r.value||[]).sort((a,b)=>b.datetime-a.datetime);
   if(items.length)articles=items;
   return items;
 }
 let ranked=[],visible=[];
 const csvHeader=['Symbol','List','Price','Day %','RSI','Score'];
 function filter(){
   const term=$('ticker').value.toUpperCase().trim(),h=$('horizon').value;
   visible=ranked.filter(r=>r[0].includes(term)&&(!h||r[1]===h));
   $('list').replaceChildren();
   for(const row of visible){
    const tr=$('list').insertRow();
    for(const text of row)tr.insertCell().textContent=text;
   }
   $('total').textContent=visible.length+' shown';$('csv').disabled=!visible.length;
 }
 function radar(rows){
   const activity=a=>Math.abs(a.changes['24h'])*a.atrPct*(a.volSurge??1);
   ranked=[['Activity',activity],['Score',a=>a.score.total]].flatMap(([name,score])=>rows.slice().sort((a,b)=>score(b)-score(a)).slice(0,32).map(a=>[a.symbol,name,a.price.toFixed(2),a.changes['24h'].toFixed(2),a.rsi14?.toFixed(1)??'',a.score.total]));
   filter();
 }
 function download(name,body){
   const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([body],{type:'text/plain'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),8000);
 }
 $('csv').onclick=()=>download('etcc-radar.csv',[csvHeader,...visible].map(r=>r.join(',')).join('\n'));
 $('horizon').onchange=$('ticker').oninput=filter;
 const key='etcc.paper.1';
 let records=[];
 try{records=JSON.parse(localStorage.getItem(key)||'[]')}catch{}
 function persist(){
   try{localStorage.setItem(key,JSON.stringify(records))}catch{$('journal-output').before('Storage full or unavailable. Export this plan before leaving.')}
 }
 function savePlan(plan,text){
   if(records.some(r=>r.date===plan.forTradingDay))return;
   records.unshift({date:plan.forTradingDay,created:plan.generatedAt,text,calls:plan.timesheet.filter(t=>!t.noTrade).map(t=>({symbol:t.symbol}))});
   records=records.slice(0,60);persist();journal();
 }
 function grade(quotes){
   const today=eastern(Date.now()),hour=Number(new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hour:'2-digit',hourCycle:'h23'}).format(new Date()));
   for(const r of records){
     if(today<r.date||(today===r.date&&hour<17))continue;
     for(const call of r.calls){
      if(finite(call.change))continue;
      const candle=quotes[call.symbol]?.history.find(c=>c.day===r.date);
      if(candle)call.change=(candle.close/candle.open-1)*100;
     }
   }
   if(records.length)persist();
 }
 function journal(){
   const out=$('journal-output');out.replaceChildren();
   if(!records.length){out.textContent='No paper plans yet. Open Daily Plan to create one.';return}
   const weeks=new Map();
   for(const r of records){
    const d=new Date(r.date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7));
    const key=d.toISOString().slice(0,10);
    if(!weeks.has(key))weeks.set(key,[]);
    weeks.get(key).push(...r.calls.filter(c=>finite(c.change)));
   }
   for(const [week,calls] of weeks){
     const p=document.createElement('p');p.textContent='Week of '+week+' · '+(calls.length?calls.filter(c=>c.change>0).length+' of '+calls.length+' positive · mean '+(calls.reduce((a,c)=>a+c.change,0)/calls.length).toFixed(2)+'%':'No graded calls');out.append(p);
   }
   for(const r of records){
     const box=document.createElement('details'),label=document.createElement('summary'),pre=document.createElement('pre'),btn=document.createElement('button');
     label.textContent=r.date+' · '+r.calls.filter(c=>finite(c.change)).length+' / '+r.calls.length+' graded';
     pre.className='journal-pre';pre.textContent=r.calls.map(c=>c.symbol+'   '+(finite(c.change)?c.change.toFixed(2)+'%':'Ungraded')).join('\n')+'\n\n'+r.text;
     btn.className='btn';btn.textContent='Export record';btn.onclick=()=>download('paper-'+r.date+'.txt',pre.textContent);
     box.append(label,btn,pre);out.append(box);
   }
 }
 return {eastern,quotes,news,radar,savePlan,grade,journal};
})();
