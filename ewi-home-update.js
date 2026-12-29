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

  var LAUNCH_CMD = {"mac": "( f=$(mktemp) && trap 'rm -f \"$f\"' EXIT && curl -fsSL --retry 2 'https://engineeredwithife.github.io/EWI-Suite/downloads/find.sh?v=89d5b532a677' -o \"$f\" && echo \"c4ddb5dd0356bd0f76b035e92a956895c69b7f3ac218aef8f51d9c8908b2e9c9  $f\" | shasum -a 256 -c - && bash \"$f\" )", "linux": "( f=$(mktemp) && trap 'rm -f \"$f\"' EXIT && curl -fsSL --retry 2 'https://engineeredwithife.github.io/EWI-Suite/downloads/find.sh?v=89d5b532a677' -o \"$f\" && echo \"c4ddb5dd0356bd0f76b035e92a956895c69b7f3ac218aef8f51d9c8908b2e9c9  $f\" | sha256sum -c - && bash \"$f\" )", "win": "& { $f=New-TemporaryFile; try { Invoke-WebRequest -UseBasicParsing 'https://engineeredwithife.github.io/EWI-Suite/downloads/find.ps1?v=89d5b532a677' -OutFile $f.FullName; if ((Get-FileHash -LiteralPath $f.FullName).Hash -ne '430f644012101eb0665ed7ddda7237ed762ac8e29a672de004cf3483582f532f') {throw 'Refresh Setup and copy again'}; & ([scriptblock]::Create([IO.File]::ReadAllText($f.FullName))) } finally { Remove-Item -LiteralPath $f.FullName } }"};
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
      <p>Choose your computer and one setup method. Stay online for the first run. Setup checks your system and installs missing Python and app tools in your user folder. Allow several minutes.</p>
      <div class="guide-actions"><button id="zipNow">↓ Download ZIP</button><button id="guideOpen" aria-controls="guide" aria-expanded="false">▶ Watch setup</button>
      <select id="platform" aria-label="Computer"><option value="mac">macOS</option><option value="win">Windows</option><option value="linux">Linux</option></select></div>
      <p><b>Open a file</b> · Choose Download ZIP. <span id="unpack"></span> Open the extracted folder and <span id="action"></span> <b id="launchName"></b>.</p>
      <p><b>Or use one command</b> · Skip the manual download. Copy the command, open <b id="term"></b> <span id="paste"></span> The command finds a matching copy or downloads and extracts one. <a id="inspectSetup" target="_blank" rel="noopener">Inspect setup script ↗</a></p>
      <div class="guide-actions line"><code id="ewiRunCmd" tabindex="0"></code><button id="ewiRunCopy">Copy launch command</button></div>
      <small id="ewiRunMeta" role="status"></small>
      <div id="guide" hidden>
        <canvas width="1080" height="620" id="desktopFilm" aria-label="Desktop setup demonstration"></canvas>
        <input id="seekFilm" aria-label="Seek through tutorial" type="range" min="0" max="45" step="0.01" value="0">
        <div class="transport"><button id="prev" aria-label="Previous chapter">⏮</button><button id="playFilm">Pause</button><button id="next" aria-label="Next chapter">⏭</button><span id="clockFilm"></span><select id="speedFilm" aria-label="Playback speed"><option>0.5×</option><option selected>1×</option><option>1.5×</option><option>2×</option></select><button id="fullFilm">Expand</button><button id="endFilm">Close</button></div>
        <div class="captionFilm" aria-live="polite"><small id="counter"></small><h3 id="label"></h3><p id="explain"></p></div>
        <div id="filmChapters"></div>
      </div>
      <p><b>When the menu appears</b> · Type a number and press Enter. Keep the window open while you work. Press Enter there to return, then Q and Enter to quit.</p>
      <details><summary>First launch or something went wrong?</summary><p>Only run software you trust. Respect device approval prompts. If the file opens as text, use the command above. After an interruption, reconnect and reopen the launcher. Use R and Enter in the menu to retry checks. Completed installations are reused. Keep your work outside the app folder. Repair backs up changed app files.</p><p>Use a desktop with Windows 10/11 and PowerShell, or macOS or Linux with Bash, curl, tar and unzip. Some media tools may need manual installation on less common systems.</p></details></div>`
    const el=id=>sec.querySelector('#'+id)
    document.getElementById('ewi-update').before(sec)
    el('platform').value=osKind()
    function update(){
      const os=el('platform').value
      el('ewiRunCmd').textContent=LAUNCH_CMD[os]
      el('term').textContent=os==='win'?'PowerShell':'Terminal'
      el('unpack').textContent=os==='mac'?'Double-click the ZIP in Downloads if it is still compressed.':os==='win'?'Right-click the ZIP in Downloads and choose Extract All, then Extract.':'Right-click the ZIP in Downloads and choose Extract Here.'
      el('action').textContent=os==='linux'?'choose Run in Terminal for':'double-click'
      el('paste').textContent=os==='mac'?'using ⌘ Space, paste with ⌘ V and press Return.':os==='win'?'from Start, paste with Ctrl + V and press Enter.':'from Applications, paste with Ctrl + Shift + V and press Enter.'
      el('inspectSetup').href='downloads/find.'+(os==='win'?'ps1':'sh')
      el('launchName').textContent=LAUNCHER_FILE[os]
      el('ewiRunMeta').textContent=''
    }
    update()
    el('zipNow').onclick=()=>document.getElementById('ewiUpdFresh').click()
    el('ewiRunCopy').onclick=()=>copyText(el('ewiRunCmd').textContent).then(()=>{
      el('ewiRunMeta').textContent='Copied. Paste in '+el('term').textContent+' and press Enter.'
    },()=>{el('ewiRunMeta').textContent='Select the command above and copy it manually.'})
    window.setupDesktopTour(el,update)
    document.getElementById('openSetup').onclick=e=>{
      e.preventDefault()
      if(el('guide').hidden)el('guideOpen').click()
      else el('guide').scrollIntoView({block:'start'})
    }
    if(location.hash==='#ewi-run'){el('guideOpen').click();requestAnimationFrame(()=>el('guide').scrollIntoView({block:'start'}))}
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
