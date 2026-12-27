/* ===========================================================================
   EWI Suite — home-page "keep your copy current" control.

   Renders ONE button on the EWI home page:
     "Download a fresh copy"  — always saves a NEW, version-stamped file
     (ewi-suite-<version>.zip), so it never collides with an older copy.

   The request is cache-busted with the current build version, so a visitor
   who already downloaded an older bundle is guaranteed the newest bytes — the
   fix for "I re-downloaded but the app looks unchanged."

   Honesty note: no web page can reach into a visitor's disk and delete or
   overwrite a file without their consent — that is a hard browser sandbox
   guarantee (~100%, enforced by every major engine). Saving a fresh,
   version-stamped file is the reliable, universally supported path.
   =========================================================================== */
(function () {
  "use strict";
  if (window.__ewiHomeUpdate) return; window.__ewiHomeUpdate = true;

  var SCRIPT_SRC = (document.currentScript && document.currentScript.src) || "";
  function root(path) {
    return SCRIPT_SRC ? new URL(path, SCRIPT_SRC).href : path;
  }
  var ZIP_URL = root("downloads/ewi-suite.zip");
  var VERSION_URL = root("downloads/version.json");

  function injectStyles() {
    if (document.getElementById("ewi-upd-styles")) return;
    var s = document.createElement("style");
    s.id = "ewi-upd-styles";
    s.textContent =
      "#ewi-update .ewi-updbtns{display:flex;gap:14px;justify-content:center;flex-wrap:wrap;margin-top:26px}" +
      ".ewi-updbtn{appearance:none;cursor:pointer;font:inherit;font-weight:600;font-size:15px;" +
      "padding:13px 24px;border-radius:14px;display:inline-flex;align-items:center;gap:10px;" +
      "border:1px solid var(--hair,#d2d2d7);background:var(--bg,#fff);color:var(--ink,#0b0b0c);" +
      "transition:transform .15s ease,filter .15s ease,background .2s ease,border-color .2s ease}" +
      ".ewi-updbtn:hover{transform:translateY(-1px)}" +
      ".ewi-updbtn:active{transform:translateY(0)}" +
      ".ewi-updbtn:focus-visible{outline:2px solid var(--accent,#0071e3);outline-offset:3px}" +
      ".ewi-updbtn.primary{border-color:transparent;color:#fff;background:var(--accent,#0071e3)}" +
      ".ewi-updbtn.primary:hover{filter:brightness(1.07)}" +
      ".ewi-updbtn svg{width:17px;height:17px;flex:none}" +
      ".ewi-updbtn[disabled]{opacity:.6;cursor:progress;transform:none}" +
      "#ewi-update .ewi-updmeta{margin-top:16px;font-size:13px;color:var(--sub,#6e6e73);min-height:1.2em}" +
      "#ewi-update .ewi-updhint{margin-top:6px;font-size:12.5px;color:var(--sub,#6e6e73)}" +
      "@media (prefers-reduced-motion: reduce){.ewi-updbtn{transition:none}}";
    document.head.appendChild(s);
  }

  var DL_ICON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M12 3v12"/><path d="m7 12 5 5 5-5"/><path d="M5 21h14"/></svg>';

  var meta; // status line (aria-live)
  function say(msg) { if (meta) meta.textContent = msg || ""; }

  function fmtBytes(n) {
    if (!n && n !== 0) return "";
    if (n < 1024) return n + " B";
    var kb = n / 1024; if (kb < 1024) return kb.toFixed(0) + " KB";
    return (kb / 1024).toFixed(1) + " MB";
  }

  // Version metadata is optional; the buttons still work without it.
  function loadVersion() {
    return fetch(VERSION_URL, { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }
  function versionTag(v) {
    return (v && v.version) ? String(v.version) : String(Date.now());
  }
  function bust(url, v) {
    return url + (url.indexOf("?") < 0 ? "?" : "&") + "v=" + encodeURIComponent(versionTag(v));
  }

  function anchorDownload(url, filename) {
    var a = document.createElement("a");
    a.href = url; a.download = filename; a.rel = "noopener";
    document.body.appendChild(a); a.click();
    setTimeout(function () { if (a.parentNode) a.parentNode.removeChild(a); }, 1500);
  }

  function freshCopy(v) {
    var url = bust(ZIP_URL, v);
    var name = "ewi-suite-" + versionTag(v) + ".zip";
    anchorDownload(url, name);
    say("Saved a fresh copy: " + name + " — a brand-new file, safe to keep alongside older ones.");
  }

  // --------------------------------------------------------------------------
  // "How to run it" help — the beginner-friendly companion to the download.
  // Most people who download the zip get stuck at the SAME two things: they run
  // a command from the wrong folder ("no such file or directory"), or they paste
  // a note/prompt line into the shell. This card gives them the no-typing path
  // (double-click a launcher) AND a one-line, OS-correct command they can copy.
  // --------------------------------------------------------------------------
  function osKind() {
    var uad = navigator.userAgentData;
    var p = (uad && uad.platform) || navigator.platform || navigator.userAgent || "";
    p = String(p).toLowerCase();
    if (p.indexOf("win") >= 0) return "win";
    if (p.indexOf("mac") >= 0 || p.indexOf("iphone") >= 0 || p.indexOf("ipad") >= 0) return "mac";
    if (p.indexOf("linux") >= 0 || p.indexOf("android") >= 0) return "linux";
    return "mac";
  }

  var LAUNCH_CMD = {"mac": "bash \"$HOME/Downloads/EWI-Suite/Start EWI Suite (Mac).command\"", "linux": "bash \"$HOME/Downloads/EWI-Suite/Start EWI Suite (Linux).sh\"", "win": "& \"$HOME\\Downloads\\EWI-Suite\\Start EWI Suite (Windows).bat\""};
  var LAUNCHER_FILE = {
    mac: "Start EWI Suite (Mac).command",
    linux: "Start EWI Suite (Linux).sh",
    win: "Start EWI Suite (Windows).bat"
  };

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      try {
        var ta = document.createElement("textarea");
        ta.value = text; ta.setAttribute("readonly", "");
        ta.style.position = "absolute"; ta.style.left = "-9999px";
        document.body.appendChild(ta); ta.select();
        var ok = document.execCommand("copy");
        document.body.removeChild(ta);
        ok ? resolve() : reject(new Error("copy failed"));
      } catch (e) { reject(e); }
    });
  }

  function buildRunHelp() {
    injectStyles()
    const sec=document.createElement('section')
    sec.id='ewi-run';sec.className='band'
    sec.innerHTML=`<div class="inner">
      <h2>Run the Suite on your computer</h2>
      <p>Use a desktop computer with Python 3.10 or newer. The first launch may install supporting tools. Market data needs internet access.</p>
      <div class="guide-actions"><button id="zipNow">↓ Download ZIP</button><button id="guideOpen" aria-controls="guide" aria-expanded="false">▶ Setup tutorial</button>
      <select id="platform" aria-label="Computer"><option value="mac">macOS</option><option value="win">Windows</option><option value="linux">Linux</option></select></div>
      <p>Extract the ZIP in Downloads. Open the <b>EWI-Suite</b> folder and double-click <b id="launchName"></b> or run this command in <b id="term"></b>.</p>
      <div class="guide-actions line"><code id="ewiRunCmd" tabindex="0"></code><button id="ewiRunCopy">Copy launch command</button></div>
      <small id="ewiRunMeta" role="status"></small>
      <div id="guide" hidden>
        <small id="counter"></small><h3 id="label"></h3><p id="explain"></p><pre id="demo"></pre>
        <div class="guide-actions"><button id="prev">← Back</button><button id="perform"></button><button id="next">Next →</button></div>
      </div>
      <details><summary>Folder missing or an older menu opened?</summary><p>Keep one current folder named EWI-Suite directly inside Downloads. If the folder is nested or renamed, open the newest folder and double-click its launcher instead. On Windows, install Python with PATH enabled. If prompted for time zone data, run <code>py -3 -m pip install tzdata</code>.</p></details></div>`
    const el=id=>sec.querySelector('#'+id)
    document.getElementById('ewi-update').before(sec)
    el('platform').value=osKind()
    let n=0
    const download=()=>document.getElementById('ewiUpdFresh').click()
    function copy(){
      copyText(el('ewiRunCmd').textContent).then(()=>{
        el('ewiRunMeta').textContent='Copied. Paste in '+el('term').textContent+' and press Enter.'
        if(n===2&&!el('guide').hidden){n++;draw()}
      },()=>{el('ewiRunMeta').textContent='Select the command above and copy it manually.'})
    }
    function draw(){
      const os=el('platform').value,mac=os==='mac',win=os==='win',term=win?'PowerShell':'Terminal'
      el('ewiRunCmd').textContent=LAUNCH_CMD[os]
      el('launchName').textContent=LAUNCHER_FILE[os]
      el('term').textContent=term
      const [title,body,preview,action]=[
        ['Save the Suite','Download the ZIP once and wait for the browser to finish. If you already have it, choose Next.','Downloads\n  ↓  ewi-suite-…zip','Download ZIP'],
        ['Extract and open the folder',(mac?'Double-click the ZIP in Finder. Safari may already have extracted it.':win?'Right-click the ZIP, select Extract All and choose Downloads as the destination.':'Right-click the ZIP and choose Extract Here.')+' Open EWI-Suite and check for this launcher. Keep the other files together.','Downloads / EWI-Suite\n  ↳ '+LAUNCHER_FILE[os]],
        ['Copy the launch command','Check the selected operating system above. Copy the entire line, including the quotation marks. You can also open the launcher directly and skip to step 5.',LAUNCH_CMD[os],'Copy command'],
        ['Open '+term+' and paste',(mac?'Press ⌘ Space, type Terminal and press Return. Paste with ⌘ V.':win?'Press the Windows key, type PowerShell and press Enter. Paste with Ctrl + V.':'Open Terminal and paste with Ctrl + Shift + V.')+' Press Enter once and wait for the menu.',term+'\n'+LAUNCH_CMD[os]],
        ['Choose your app','Type 1 and press Enter for Trading. Leave the window open. If the browser does not open, visit http://localhost:8642/. Press Ctrl + C in the running server window to stop it.','1)  EWI Trading Command Center\n2)  All apps\n3)  Lens\n\nYour choice  ›  1  ↵']
      ][n]
      el('counter').textContent='SETUP   /   0'+(n+1)+' OF 05'
      el('label').textContent=title;el('explain').textContent=body
      el('demo').textContent=preview
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches)el('demo').animate([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:300})
      el('perform').hidden=!action;el('perform').textContent=action||''
      el('perform').onclick=n===0?download:copy
      el('prev').disabled=!n;el('next').textContent=n===4?'Finish ✓':'Next →'
    }
    el('zipNow').onclick=download;el('ewiRunCopy').onclick=copy
    el('platform').onchange=()=>{el('ewiRunMeta').textContent='';draw()}
    el('prev').onclick=()=>{n=Math.max(0,n-1);draw()}
    el('next').onclick=()=>{if(n===4){el('guideOpen').click();el('guideOpen').focus()}else{n++;draw()}}
    el('guideOpen').onclick=()=>{
      const g=el('guide');g.hidden=!g.hidden;n=0;draw()
      el('guideOpen').setAttribute('aria-expanded',String(!g.hidden))
      el('guideOpen').textContent=g.hidden?'▶ Setup tutorial':'Close tutorial ×'
      if(!g.hidden)g.scrollIntoView({block:'nearest'})
    }
    draw()
    document.getElementById('openSetup').onclick=()=>{if(el('guide').hidden)el('guideOpen').click()}
    if(location.hash==='#ewi-run'){el('guideOpen').click();sec.scrollIntoView()}
  }

  function build() {
    injectStyles();
    var sec = document.createElement("section");
    sec.className = "band"; sec.id = "ewi-update";
    sec.innerHTML =
      '<div class="inner">' +
      "<h2>Already have the app? Keep it current.</h2>" +
      "<p>Downloaded an earlier build? If a product looks unchanged after an update, your " +
      "computer is still running the older files. Download the newest copy here — you always get the latest bytes.</p>" +
      '<div class="ewi-updbtns">' +
      '<button class="ewi-updbtn primary" id="ewiUpdFresh" type="button" ' +
      'aria-label="Download a fresh, version-stamped copy of the EWI Suite">' + DL_ICON +
      "Download a fresh copy</button>" +
      "</div>" +
      '<p class="ewi-updmeta" id="ewiUpdMeta" role="status" aria-live="polite"></p>' +
      '<p class="ewi-updhint">Each download is a new, version-stamped file (ewi-suite-&lt;version&gt;.zip), ' +
      "so it never collides with an older copy. Unzip it and it runs alongside — or in place of — your previous one.</p>" +
      "</div>";

    var anchor = document.getElementById("platforms");
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(sec, anchor);
    else document.body.appendChild(sec);

    meta = document.getElementById("ewiUpdMeta");
    var vState = null;
    loadVersion().then(function (v) {
      vState = v;
      if (v && (v.version || v.bytes)) {
        var bits = [];
        if (v.version) bits.push("Build " + v.version);
        if (v.bytes) bits.push(fmtBytes(v.bytes));
        say(bits.join(" · "));
      }
    });

    document.getElementById("ewiUpdFresh").addEventListener("click", function () {
      freshCopy(vState);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { build(); buildRunHelp(); });
  } else { build(); buildRunHelp(); }
})();
