/* EWI App Switcher — Engineered With Ife (public build)
 * Base-path aware: derives the site root from its own <script src>, so the
 * Home pill and app grid resolve correctly at engineeredwithife.github.io/<repo>/
 * or at any custom domain, with no hard-coded host. Graceful degradation:
 * if this file is unreachable the product renders without the switcher.
 */
(function () {
  if (window.__ewiSwitcher) return; window.__ewiSwitcher = true;

  // Resolve BASE = the directory that holds ewi-switcher.js (the site root).
  function selfSrc() {
    if (document.currentScript && document.currentScript.src) return document.currentScript.src;
    var s = document.getElementsByTagName("script");
    for (var i = s.length - 1; i >= 0; i--)
      if (s[i].src && /ewi-switcher\.js(\?|$)/.test(s[i].src)) return s[i].src;
    return location.href;
  }
  var SELF = selfSrc();
  var BASE = SELF.replace(/[?#].*$/, "").replace(/[^/]*$/, "");   // strip query + filename -> dir
  // Standalone mode: a single engine served on its OWN localhost port (e.g. a
  // downloaded bundle running `python3 serve.py`). Its sibling apps and the
  // suite home don't exist on that port, so links resolve to the public site.
  var STANDALONE = /[?&]standalone=1\b/.test(SELF);
  var PUBLIC_HOME = "https://engineeredwithife.github.io/EWI-Suite/";
  var LINK_BASE = STANDALONE ? PUBLIC_HOME : BASE;
  function u(path) { return LINK_BASE + path; }          // site-relative URL

  var APPS = [
    { name: "EWI Folio", url: u("folio/"), k: "Fo", c: "#157061" },
    { name: "Practice Arcade", url: u("practice-arcade/"), k: "Pa", c: "#157061" },
    { name: "EWI Dock", url: u("dock/"), k: "Dk", c: "#157061" },
    { name: "EWI Trading Command Center", url: u("trading/"), k: "Tr", c: "#157061" },
    { name: "EWI Kit", url: u("kit/"), k: "Kt", c: "#1758cd" },
    { name: "EWI Player", url: u("player/"), k: "Pl", c: "#4250bb" },
    { name: "EWI Home",       url: u(""),               k: "EW", c: "#1d1d1f" },
    { name: "EWI ClipForge",  url: u("clipforge/"),     k: "Cf", c: "#f56300" },
    { name: "EWI Reel",       url: u("reel/"),          k: "Re", c: "#ff2d78" },
    { name: "EWI Mosaic",      url: u("grid/"),          k: "Gr", c: "#12b886" },
    { name: "EWI Cosmos",     url: u("cosmos/"),        k: "Co", c: "#7c5cff" },
    { name: "EWI Numerica",    url: u("matrix/"),        k: "Mx", c: "#f97316" },
    { name: "EWI Foundry",     url: u("forge/"),         k: "Fo", c: "#e87d0d" },
    { name: "EWI Splice",      url: u("cut/"),           k: "Ct", c: "#00d1c7" },
    { name: "EWI Pulse",       url: u("pulse/"),         k: "Pu", c: "#ff375f" },
    { name: "EWI Decks",       url: u("dj/"),            k: "DJ", c: "#7c3aed" },
    { name: "EWI Statica",     url: u("stat/"),          k: "St", c: "#4c8dff" },
    { name: "EWI Browser Cloud",  url: u("browser-cloud/"), k: "Bc", c: "#0071e3" },
    { name: "EWI Flow Dictation", url: u("flow-dictation/"),k: "Fd", c: "#8a3ffc" },
    { name: "EWI Cortex",      url: u("mind/"),          k: "Mi", c: "#e30000" },
    { name: "EWI Sight",       url: u("lens/"),          k: "Le", c: "#008009" },
    { name: "EWI Tutor",       url: u("scholar/"),       k: "Sc", c: "#0d9488" },
    { name: "NAVLINQ",        url: "https://apps.apple.com/us/app/navlinq/id6769218514", k: "Nv", c: "#008009" }
  ];

  var HOME_URL = u("");
  // Home = the page whose directory equals BASE (root index). A standalone
  // engine is never the home page, so it always shows the Home pill.
  var pageDir = location.href.replace(/[?#].*$/, "").replace(/[^/]*$/, "");
  var IS_HOME = STANDALONE ? false : (pageDir === BASE);
  var LANE = 48;

  var bodyBg = "", dark = false;
  try {
    bodyBg = getComputedStyle(document.body).backgroundColor || "";
    var rgb = bodyBg.match(/\d+(\.\d+)?/g);
    if (rgb && rgb.length >= 3)
      dark = (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) < 128;
  } catch (e) {}
  var laneBg = dark ? "rgba(18,18,20,.82)" : "rgba(255,255,255,.85)";
  var laneLine = dark ? "#3a3a3c" : "#d2d2d7";
  var ink = dark ? "#f5f5f7" : "#1d1d1f";
  var pillBg = dark ? "rgba(44,44,46,.9)" : "rgba(255,255,255,.9)";
  var pillHover = dark ? "#3a3a3c" : "#f5f5f7";

  var css = document.createElement("style");
  css.textContent =
    (IS_HOME ? "" :
      "#ewi-lane{position:fixed;top:0;left:0;right:0;height:" + LANE + "px;z-index:99990;background:" + laneBg + ";backdrop-filter:saturate(180%) blur(20px);-webkit-backdrop-filter:saturate(180%) blur(20px);border-bottom:1px solid " + laneLine + "}" +
      "body{padding-top:" + LANE + "px !important}") +
    "#ewi-sw{position:fixed;top:7px;right:14px;z-index:99999;font-family:-apple-system,BlinkMacSystemFont,'SF Pro Text','Helvetica Neue',Helvetica,Arial,sans-serif}" +
    "#ewi-sw-btn{width:34px;height:34px;border-radius:50%;border:1px solid " + laneLine + ";background:" + pillBg + ";cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0}" +
    "#ewi-sw-btn:hover{background:" + pillHover + "}" +
    "#ewi-sw-btn svg{display:block}" +
    "#ewi-sw-panel{position:absolute;top:42px;right:0;width:264px;background:rgba(255,255,255,.97);backdrop-filter:saturate(180%) blur(20px);border:1px solid #d2d2d7;border-radius:18px;box-shadow:0 12px 40px rgba(0,0,0,.14);padding:14px;display:none;grid-template-columns:repeat(3,1fr);gap:6px}" +
    "#ewi-sw-panel.open{display:grid}" +
    "#ewi-sw-panel a{display:flex;flex-direction:column;align-items:center;gap:6px;padding:10px 4px;border-radius:12px;text-decoration:none;color:#1d1d1f;font-size:11.5px;text-align:center;line-height:1.25}" +
    "#ewi-sw-panel a:hover{background:#f5f5f7}" +
    "#ewi-sw-panel .ic{width:34px;height:34px;border-radius:9px;color:#fff;font-weight:700;font-size:13px;display:flex;align-items:center;justify-content:center;letter-spacing:-.02em}" +
    "#ewi-sw-foot{grid-column:1/-1;text-align:center;font-size:10.5px;color:#6e6e73;padding-top:6px;border-top:1px solid #e8e8ed;margin-top:4px}" +
    "#ewi-home{position:fixed;top:7px;left:14px;z-index:99999;display:inline-flex;align-items:center;gap:7px;height:34px;padding:0 14px 0 10px;border-radius:100px;border:1px solid " + laneLine + ";background:" + pillBg + ";color:" + ink + ";font-family:-apple-system,BlinkMacSystemFont,'SF Pro Text','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:13px;font-weight:600;text-decoration:none;letter-spacing:-.01em}" +
    "#ewi-home:hover{background:" + pillHover + "}" +
    "#ewi-home .hic{width:22px;height:22px;border-radius:6px;background:" + (dark ? "#f5f5f7" : "#1d1d1f") + ";color:" + (dark ? "#1d1d1f" : "#fff") + ";font-size:11px;font-weight:800;display:flex;align-items:center;justify-content:center;letter-spacing:-.03em}" +
    // Responsive: tablets / small laptops tighten the pill; phones collapse the
    // "EWI Home" wordmark to an icon-only circle so the header controls never
    // overlap on small screens. Positioning of the theme + run-locally controls
    // is recomputed from live widths by ewi-runhelp.js, so this stays in sync.
    "@media (max-width:900px){#ewi-home{font-size:12px;padding:0 11px 0 8px;gap:6px}}" +
    "@media (max-width:560px){#ewi-home{font-size:0;gap:0;width:34px;padding:0;justify-content:center}#ewi-home .hic{font-size:11px}}" +
    "@media (pointer:coarse){#ewi-sw-panel a{padding:12px 4px}}";
  document.head.appendChild(css);

  if (!IS_HOME) {
    var lane = document.createElement("div");
    lane.id = "ewi-lane"; lane.setAttribute("aria-hidden", "true");
    document.body.appendChild(lane);
  }

  function isViewportScroller(el) {
    for (var p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      var o = getComputedStyle(p);
      if (/(auto|scroll|overlay)/.test(o.overflowY + " " + o.overflow)) return false;
    }
    return true;
  }
  if (!IS_HOME) try {
    var all = document.querySelectorAll("body *");
    for (var j = 0; j < all.length; j++) {
      var el = all[j];
      if (el.id && el.id.indexOf("ewi-") === 0) continue;
      var st = getComputedStyle(el);
      if (st.position !== "sticky" && st.position !== "fixed") continue;
      var t = parseFloat(st.top);
      if (isNaN(t) || t > 200) continue;
      if (st.position === "sticky" && !isViewportScroller(el)) continue;
      el.style.top = (t + LANE) + "px";
    }
  } catch (e) {}

  var root = document.createElement("div");
  root.id = "ewi-sw";
  var grid = "";
  for (var i = 0; i < APPS.length; i++) {
    var a = APPS[i];
    grid += '<a href="' + a.url + '"' + (/^https?:\/\//.test(a.url) && a.url.indexOf(location.origin) !== 0 ? ' target="_blank" rel="noopener"' : "") + ">" +
            '<span class="ic" style="background:' + a.c + '">' + a.k + "</span>" + a.name + "</a>";
  }
  var dots = "";
  for (var r = 0; r < 3; r++) for (var q = 0; q < 3; q++)
    dots += '<circle cx="' + (4 + q * 6) + '" cy="' + (4 + r * 6) + '" r="1.7" fill="#1d1d1f"/>';
  root.innerHTML =
    '<button id="ewi-sw-btn" aria-label="EWI apps" aria-expanded="false" title="EWI apps">' +
    '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">' + dots + "</svg></button>" +
    '<div id="ewi-sw-panel" role="menu" aria-label="EWI family of apps">' + grid +
    '<div id="ewi-sw-foot">EWI \u2014 Engineered With Ife \u00b7 \u201cIfe\u201d [Yoruba] = \u201cLove\u201d [English]</div></div>';
  document.body.appendChild(root);
{
// Shared local engine. Inputs are numeric features; no text, URLs or account information.
function Intelligence(){
 let wasm,buf
 try{wasm=new WebAssembly.Instance(new WebAssembly.Module(Uint8Array.from(atob('AGFzbQEAAAABBgFgAn9/AAMCAQAFAwEAAQcSAgZtZW1vcnkCAAVkZW5zZQAACm8BbQIBfAN/QYABIQUDQEQAAAAAAAAAACECQQAhAwNAIAIgBSsDACADQQhsKwMAoqAhAiAFQQhqIQUgA0EBaiIDIABJDQALQYAIIARBCGxqIAIgBSsDAKA5AwAgBUEIaiEFIARBAWoiBCABSQ0ACws='),c=>c.charCodeAt(0)))).exports;buf=new Float64Array(wasm.memory.buffer)}catch{}
 const rng=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 function net(seed=317){let r=rng(seed);return [56,36,5].map(n=>Array.from({length:n},()=>r()-.5))}
 function pack(w){let scale=Math.max(.001,...w.flat().map(Math.abs))/127;return {s:scale,v:btoa(String.fromCharCode(...w.flat().map(x=>128+Math.round(x/scale))))}}
 function unpack(p){let a=Array.from(atob(p.v),c=>(c.charCodeAt(0)-128)*p.s);if(a.length!==97||!a.every(v=>Number.isFinite(v)&&Math.abs(v)<30))throw Error('Invalid checkpoint');return [a.slice(0,56),a.slice(56,92),a.slice(92)]}
 function predict(w,input,target,rate=.09){
  let layers=[input]
  for(let k=0;k<3;k++){
   let x=layers[k],n=x.length,m=[8,4,1][k],z=w[k],y=[]
   if(wasm){buf.set(x);buf.set(z,16);wasm.dense(n,m)}
   for(let j=0;j<m;j++){
    let t=wasm?buf[128+j]:z[j*(n+1)+n]
    if(!wasm)for(let i=0;i<n;i++)t+=x[i]*z[j*(n+1)+i]
    y.push(k===2?1/(1+Math.exp(-t)):Math.tanh(t))
   }
   layers.push(y)
  }
  let out=layers[3][0]
  if(target!=null){
   let err=[target-out]
   for(let k=2;k>=0;k--){
    let x=layers[k],n=x.length,next=x.map(()=>0)
    for(let j=0;j<err.length;j++)for(let i=0;i<=n;i++){
     let idx=j*(n+1)+i
     if(i<n)next[i]+=err[j]*w[k][idx]*(1-x[i]*x[i])
     w[k][idx]+=rate*err[j]*(i===n?1:x[i])
    }
    err=next
   }
  }
  return out
 }
 // Evaluate each forecast before its outcome enters the training pool.
 const init=()=>({version:1,n:0,pool:[11,77,97].map(v=>pack(net(v))),scores:[0,0,0,0,0],champ:null,previous:null,moves:[],history:[]})
 function observe(s,x,y,baseline){
  const cand=s.pool.map(unpack),probs=[baseline,s.champ?predict(unpack(s.champ),x):baseline,...cand.map(w=>predict(w,x))]
  s.scores=s.scores.map((v,i)=>v+(probs[i]-y)**2);s.n++
  s.history.push([x,y]);s.history=s.history.slice(-48)
  cand.forEach((w,i)=>{predict(w,x,y,[.04,.12,.25][i]);let old=s.history[(s.n*7+i)%s.history.length];predict(w,old[0],old[1],.04)})
  s.pool=cand.map(pack)
  if(s.n%24===0){
   let [base,live,...scores]=s.scores,best=scores.indexOf(Math.min(...scores)),decision='hold'
   if(s.champ&&live>base+.24){s.previous=s.champ;s.champ=null;decision='rollback'}
   else if(scores[best]+.12<Math.min(live,base)){s.previous=s.champ;s.champ=s.pool[best];decision='promote'}
   s.moves.push({decision,n:s.n,base:base/24,live:live/24,best:scores[best]/24});s.moves=s.moves.slice(-10)
   s.scores.fill(0)
  }
  return probs[1]
 }
 function bandit(arms){
  const total=arms.reduce((a,b)=>a+b.n,0)
  return arms.map(a=>a.n?a.q+Math.sqrt(1.4*Math.log(1+total)/a.n):Infinity)
 }
 function reward(a,y){a.n++;a.q+=(y-a.q)/Math.min(16,a.n)}
 return {net,predict,observe,init,pack,unpack,bandit,reward,rng,backend:wasm?'WASM':'JS'}
}
  // Local, opt-in next-app predictions. Never launch or prefetch a tool.
  (function(){
    var menu=document.getElementById('ewi-sw-panel'),foot=document.getElementById('ewi-sw-foot')
    if(!menu||!foot)return
    var links=Array.from(menu.querySelectorAll('a')),key='ewi-recent-v1'
    if(links.length!==APPS.length)return
    var section=document.createElement('div'),button=document.createElement('button'),label=document.createElement('span')
    menu.style.maxHeight='calc(100dvh - 64px)';menu.style.overflowY='auto'
    section.style.cssText='grid-column:1/-1;display:flex;align-items:center;justify-content:space-between;gap:5px;font-size:11px;color:#334155'
    button.type='button';button.style.cssText='background:#ebf3fa;color:#194c68;border:0;border-radius:7px;padding:6px;font:600 11px system-ui;cursor:pointer'
    section.append(label,button);menu.prepend(section)
    const ai=Intelligence(),modelKey='ewi-order-ai-1'
    function model(){
      try{const s=JSON.parse(localStorage.getItem(modelKey));if(s?.version===1){s.pool.forEach(ai.unpack);if(s.champ)ai.unpack(s.champ);return s}}catch{}
      return ai.init()
    }
    function signals(list,i){
      const k=APPS[i].k,prev=list.at(-1),seen=list.filter(x=>x===k).length
      const trans=list.filter((x,j)=>j&&x===k&&list[j-1]===prev).length
      return [(seen+1)/(list.length+APPS.length),(1+list.lastIndexOf(k))/40,trans/40,+(prev===k),list.slice(-5).filter(x=>x===k).length/5,list.length/40]
    }
    function learn(list,i){
      let s=model(),other=(i+1+(s.n/2)%(APPS.length-1))%APPS.length
      for(const j of [i,other]){
        const x=signals(list,j)
        ai.observe(s,x,+(i===j),x[0]*(APPS.length-1)/(1+x[0]*(APPS.length-2)))
      }
      localStorage.setItem(modelKey,JSON.stringify(s))
    }
    function read(){try{var v=JSON.parse(localStorage.getItem(key));return Array.isArray(v)?v.filter(x=>typeof x==='string'&&APPS.some(a=>a.k===x)).slice(-40):null}catch(e){return null}}
    function render(){
      var list=read(),rank=APPS.map((a,i)=>({i:i,score:0}))
      if(list)list.forEach((code,j)=>{
        var r=rank.find(x=>APPS[x.i].k===code)
        r.score+=Math.pow(.91,list.length-1-j)*(j>0&&list[j-1]===list[list.length-1]?3:1)
      })
      if(list){
        const s=model()
        label.title='EWI Intelligence · '+ai.backend+' · '+(s.champ?'Neural ranking':'Frequency ranking')+' · '+s.n+' observations'
        if(s.champ)rank.forEach(v=>v.score*=.5+ai.predict(ai.unpack(s.champ),signals(list,v.i)))
      }else label.title=''
      var hot=rank.filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,3)
      links.forEach((a,i)=>{var top=hot.findIndex(x=>x.i===i);a.style.order=top<0?'0':String(top-3);a.style.backgroundColor=top<0?'':'#e4f5f2'})
      section.style.order='-5';foot.style.order='1'
      label.textContent=list?(list.length?'Suggested first · local':'Learning locally'):'Adaptive app order'
      button.textContent=list?'Off & clear':'Enable'
      button.title='Uses the last 40 choices and a running local model learned from launcher choices in this browser on this site. No file or page content.'
    }
    button.onclick=function(e){e.stopPropagation();try{if(read()){localStorage.removeItem(key);localStorage.removeItem(modelKey)}else localStorage.setItem(key,'[]');render()}catch(err){label.textContent='Storage unavailable'}}
    links.forEach((a,i)=>a.addEventListener('click',function(){var list=read();if(list)try{learn(list,i);localStorage.setItem(key,JSON.stringify(list.concat(APPS[i].k).slice(-40)))}catch(e){}}))
    document.getElementById('ewi-sw-btn').addEventListener('click',render)
    render()
  })();

}




  if (!IS_HOME) {
    var home = document.createElement("a");
    home.id = "ewi-home"; home.href = HOME_URL; home.title = "EWI Home";
    home.setAttribute("aria-label", "EWI Home");
    home.innerHTML = '<span class="hic">EW</span>EWI Home';
    document.body.appendChild(home);
  }

  var btn = document.getElementById("ewi-sw-btn"), panel = document.getElementById("ewi-sw-panel");
  btn.addEventListener("click", function (e) {
    e.stopPropagation();
    var open = panel.classList.toggle("open");
    btn.setAttribute("aria-expanded", open ? "true" : "false");
  });
  document.addEventListener("click", function () { panel.classList.remove("open"); btn.setAttribute("aria-expanded", "false"); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") { panel.classList.remove("open"); btn.setAttribute("aria-expanded", "false"); } });
})();
