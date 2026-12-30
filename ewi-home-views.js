/* ===========================================================================
   EWI Suite — Home view selector (Grid · List · Radial).

   • Grid   — the classic card grid; reorder by LONG-HOLDING a card, then
              dragging it anywhere. Order is saved to this device.
   • List   — a vertical list you can reorder by LONG-HOLDING a row, then
              dragging it. Order is saved to this device.
   • Radial — a 16-sector wheel (a regular hexadecagon: 16 equal 22.5° slices).
              Product names stay UPRIGHT in every slice. Drag a slice onto
              another and the wheel flows the others around it — a fluid,
              Apple-esque motion. Order is saved to this device.

   All three views share ONE persisted order (localStorage "ewi-home-order"):
   reordering in any view is reflected in the others and survives closing the
   browser, restarting the device, etc. — it is restored on the next visit.

   Zero dependencies. Progressive enhancement: if anything is unavailable the
   original grid remains fully usable. Respects prefers-reduced-motion and is
   keyboard + screen-reader friendly (List is the accessible reorder path).
   =========================================================================== */
(function () {
  "use strict";
  if (window.__ewiHomeViews) return; window.__ewiHomeViews = true;

  var GRID = document.getElementById("products");
  if (!GRID) return;

  var ORDER_KEY = "ewi-home-order", VIEW_KEY = "ewi-home-view";
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* -------- read products from the existing DOM (single source of truth) ---- */
  var items = [];
  Array.prototype.forEach.call(GRID.querySelectorAll(".tile"), function (t) {
    var h2 = t.querySelector("h2"), k = t.querySelector(".k"), p = t.querySelector("p");
    var name = h2 ? h2.textContent.trim() : "";
    if (!name) return;
    var color = "#0071e3";
    try { color = getComputedStyle(k || t).color || color; } catch (e) {}
    t.setAttribute("data-name", name);
    items.push({
      name: name,
      href: t.getAttribute("data-href") || (t.querySelector("a") && t.querySelector("a").getAttribute("href")) || "#",
      target: t.getAttribute("data-target") || "",
      kicker: k ? k.textContent.trim() : "",
      blurb: p ? p.textContent.trim() : "",
      color: color,
      initials: initials(name)
    });
  });
  if (items.length < 2) return;

  function initials(name) {
    var w = name.replace(/[^A-Za-z0-9 ]/g, "").split(/\s+/).filter(Boolean);
    if (!w.length) return "EW";
    if (w.length === 1) return w[0].slice(0, 2).replace(/^\w/, function (c) { return c.toUpperCase(); });
    return (w[0][0] + w[1][0]).toUpperCase();
  }

  /* -------- persisted custom order (by product name) ------------------------ */
  function loadOrder() {
    try {
      var saved = JSON.parse(localStorage.getItem(ORDER_KEY) || "null");
      if (!Array.isArray(saved)) return items.slice();
      var byName = {}; items.forEach(function (it) { byName[it.name] = it; });
      var out = [];
      saved.forEach(function (n) { if (byName[n]) { out.push(byName[n]); delete byName[n]; } });
      items.forEach(function (it) { if (byName[it.name]) out.push(it); }); // append any new products
      return out;
    } catch (e) { return items.slice(); }
  }
  function saveOrder(list) {
    const visible=list.slice();try { localStorage.setItem(ORDER_KEY, JSON.stringify(loadOrder().map(i=>hiddenTools.has(i.name)?i.name:visible.shift().name))); } catch (e) {}
  }
  var order = loadOrder();

  function go(it) {
    if (!it || it.href === "#") return;
    if (it.target === "_blank") window.open(it.href, "_blank", "noopener");
    else location.href = it.href;
  }

  /* ===== GRID VIEW — reflect the shared order + long-hold drag reordering === */
  // Physically reorder the real .tile cards so the Grid always shows the saved
  // order (and any order set in List/Radial). Called on boot and on view-switch.
  function applyGridOrder() {
    order.forEach(function (it) {
      var tile = GRID.querySelector('.tile[data-name="' + cssEsc(it.name) + '"]');
      if (tile) GRID.appendChild(tile); // append in sequence → DOM order === order
    });
  }

  var gridWired = false, gridLastDragEnd = 0;
  function wireGridDrag() {
    if (gridWired) return; gridWired = true;

    // Swallow the click a browser fires right after a drag. Capture phase runs
    // before each tile's own navigate-on-click handler, so this prevents an
    // accidental navigation when the user was reordering.
    GRID.addEventListener("click", function (e) {
      if (Date.now() - gridLastDragEnd < 350) { e.stopPropagation(); e.preventDefault(); }
    }, true);

    var holdTimer = null, dragging = null, armed = null, downXY = null,
        dragMoved = false, startX = 0, startY = 0;

    function siblings() {
      return Array.prototype.slice.call(GRID.querySelectorAll(".tile"))
        .filter(function (n) { return n !== dragging; });
    }

    Array.prototype.forEach.call(GRID.querySelectorAll(".tile"), function (t) {
      t.addEventListener("pointerdown", function (e) {
        if (currentView !== "grid") return;
        if (e.button != null && e.button !== 0) return;
        if (e.target.closest("a")) return;          // let real links behave normally
        armed = t; downXY = { x: e.clientX, y: e.clientY }; t.classList.add("armed");
        holdTimer = setTimeout(function () { beginDrag(t, e); }, 300);
      });
      t.addEventListener("pointermove", function (e) {
        // moving before the hold fires = a scroll/tap intent → cancel arming
        if (!dragging && armed === t && downXY &&
            Math.hypot(e.clientX - downXY.x, e.clientY - downXY.y) > 10) {
          clearTimeout(holdTimer); t.classList.remove("armed"); armed = null;
        }
      });
      t.addEventListener("pointerup", function () {
        if (armed === t && !dragging) { clearTimeout(holdTimer); t.classList.remove("armed"); }
        armed = null;
      });
      t.addEventListener("pointercancel", function () {
        clearTimeout(holdTimer); t.classList.remove("armed"); armed = null;
      });
    });

    function beginDrag(t, e) {
      dragging = t; dragMoved = false;
      t.classList.remove("armed"); t.classList.add("dragging");
      var r = t.getBoundingClientRect(); startX = e.clientX; startY = e.clientY;
      t.style.width = r.width + "px"; t.style.height = r.height + "px";
      t.style.touchAction = "none";               // own the gesture once dragging
      t.setPointerCapture && t.setPointerCapture(e.pointerId);
      document.body.style.cursor = "grabbing";
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp, { once: true });
    }

    function onMove(e) {
      if (!dragging) return;
      dragMoved = true;
      dragging.style.transform =
        "translate(" + (e.clientX - startX) + "px," + (e.clientY - startY) + "px) scale(1.03)";

      // Find the tile nearest the pointer and whether to drop before or after it.
      var sibs = siblings(), closest = null, cdist = Infinity, after = false;
      sibs.forEach(function (sib) {
        var r = sib.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        var dist = Math.hypot(e.clientX - cx, e.clientY - cy);
        if (dist < cdist) {
          cdist = dist; closest = sib;
          after = (e.clientY > cy + r.height * 0.15) ||
                  (Math.abs(e.clientY - cy) <= r.height / 2 && e.clientX > cx);
        }
      });
      if (!closest) return;
      var ref = after ? closest.nextSibling : closest;
      if (ref === dragging) return;

      // FLIP: capture sibling positions, reorder, then animate them from old→new.
      var pre = {};
      sibs.forEach(function (s) { var rr = s.getBoundingClientRect(); pre[s.getAttribute("data-name")] = { x: rr.left, y: rr.top }; });
      var f = dragging.getBoundingClientRect();
      GRID.insertBefore(dragging, ref);
      var l = dragging.getBoundingClientRect();
      startX += (l.left - f.left); startY += (l.top - f.top); // keep card under the pointer
      dragging.style.transform =
        "translate(" + (e.clientX - startX) + "px," + (e.clientY - startY) + "px) scale(1.03)";
      if (reduce) return;
      sibs.forEach(function (s) {
        var was = pre[s.getAttribute("data-name")]; if (!was) return;
        var now = s.getBoundingClientRect(), dx = was.x - now.x, dy = was.y - now.y;
        if (!dx && !dy) return;
        s.style.transition = "none"; s.style.transform = "translate(" + dx + "px," + dy + "px)";
        requestAnimationFrame(function () { s.style.transition = ""; s.style.transform = ""; });
      });
    }

    function onUp() {
      window.removeEventListener("pointermove", onMove);
      clearTimeout(holdTimer);
      document.body.style.cursor = "";
      if (dragging) {
        var kept = dragging;
        // Rebuild the shared order from the Grid's DOM sequence, then persist it.
        order = Array.prototype.map.call(GRID.querySelectorAll(".tile"), function (n) {
          return order.find(function (x) { return x.name === n.getAttribute("data-name"); });
        }).filter(Boolean);
        kept.classList.remove("dragging");
        kept.style.transform = ""; kept.style.width = ""; kept.style.height = ""; kept.style.touchAction = "";
        saveOrder(order);
        if (dragMoved) gridLastDragEnd = Date.now();
      }
      dragging = null;
    }
  }

  /* -------- styles ---------------------------------------------------------- */
  var css = document.createElement("style");
  css.textContent =
    "#ewi-viewbar{display:flex;justify-content:center;margin:0 auto 18px;gap:0}" +
    "#ewi-viewseg{display:inline-flex;gap:4px;background:var(--panel,#f1f1f4);border:1px solid var(--hair,#e6e6eb);" +
    "padding:4px;border-radius:13px}" +
    "#ewi-viewseg button{appearance:none;border:none;background:transparent;color:var(--sub,#6e6e73);font:inherit;" +
    "font-size:13px;font-weight:600;padding:8px 16px;border-radius:9px;cursor:pointer;display:inline-flex;align-items:center;gap:7px;min-height:38px}" +
    "#ewi-viewseg button.on{background:var(--bg,#fff);color:var(--ink,#0b0b0c);box-shadow:0 1px 4px rgba(0,0,0,.12)}" +
    "#ewi-viewseg button:focus-visible{outline:2px solid var(--accent,#0071e3);outline-offset:2px}" +
    "#ewi-viewseg svg{width:15px;height:15px}" +
    /* grid reorder */
    "#products .tile.armed{box-shadow:0 0 0 2px var(--accent,#0071e3) inset}" +
    "#products .tile.dragging{z-index:6;box-shadow:0 18px 46px rgba(0,0,0,.26);cursor:grabbing;opacity:.98;transition:none}" +
    "#products .tile{touch-action:pan-y}" +
    /* list */
    ".ewi-list{list-style:none;margin:0 auto;padding:0;max-width:720px;display:flex;flex-direction:column;gap:10px}" +
    ".ewi-row{display:flex;align-items:center;gap:14px;padding:14px 16px;border:1px solid var(--hair,#e6e6eb);" +
    "border-radius:16px;background:var(--panel,#fff);cursor:pointer;user-select:none;-webkit-user-select:none;touch-action:pan-y;" +
    (reduce ? "" : "transition:transform .28s cubic-bezier(.2,.7,.2,1),box-shadow .2s,opacity .2s;") + "position:relative}" +
    ".ewi-row:hover{border-color:var(--accent,#0071e3)}" +
    ".ewi-row.armed{box-shadow:0 0 0 2px var(--accent,#0071e3) inset}" +
    ".ewi-row.dragging{z-index:5;box-shadow:0 16px 40px rgba(0,0,0,.24);cursor:grabbing;opacity:.98;transition:none}" +
    ".ewi-row .grip{width:22px;color:var(--sub,#9a9aa0);flex:none;display:grid;place-items:center;cursor:grab}" +
    ".ewi-row .badge{width:40px;height:40px;border-radius:11px;flex:none;display:grid;place-items:center;color:#fff;font-weight:800;font-size:14px}" +
    ".ewi-row .meta{min-width:0}" +
    ".ewi-row .meta h3{margin:0;font-size:15px;letter-spacing:-.01em}" +
    ".ewi-row .meta p{margin:2px 0 0;font-size:12.5px;color:var(--sub,#6e6e73);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:52ch}" +
    ".ewi-row .chev{margin-left:auto;color:var(--sub,#9a9aa0);flex:none}" +
    ".ewi-hint{max-width:720px;margin:10px auto 0;text-align:center;font-size:12px;color:var(--sub,#6e6e73)}" +
    /* radial */
    "#ewi-radialwrap{display:flex;flex-direction:column;align-items:center}" +
    "#ewi-radial{touch-action:none;max-width:100%;height:auto;user-select:none;-webkit-user-select:none}" +
    "#ewi-radial .slice{cursor:grab}" +
    "#ewi-radial .slice.dragging{cursor:grabbing}" +
    "#ewi-radial .slice .wedge{" + (reduce ? "" : "transition:transform .12s ease,filter .15s ease;") + "}" +
    "#ewi-radial .slice:hover .wedge{filter:brightness(1.14) saturate(1.06)}" +
    "#ewi-radial .slice.dragging .wedge{filter:brightness(1.14) saturate(1.06)}" +
    "#ewi-radial .slice:hover{" + (reduce ? "" : "filter:drop-shadow(0 6px 16px rgba(0,0,0,.22));") + "}" +
    "#ewi-radial .slot{" + (reduce ? "" : "transition:transform .42s cubic-bezier(.22,.61,.24,1);") + "}" +
    "#ewi-radial .lbl{font:600 13px -apple-system,BlinkMacSystemFont,'SF Pro Text',Helvetica,Arial,sans-serif;fill:#fff;pointer-events:none}" +
    "#ewi-radial .hub{fill:var(--bg,#fff)}" +
    "#ewi-radial .hubtx{font:700 13px -apple-system,BlinkMacSystemFont,'SF Pro Text',Helvetica,Arial,sans-serif;fill:var(--ink,#1d1d1f);text-anchor:middle}" +
    "#ewi-radial .hubsub{font:500 9.5px -apple-system,BlinkMacSystemFont,Helvetica,Arial,sans-serif;fill:var(--sub,#8a8a90);text-anchor:middle}" +
    "@media (max-width:520px){.ewi-row .meta p{display:none}}";
  document.head.appendChild(css);

  /* -------- view selector bar ---------------------------------------------- */
  var bar = document.createElement("div"); bar.id = "ewi-viewbar";
  bar.innerHTML =
    '<div id="ewi-viewseg" role="tablist" aria-label="Home layout">' +
      '<button data-v="grid" role="tab"><svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><rect x="1" y="1" width="6" height="6" rx="1.4"/><rect x="9" y="1" width="6" height="6" rx="1.4"/><rect x="1" y="9" width="6" height="6" rx="1.4"/><rect x="9" y="9" width="6" height="6" rx="1.4"/></svg>Grid</button>' +
      '<button data-v="list" role="tab"><svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><rect x="1" y="2" width="14" height="2.4" rx="1.2"/><rect x="1" y="6.8" width="14" height="2.4" rx="1.2"/><rect x="1" y="11.6" width="14" height="2.4" rx="1.2"/></svg>List</button>' +
      '<button data-v="radial" role="tab"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="8" cy="8" r="6.4"/><path d="M8 1.6V8l4.5 4.5"/></svg>Radial</button>' +
    '</div>';
  GRID.parentNode.insertBefore(bar, GRID);

  var listEl = null, radialWrap = null, hintEl = null, currentView = "grid";

  function setView(v, save) {
    document.querySelectorAll(".lit").forEach(el=>el.classList.remove("lit"))
    currentView = v;
    Array.prototype.forEach.call(bar.querySelectorAll("button[data-v]"), function (b) {
      var on = b.getAttribute("data-v") === v;
      b.classList.toggle("on", on); b.setAttribute("aria-selected", on ? "true" : "false");
    });
    GRID.inert=v!=="grid";GRID.setAttribute("aria-hidden",String(v!=="grid"))
    GRID.style.display = v === "grid" ? "" : "none";
    if (listEl) listEl.style.display = v === "list" ? "" : "none";
    if (radialWrap) radialWrap.style.display = v === "radial" ? "" : "none";
    if (hintEl) hintEl.style.display = order.length<2?"none":"";
    if (v === "grid") applyGridOrder();
    if (v === "list") buildList();
    if (v === "radial") {buildRadial();if(!order.length)radialWrap.style.display="none"}
    if (hintEl) hintEl.textContent = v === "grid"
      ? "Press and hold a card, then drag to reorder. Your order is saved on this device."
      : (v === "list"
        ? "Press and hold a row, then drag to reorder. Your order is saved on this device."
        : "Drag a slice onto another to rearrange the wheel. Your order is saved on this device.");
    if (save) { try { localStorage.setItem(VIEW_KEY, v); } catch (e) {} }
  }
  bar.addEventListener("click", function (e) {
    var b = e.target.closest("button[data-v]"); if (b) setView(b.getAttribute("data-v"), true);
  });

  hintEl = document.createElement("div"); hintEl.className = "ewi-hint"; hintEl.setAttribute("aria-live", "polite");
  GRID.parentNode.insertBefore(hintEl, GRID.nextSibling);

  /* ======================= LIST VIEW (long-hold drag) ====================== */
  function buildList() {
    if (!listEl) {
      listEl = document.createElement("ul"); listEl.className = "ewi-list";
      listEl.setAttribute("aria-label", "EWI products — press and hold a row to reorder");
      GRID.parentNode.insertBefore(listEl, GRID.nextSibling);
    }
    renderList();
  }
  var chev = '<svg class="chev" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M6 3l5 5-5 5"/></svg>';
  var grip = '<svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true"><circle cx="4" cy="3" r="1.3"/><circle cx="10" cy="3" r="1.3"/><circle cx="4" cy="7" r="1.3"/><circle cx="10" cy="7" r="1.3"/><circle cx="4" cy="11" r="1.3"/><circle cx="10" cy="11" r="1.3"/></svg>';
  function renderList() {
    listEl.innerHTML = "";
    order.forEach(function (it) {
      var li = document.createElement("li");
      li.className = "ewi-row"; li.setAttribute("data-name", it.name);
      li.setAttribute("tabindex", "0"); li.setAttribute("role", "button");
      li.setAttribute("aria-label", it.name + (it.kicker ? " — " + it.kicker : ""));
      li.innerHTML =
        '<span class="grip" aria-hidden="true">' + grip + "</span>" +
        '<span class="badge" style="background:' + it.color + '">' + it.initials + "</span>" +
        '<span class="meta"><h3>' + escapeHtml(it.name) + "</h3><p>" + escapeHtml(it.blurb || it.kicker) + "</p></span>" +
        chev;
      lightCard(li);listEl.appendChild(li);
    });
    wireListDrag();
  }

  function wireListDrag() {
    var holdTimer = null, dragging = null, startY = 0, armed = null, downXY = null, dragMoved = false;

    function siblings() { return Array.prototype.slice.call(listEl.children).filter(function (n) { return n !== dragging; }); }

    listEl.querySelectorAll(".ewi-row").forEach(function (li) {
      li.addEventListener("pointerdown", function (e) {
        if (e.button != null && e.button !== 0) return;
        armed = li; li.classList.add("armed"); downXY = { x: e.clientX, y: e.clientY };
        holdTimer = setTimeout(function () { beginDrag(li, e); }, 300);
      });
      li.addEventListener("pointermove", function (e) {
        // moving before the hold fires = a scroll/tap intent → cancel arming
        if (!dragging && armed === li && downXY && Math.abs(e.clientY - downXY.y) > 10) {
          clearTimeout(holdTimer); li.classList.remove("armed"); armed = null;
        }
      });
      li.addEventListener("pointerup", function () {
        if (armed === li && !dragging) { clearTimeout(holdTimer); li.classList.remove("armed"); go(byName(li)); }
        armed = null;
      });
      li.addEventListener("pointercancel", function () { clearTimeout(holdTimer); li.classList.remove("armed"); armed = null; });
      // keyboard: Enter/Space opens; Alt+Arrows reorder
      li.addEventListener("keydown", function (e) {
        var idx = order.findIndex(function (x) { return x.name === li.getAttribute("data-name"); });
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(order[idx]); return; }
        if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
          e.preventDefault();
          var j = e.key === "ArrowUp" ? idx - 1 : idx + 1;
          if (j < 0 || j >= order.length) return;
          var m = order.splice(idx, 1)[0]; order.splice(j, 0, m); saveOrder(order); renderList();
          var again = listEl.querySelector('.ewi-row[data-name="' + cssEsc(m.name) + '"]'); if (again) again.focus();
        }
      });
    });

    function byName(li) { var n = li.getAttribute("data-name"); return order.find(function (x) { return x.name === n; }); }

    function beginDrag(li, e) {
      dragging = li; dragMoved = false; li.classList.remove("armed"); li.classList.add("dragging");
      var r = li.getBoundingClientRect(); startY = e.clientY; li.style.width = r.width + "px";
      li.setPointerCapture && li.setPointerCapture(e.pointerId);
      document.body.style.cursor = "grabbing";
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp, { once: true });
    }

    function onMove(e) {
      if (!dragging) return;
      dragMoved = true;
      dragging.style.transform = "translateY(" + (e.clientY - startY) + "px) scale(1.02)";
      var dc = dragging.getBoundingClientRect(), center = dc.top + dc.height / 2;
      // pick the sibling this row should sit AFTER (last whose midpoint is above center)
      var sibs = siblings(), after = null;
      sibs.forEach(function (sib) {
        var r = sib.getBoundingClientRect();
        if (center > r.top + r.height / 2) after = sib;
      });
      var ref = after ? after.nextSibling : listEl.firstChild;
      if (ref === dragging) return;
      // FLIP: capture sibling positions, move node, animate siblings from old→new
      var pre = {};
      sibs.forEach(function (s) { pre[s.getAttribute("data-name")] = s.getBoundingClientRect().top; });
      var firstTop = dragging.getBoundingClientRect().top;
      listEl.insertBefore(dragging, ref);
      var lastTop = dragging.getBoundingClientRect().top;
      startY += (lastTop - firstTop);                 // keep dragged row under the pointer
      dragging.style.transform = "translateY(" + (e.clientY - startY) + "px) scale(1.02)";
      sibs.forEach(function (s) {
        var was = pre[s.getAttribute("data-name")]; if (was == null) return;
        var now = s.getBoundingClientRect().top, d = was - now;
        if (!d || reduce) return;
        s.style.transition = "none"; s.style.transform = "translateY(" + d + "px)";
        requestAnimationFrame(function () {
          s.style.transition = ""; s.style.transform = "";
        });
      });
    }

    function onUp() {
      window.removeEventListener("pointermove", onMove);
      clearTimeout(holdTimer);
      document.body.style.cursor = "";
      if (dragging) {
        var kept = dragging;
        // sync the order array to the new DOM order
        order = Array.prototype.map.call(listEl.children, function (n) {
          return order.find(function (x) { return x.name === n.getAttribute("data-name"); });
        }).filter(Boolean);
        kept.classList.remove("dragging"); kept.style.transform = ""; kept.style.width = "";
        saveOrder(order);
        if (!dragMoved) go(byName(kept));
      }
      dragging = null;
    }
  }

  /* ========================= RADIAL VIEW (hexadecagon) ===================== */
  var SVGNS = "http://www.w3.org/2000/svg";
  // N (sector count) is set to the exact number of products at render time,
  // so the wheel is always a full ring with no empty slice.
  var R = { size: 560, cx: 280, cy: 280, outer: 262, inner: 96, N: items.length };
  var radialEl = null;
  var hubTitle = null, hubSub = null;   // center readout (updated on slice hover)

  let audio,volume,beat,beatNo=0,voice=0,musicButton,readout
  const scale=[0,2,4,7,9,12,14,16,19,21]
  function tone(note,level,seconds,bus=volume){
    if(!audio||audio.state!=='running'||document.hidden)return
    const osc=audio.createOscillator(),env=audio.createGain(),now=audio.currentTime
    osc.frequency.value=220*2**(note/12)
    env.gain.setValueAtTime(.0001,now)
    env.gain.exponentialRampToValueAtTime(level,now+.035)
    env.gain.exponentialRampToValueAtTime(.0001,now+seconds)
    osc.connect(env).connect(bus);osc.start();osc.stop(now+seconds+.02)
  }
  function playBeat(){
    if(!beat||document.hidden)return
    let k=beatNo++%32,root=[0,4,2,3][Math.floor(k/8)]
    if(k%8===0){tone(scale[root]-12,.09,2.7);tone(scale[root+2],.038,2.5)}
    tone(scale[(root+[0,2,4,1,3,2,4,2][k%8]+voice)%10],k%2?.026:.044,.88)
  }
  let audioSelectors=[]
  const soundKey='ewi-audio-preferences-v1'
  let fxBus,fxButton,slider,musicLevel,fx=true,music=true,lastHit=-Infinity,notice,storageError=false
  function restoreAudio(){
    try{
      const prefs=JSON.parse(localStorage.getItem(soundKey)||'null')
      for(const v of audioSelectors){
        const choice=prefs?.[v.id]
        if([...v.options].some(o=>o.value===choice))v.value=choice
      }
      fx=typeof prefs?.fx==='boolean'?prefs.fx:localStorage.getItem('ewi-hover-sound')!=='off'
      music=prefs?.music!==false
      slider.value=Number.isFinite(prefs?.hoverLevel)?prefs.hoverLevel:70
      musicLevel.value=Number.isFinite(prefs?.musicLevel)?prefs.musicLevel:40
    }catch{storageError=true}
  }
  function storeAudio(){
    try{
      localStorage.setItem(soundKey,JSON.stringify({fx,music,...Object.fromEntries(audioSelectors.map(v=>[v.id,v.value])),hoverLevel:slider.valueAsNumber,musicLevel:musicLevel.valueAsNumber}))
      storageError=false
    }catch{storageError=true}
  }
  function quiet(){
    clearInterval(beat);beat=null
    if(volume)volume.gain.setTargetAtTime(0,audio.currentTime,.015)
  }
  function syncAudio(){
    const ready=audio?.state==='running'&&!document.hidden
    fxButton.closest('.wheelDeck').querySelector('#muteAll').textContent=fx||music?'Mute both':'Unmute both'
    fxButton.textContent=fx?'Hover sound on':'Hover sound off'
    fxButton.setAttribute('aria-pressed',String(fx))
    musicButton.textContent=music?'♫ Music on':'♫ Music off'
    musicButton.setAttribute('aria-pressed',String(music))
    notice.textContent=storageError?'Browser storage unavailable. Changes apply to this tab.':(!ready&&(fx||music)?'Audio paused. Click to start, or allow sound for this site in your browser for automatic playback.':'')
    if(!ready||!music)quiet()
    if(!audio||!fxBus)return
    fxBus.gain.setTargetAtTime(ready&&fx?slider.valueAsNumber/100:0,audio.currentTime,.01)
    if(ready&&music){
      volume.gain.setTargetAtTime(musicLevel.valueAsNumber/100,audio.currentTime,.02)
      if(!beat){beat=setInterval(playBeat,330);playBeat()}
    }
  }
  let resuming=null,queuedHover=null
  function audioChanged(){
    syncAudio()
    if(audio.state!=='running')return
    resuming=null
    const hover=queuedHover
    queuedHover=null
    if(hover&&performance.now()-hover.time<300)chime(hover.index)
  }
  function unlock(gesture=false){
    if(document.hidden||(!music&&!fx))return syncAudio()
    try{
      if(!audio||audio.state==='closed'){
        audio=new (window.AudioContext||window.webkitAudioContext)()
        volume=audio.createGain();volume.gain.value=0;volume.connect(audio.destination)
        fxBus=audio.createGain();fxBus.gain.value=0;fxBus.connect(audio.destination)
        resuming=null
        audio.onstatechange=audioChanged
      }
      // An autoplay-blocked resume can remain pending until the first gesture.
      if(audio.state!=='running'&&(!resuming||gesture)){
        const request=resuming=audio.resume()
        const settled=()=>{
          if(request!==resuming)return
          resuming=null
          audioChanged()
        }
        request.then(settled,settled)
      }
      syncAudio()
    }catch{notice.textContent='Audio unavailable in this browser.'}
  }
  function chime(i){
    if(!fx||document.hidden||slider.valueAsNumber===0)return
    if(audio?.state!=='running'){
      queuedHover={index:i,time:performance.now()}
      unlock()
      if(audio?.state==='running')audioChanged()
      return
    }
    if(audio?.state!=='running'||performance.now()-lastHit<45)return
    lastHit=performance.now()
    const pitch=Number(document.querySelector('#hoverPitch').value)
    const voiceName=document.querySelector('#hoverVoice').value
    const notes={major:[0,2,4,5,7,9,11],minor:[0,2,3,5,7,8,10],keys:[0,2,4,7,9],all:[0,1,2,3,4,5,6,7,8,9,10,11]}[document.querySelector('#hoverScale').value]
    const n=pitch+notes[i%notes.length]+12*(Math.floor(i/notes.length)%2)
    if(voiceName==='classic'){
      const note=(document.querySelector('#hoverScale').value==='keys'?scale[i%10]+(i>=10?7:4)+pitch-3:n)
      tone(note,.34,.42,fxBus);tone(note+12,.085,.23,fxBus);return
    }
    const voices={
      felt:[[0,.26,.85],[12,.065,.42],[19,.025,.26]],
      grand:[[0,.22,1.3],[12,.09,.76],[19,.044,.52],[24,.017,.25],[.055,.05,.95]],
      bright:[[0,.19,.65],[12,.11,.5],[19,.055,.4],[28,.02,.25]],
      electric:[[0,.22,1.1],[12,.065,.54],[28,.035,.3]],
      bell:[[0,.16,1.2],[12,.08,.8],[19.4,.05,.65],[28,.022,.54]],
      wood:[[0,.23,.19],[19,.065,.12]],
      glass:[[12,.12,.72],[24,.038,.36],[31,.012,.18]]
    }
    for(const [offset,gain,decay] of voices[voiceName])tone(n+offset,gain,decay,fxBus)
  }
  function panel(){
    const row=document.createElement('div')
    row.className='wheelDeck'
    row.innerHTML=`<div><button type="button" id="fx"></button><input type="range" aria-label="Hover volume" min="0" max="100" value="70"></div>
    <div><button id="music" type="button" aria-pressed="true">♫ Music on</button><input type="range" aria-label="Music volume" min="0" max="100" value="40"></div>
    <div style="flex-wrap:wrap;justify-content:center;max-width:100%;border-radius:18px;padding:6px 10px">
    <select id="hoverVoice" aria-label="Hover instrument"><option value="classic">Original</option><option value="felt">Felt piano</option><option value="grand">Grand piano</option><option value="bright">Bright piano</option><option value="electric">Electric piano</option><option value="bell">Bells</option><option value="wood">Wood blocks</option><option value="glass">Glass</option></select>
    <select id="hoverPitch" aria-label="Starting octave"><option value="-21">Bass · C2</option><option value="-9">Low · C3</option><option value="3" selected>Middle · C4</option><option value="15">High · C5</option><option value="27">Treble · C6</option></select>
    <select id="hoverScale" aria-label="Hover notes"><option value="keys">Pentatonic</option><option value="major">Major</option><option value="minor">Natural minor</option><option value="all">Chromatic</option></select>
    <button type="button" id="audition">Preview</button></div>
    <button id="muteAll" type="button">Mute both</button>`
    musicLevel=row.querySelector('[aria-label="Music volume"]')
    musicButton=row.querySelector('#music')
    fxButton=row.querySelector('#fx')
    slider=row.querySelector('input')
    notice=document.createElement('small')
    notice.className='audioNotice'
    notice.setAttribute('role','status')
    row.append(notice)
    function resumePrefs(){
      restoreAudio()
      unlock()
    }
    function interaction(e){
      if((fx||music)&&audio?.state!=='running'&&!e.repeat)unlock(true)
    }
    for(const type of ['pointerdown','pointerup','keydown','click','touchend'])document.addEventListener(type,interaction,{capture:true,passive:true})
    function change(){
      storeAudio()
      unlock(true)
    }
    fxButton.onclick=()=>{
      fx=!fx
      if(fx&&!slider.valueAsNumber)slider.value=70
      change()
      if(fx)audio?.resume().then(()=>chime(2)).catch(syncAudio)
    }
    audioSelectors=[...row.querySelectorAll('select')]
    let previewIndex=0
    function previewVoice(){
      change()
      if(fx&&audio)audio.resume().then(()=>chime(previewIndex++%16)).catch(syncAudio)
      else notice.textContent='Turn hover sound on to preview.'
    }
    for(const v of audioSelectors)v.onchange=previewVoice
    row.querySelector('#audition').onclick=previewVoice
    slider.oninput=musicLevel.oninput=change
    slider.onchange=()=>chime(2)
    row.querySelector('#muteAll').onclick=()=>{
      const enable=!music&&!fx
      if(enable){
        if(!slider.valueAsNumber)slider.value=70
        if(!musicLevel.valueAsNumber)musicLevel.value=40
      }
      music=fx=enable
      change()
    }
    musicButton.onclick=()=>{
      music=!music
      if(music&&!musicLevel.valueAsNumber)musicLevel.value=40
      change()
    }
    window.addEventListener('storage',e=>{if(e.key===soundKey||e.key===null)resumePrefs()})
    window.addEventListener('pagehide',quiet)
    window.addEventListener('pageshow',resumePrefs)
    window.addEventListener('focus',resumePrefs)
    document.addEventListener('resume',resumePrefs)
    document.addEventListener('visibilitychange',()=>document.hidden?syncAudio():resumePrefs())
    resumePrefs()
    bar.after(row)
    readout=document.createElement('div');readout.className='wheelRead'
  }
  function lights(){
    radialEl.insertAdjacentHTML('afterbegin','<defs><radialGradient id="spot"><stop stop-color="white" stop-opacity=".42"/><stop offset="1" stop-color="white" stop-opacity="0"/></radialGradient></defs>')
    radialEl.insertAdjacentHTML('beforeend',`<g pointer-events="none" aria-hidden="true" class="lightRig">
      <circle id="beam" r="74" fill="url(#spot)"/>
      <circle class="track" cx="280" cy="280" r="271" stroke-width="3" stroke-dasharray="2 9" fill="none"/>
      <circle class="orbit" cx="280" cy="280" r="81" stroke-width="2" stroke-dasharray="65 19 2 12" fill="none"/>
      <g id="lock"><path d="M261 12 Q280 9 299 12" stroke-width="4" stroke-linecap="round" fill="none"/><path d="M274 202 L280 193 286 202 Z" fill="currentColor" stroke="none"/></g>
      ${Array.from({length:11},(_,j)=>'<rect class="meter" x="'+(247+6*j)+'" y="313" width="4" rx="2" height="16" stroke="none" fill="currentColor" style="animation-delay:-'+(j*133%470)+'ms"/>').join('')}
    </g>`)
    radialEl.onpointermove=e=>{
      const ctm=radialEl.getScreenCTM()
      if(!ctm)return
      const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(ctm.inverse()),beam=radialEl.querySelector('#beam')
      beam.setAttribute('cx',p.x);beam.setAttribute('cy',p.y)
    }
    dim()
  }
  function clearRadialHighlight(){
    if(radialEl&&readout&&hubTitle)dim()
  }
  window.addEventListener('pageshow',clearRadialHighlight)
  window.addEventListener('pagehide',clearRadialHighlight)
  document.addEventListener('visibilitychange',clearRadialHighlight)
  function dim(){
    radialEl.classList.remove('illuminated')
    radialEl.querySelectorAll('.lit').forEach(s=>s.classList.remove('lit'))
    readout.textContent='Hover or focus a tool for a preview. Drag to arrange.'
    resetHub()
  }
  // Touch also fires pointerenter and may focus the tool. Check the actual
  // event so a trackpad works even when touch is the primary input.
  function soundOnHover(e,it){
    if(e.type==='pointerenter' && e.pointerType==='mouse' && !e.buttons)
      chime(items.indexOf(it))
  }
  function shine(g,it,i,e){
    if(radialEl.querySelector('.dragging'))return
    dim();g.classList.add('lit')
    radialEl.classList.add('illuminated')
    radialWrap.style.setProperty('--hue',it.color)
    radialEl.querySelector('#lock').setAttribute('transform','rotate('+slotDeg(i)+' 280 280)')
    const a=slotDeg(i)*Math.PI/180,beam=radialEl.querySelector('#beam')
    beam.setAttribute('cx',280+195*Math.sin(a));beam.setAttribute('cy',280-195*Math.cos(a))
    setHub(it.name,it.kicker||'Open')
    readout.textContent=it.blurb||it.name
    voice=i%5
    soundOnHover(e,it)
    if(!reduce){
      const rig=radialEl.querySelector('.lightRig')
      rig.querySelectorAll('.spark').forEach(s=>s.remove())
      for(let j=0;j<9;j++){
        const s=document.createElementNS(SVGNS,'circle'),t=a+(j-4)*.037
        s.setAttribute('cx',280+237*Math.sin(t));s.setAttribute('cy',280-237*Math.cos(t))
        s.setAttribute('r',1+j%3);s.setAttribute('class','spark');s.setAttribute('fill','currentColor')
        rig.append(s)
        s.animate([{opacity:1,transform:'translate(0,0)'},{opacity:0,transform:'translate('+45*Math.sin(t)+'px,'+(-45*Math.cos(t))+'px)'}],{duration:420+j*37}).onfinish=()=>s.remove()
      }
    }
  }

  function buildRadial() {
    if (!radialWrap) {
      radialWrap = document.createElement("div"); radialWrap.id = "ewi-radialwrap";
      radialWrap.append(readout)
      GRID.parentNode.insertBefore(radialWrap, GRID.nextSibling);
    }
    renderRadial();
  }

  // A wedge centered on the top (pointing up), spanning ±(180/N)°, as a donut sector.
  function topWedgePath() {
    var half = R.N===1?Math.PI-.001:Math.PI/R.N;               // half sector angle
    var a0 = -Math.PI / 2 - half, a1 = -Math.PI / 2 + half;
    var ox0 = R.cx + R.outer * Math.cos(a0), oy0 = R.cy + R.outer * Math.sin(a0);
    var ox1 = R.cx + R.outer * Math.cos(a1), oy1 = R.cy + R.outer * Math.sin(a1);
    var ix1 = R.cx + R.inner * Math.cos(a1), iy1 = R.cy + R.inner * Math.sin(a1);
    var ix0 = R.cx + R.inner * Math.cos(a0), iy0 = R.cy + R.inner * Math.sin(a0);
    return "M" + ox0 + " " + oy0 +
           " A" + R.outer + " " + R.outer + " 0 0 1 " + ox1 + " " + oy1 +
           " L" + ix1 + " " + iy1 +
           " A" + R.inner + " " + R.inner + " 0 0 0 " + ix0 + " " + iy0 + " Z";
  }
  function slotDeg(i) { return i * (360 / R.N); }   // slot 0 = top, clockwise

  function renderRadial() {
    if (!radialEl) {
      radialEl = document.createElementNS(SVGNS, "svg");
      radialEl.setAttribute("id", "ewi-radial");
      radialEl.setAttribute("viewBox", "0 0 " + R.size + " " + R.size);
      radialEl.setAttribute("width", R.size); radialEl.setAttribute("height", R.size);
      radialEl.setAttribute("role", "group");
      radialEl.setAttribute("aria-label", "EWI tool wheel — drag a slice to rearrange");
      radialWrap.insertBefore(radialEl,readout);
    }
    R.N = Math.max(1, order.length);   // one sector per product — no empty slice
    radialEl.textContent = "";
    var wedge = topWedgePath();
    var labelR = (R.outer + R.inner) / 2 + 6;

    order.forEach(function (it, i) {
      var g = document.createElementNS(SVGNS, "g");
      g.setAttribute("class", "slot slice");
      g.setAttribute("data-name", it.name);
      g.setAttribute("transform", "rotate(" + slotDeg(i) + " " + R.cx + " " + R.cy + ")");
      g.style.cursor = "grab";

      // Native tooltip + screen-reader label on hover/focus.
      var ttl = document.createElementNS(SVGNS, "title");
      ttl.textContent = it.kicker ? (it.name + " — " + it.kicker) : it.name;
      g.appendChild(ttl);

      var path = document.createElementNS(SVGNS, "path");
      path.setAttribute("class", "wedge");
      path.setAttribute("d", wedge);
      path.setAttribute("fill", it.color);
      path.setAttribute("stroke", "var(--bg,#fff)");
      path.setAttribute("stroke-width", "3");
      g.appendChild(path);

      // Label: placed at the top mid-band, then COUNTER-rotated so it stays upright.
      var lg = document.createElementNS(SVGNS, "g");
      lg.setAttribute("transform",
        "translate(" + R.cx + " " + (R.cy - labelR) + ") rotate(" + (-slotDeg(i)) + ")");
      var lines = wrapLabel(it.name.replace(/^EWI /,''));
      if(lines.length===1&&lines[0].length>10)lines=wrapLabel(it.name)
      lg.setAttribute('transform','translate(280 95) rotate('+(slotDeg(i)>=0&&slotDeg(i)<180?-90:90)+')')

      lines.forEach(function (ln, li2) {
        var tx = document.createElementNS(SVGNS, "text");
        tx.setAttribute("class", "lbl");
        tx.setAttribute("text-anchor", "middle");
        tx.setAttribute("y", (li2 - (lines.length - 1) / 2) * 14);
        tx.textContent = ln;
        lg.appendChild(tx);
      });
      g.appendChild(lg);

      g.setAttribute('tabindex',0);g.setAttribute('role','link');g.setAttribute('aria-label',it.name)
      g.onfocus=g.onpointerenter=e=>shine(g,it,i,e)
      g.onblur=g.onpointerleave=()=>{if(g.classList.contains('lit'))dim()}
      g.onkeydown=e=>{
        if(e.key==='Enter'||e.key===' '){e.preventDefault();go(it)}
        if(/^Arrow/.test(e.key)){e.preventDefault();radialEl.querySelectorAll('.slice')[(i+R.N+(/Right|Down/.test(e.key)?1:-1))%R.N].focus()}
      }
      radialEl.appendChild(g);
    });

    // hub
    var hub = document.createElementNS(SVGNS, "circle");
    hub.setAttribute("class", "hub"); hub.setAttribute("cx", R.cx); hub.setAttribute("cy", R.cy);
    hub.setAttribute("r", R.inner - 6); hub.setAttribute("stroke", "var(--hair,#e6e6eb)"); hub.setAttribute("stroke-width", "1.5");
    radialEl.appendChild(hub);
    hubTitle = document.createElementNS(SVGNS, "text");
    hubTitle.setAttribute("class", "hubtx"); hubTitle.setAttribute("x", R.cx); hubTitle.setAttribute("y", R.cy - 2); hubTitle.textContent = "EWI";
    radialEl.appendChild(hubTitle);
    hubSub = document.createElementNS(SVGNS, "text");
    hubSub.setAttribute("class", "hubsub"); hubSub.setAttribute("x", R.cx); hubSub.setAttribute("y", R.cy + 14); hubSub.textContent = "drag to arrange";
    radialEl.appendChild(hubSub);

    lights();wireRadialDrag();
  }

  function setHub(title, sub) {
    if (hubTitle) {hubTitle.textContent=title;hubTitle.style.fontSize=Math.min(17,245/title.length)+'px'}
    if (hubSub) hubSub.textContent = sub || "";
  }
  function resetHub() { setHub("EWI", "drag to arrange"); }

  function wrapLabel(name) {
    var parts = name.split(" ").filter(Boolean);
    if (parts.length === 1) return [name];               // single word stays on one line
    if (parts.length === 2) return [parts[0], parts[1]]; // e.g. "EWI Grid" -> EWI / Grid
    return [parts[0], parts.slice(1).join(" ")];         // 3+ words: first, then the rest
  }

  function wireRadialDrag() {
    var dragging = null, dragName = null, startAng = 0, moved = false, downXY = null;

    function angleAt(e) {
      var rect = radialEl.getBoundingClientRect();
      var scale = R.size / rect.width;
      var x = (e.clientX - rect.left) * scale - R.cx;
      var y = (e.clientY - rect.top) * scale - R.cy;
      var deg = Math.atan2(y, x) * 180 / Math.PI + 90; // 0 at top, clockwise
      return (deg % 360 + 360) % 360;
    }
    function slotFromAngle(deg) {
      return ((Math.round(deg / (360 / R.N)) % R.N) + R.N) % R.N;
    }

    Array.prototype.forEach.call(radialEl.querySelectorAll(".slice"), function (g) {
      g.addEventListener("pointerdown", function (e) {
        e.preventDefault();
        dragging = g; dragName = g.getAttribute("data-name"); moved = false;
        downXY = { x: e.clientX, y: e.clientY };
        startAng = angleAt(e);
        g.classList.add("dragging"); g.style.transition = "none";
        var wedge = g.querySelector(".wedge"); if (wedge) wedge.setAttribute("transform-origin", R.cx + "px " + R.cy + "px");
        radialEl.setPointerCapture && radialEl.setPointerCapture(e.pointerId);
        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp, { once: true });
        window.addEventListener("pointercancel", cancelDrag, { once:true });
      });
    });

    function onMove(e) {
      if (!dragging) return;
      var d = Math.hypot(e.clientX - downXY.x, e.clientY - downXY.y);
      if (d > 6) moved = true;
      var deg = angleAt(e);
      // make the dragged slice follow the pointer angle live
      dragging.setAttribute("transform", "rotate(" + deg + " " + R.cx + " " + R.cy + ")");
      var curIdx = order.findIndex(function (x) { return x.name === dragName; });
      var target = slotFromAngle(deg);
      if (target !== curIdx) {
        var m = order.splice(curIdx, 1)[0];
        order.splice(target, 0, m);
        // re-render the OTHERS to their new slots (they transition = liquid flow);
        // keep dragged element under the pointer.
        renderRadialKeepDragging(dragName, deg);
      }
    }
    function renderRadialKeepDragging(name, deg) {
      renderRadial();
      dragging = radialEl.querySelector('.slice[data-name="' + cssEsc(name) + '"]');
      if (dragging) {
        dragging.classList.add("dragging");
        dragging.style.transition = "none";
        dragging.setAttribute("transform", "rotate(" + deg + " " + R.cx + " " + R.cy + ")");
      }
      window.addEventListener("pointermove", onMove);
    }
    function cancelDrag(){
      window.removeEventListener("pointerup",onUp);moved=true;onUp()
    }
    function onUp() {
      window.removeEventListener("pointercancel",cancelDrag)
      window.removeEventListener("pointermove", onMove);
      var name = dragName, wasMoved = moved;
      if (dragging) { dragging.classList.remove("dragging"); dragging.style.transition = ""; }
      saveOrder(order);
      renderRadial(); // settle dragged slice into its slot with transition
      dragging = null; dragName = null;
      if (!wasMoved) { var it = order.find(function (x) { return x.name === name; }); go(it); }
    }
  }

  /* -------- helpers --------------------------------------------------------- */
  function escapeHtml(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function cssEsc(s) { return String(s).replace(/["\\]/g, "\\$&"); }

  /* -------- boot ------------------------------------------------------------ */
  function lightCard(card){
    const it=items.find(x=>x.name===card.dataset.name)
    const i=items.indexOf(it)
    if(!it)return
    card.style.setProperty('--hue',it.color)
    const eq=document.createElement('span')
    eq.className='equalizer';eq.setAttribute('aria-hidden','true')
    for(let k=0;k<7;k++){
      let tick=document.createElement('i')
      tick.style.animationDelay=(-k*133%470)+'ms';eq.append(tick)
    }
    card.append(eq)
    function move(e){
      const r=card.getBoundingClientRect()
      card.style.setProperty('--x',(e.clientX-r.left)+'px')
      card.style.setProperty('--y',(e.clientY-r.top)+'px')
    }
    function on(e){
      soundOnHover(e,it)
      if(card.classList.contains('dragging')||card.classList.contains('lit'))return
      card.classList.add('lit')
      voice=i%5
      if(e.type==='pointerenter')move(e)
      if(reduce)return
      for(let j=0;j<9;j++){
        const s=document.createElement('span'),a=j*2*Math.PI/9
        s.className='glint';card.append(s)
        s.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translate('+45*Math.cos(a)+'px,'+45*Math.sin(a)+'px)'}],{duration:400+30*j}).onfinish=()=>s.remove()
      }
    }
    const off=()=>card.classList.remove('lit')
    card.addEventListener('pointermove',move)
    card.addEventListener('pointerenter',on)
    card.addEventListener('focusin',on)
    card.addEventListener('pointerleave',off)
    card.addEventListener('focusout',off)
    card.addEventListener('pointercancel',off)
  }
  panel()
  GRID.querySelectorAll('.tile').forEach(lightCard)

  wireGridDrag();      // enable long-hold drag reordering on the Grid cards
  applyGridOrder();    // reflect the saved order in the Grid on first paint
  var initial = "radial";
  try { initial = localStorage.getItem(VIEW_KEY) || "radial"; } catch (e) {}
  if (initial !== "grid" && initial !== "list" && initial !== "radial") initial = "radial";
  const hiddenKey='ewi-home-hidden-v1', tiles=[...GRID.querySelectorAll('.tile')]
  const edit=document.createElement('button'), picker=document.createElement('dialog'), empty=document.createElement('p')
  edit.type='button';edit.id='editTools';edit.textContent='Edit tools';edit.setAttribute('aria-haspopup','dialog')
  bar.append(edit)
  empty.textContent='All tools hidden. Use Edit tools to bring them back.'
  empty.style.textAlign='center'; empty.hidden=true;bar.after(empty)
  picker.id='toolPicker';picker.setAttribute('aria-labelledby','toolTitle')
  picker.innerHTML=`<h2 id="toolTitle">Your tools</h2><p>Choose what appears in Radial, Grid and List on this browser.</p><div id="toolChecks"></div><footer><button id="resetTools">Reset to default</button><button id="cancelTools">Cancel</button><button id="saveTools">Save</button></footer>`
  document.body.append(picker)
  css.textContent+=`
  #ewi-viewbar{gap:10px;align-items:center;flex-wrap:wrap}
  #editTools,#toolPicker button{font:600 14px system-ui;border:1px solid var(--hair,#ccc);border-radius:24px;background:transparent;color:inherit;cursor:pointer;padding:10px 15px}
  #toolPicker{margin:auto;background:var(--bg,Canvas);color:var(--ink,CanvasText);border:1px solid var(--hair,#ccc);border-radius:22px;width:min(560px,94vw);max-height:86dvh;box-sizing:border-box;padding:20px;box-shadow:0 16px 65px #0003}
  #toolPicker[open]{display:flex;flex-direction:column;gap:12px}
  #toolPicker::backdrop{background:#06132788;backdrop-filter:blur(5px)}
  #toolPicker h2{margin:0;font:650 24px system-ui;letter-spacing:-.6px}
  #toolPicker p{font:14px/1.45 system-ui;margin:0}
  #toolChecks{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(210px,100%),1fr));overflow:auto;overscroll-behavior:contain;gap:5px}
  #toolChecks label{display:flex;align-items:center;gap:10px;cursor:pointer;background:color-mix(in srgb,currentColor 5%,transparent);border-radius:10px;padding:12px;font:550 14px system-ui}
  #toolChecks input{appearance:auto;accent-color:#2264dc;width:19px;height:19px;margin:0;flex:none}
  #toolPicker footer{display:flex;flex-wrap:wrap;gap:6px;padding:8px 0 0;margin:0;border:0;justify-content:flex-end}
  #toolPicker #saveTools{background:#2059ca;color:white}
  #toolPicker #resetTools{margin-right:auto;padding-inline:4px;border:0}
  `
  let hiddenTools=new Set()
  function readTools(){try{hiddenTools=new Set(JSON.parse(localStorage.getItem(hiddenKey)||'[]'))}catch{}}
  function syncTools(){
    order=loadOrder().filter(it=>!hiddenTools.has(it.name))
    tiles.forEach(tile=>{if(hiddenTools.has(tile.dataset.name))tile.remove();else GRID.append(tile)})
    empty.hidden=!!order.length
    edit.textContent=order.length===items.length?'Edit tools':'Edit tools · '+order.length+'/'+items.length
    if(readout)readout.textContent=''
    setView(currentView,false)
  }
  edit.onclick=()=>{
    const box=picker.querySelector('#toolChecks');box.replaceChildren()
    for(const it of loadOrder()){
      const row=document.createElement('label'),check=document.createElement('input')
      check.type='checkbox';check.value=it.name;check.checked=!hiddenTools.has(it.name)
      row.append(check,it.name);box.append(row)
    }
    picker.showModal();box.scrollTop=0
  }
  picker.querySelector('#cancelTools').onclick=()=>picker.close()
  function commitTools(reset){
    hiddenTools=new Set(reset?[]:[...picker.querySelectorAll('input:not(:checked)')].map(x=>x.value))
    let saved=true
    try{if(reset)localStorage.removeItem(ORDER_KEY);localStorage.setItem(hiddenKey,JSON.stringify([...hiddenTools]))}catch{saved=false}
    picker.close();syncTools()
    if(!saved)hintEl.textContent='Browser storage unavailable. Changes apply to this tab only.'
  }
  picker.querySelector('#resetTools').onclick=()=>commitTools(true)
  picker.querySelector('#saveTools').onclick=()=>commitTools(false)
  window.addEventListener('storage',e=>{if([hiddenKey,ORDER_KEY,null].includes(e.key)){readTools();syncTools()}})
  readTools();currentView=initial;syncTools()

})();
