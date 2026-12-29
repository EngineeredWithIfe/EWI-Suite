/* =========================================================================
   EWI App — UI wiring, live refresh loop, dual clocks, rendering
   LIVE DATA ONLY — no demo fallbacks. Failures are reported honestly.
   ========================================================================= */
"use strict";

(() => {
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  const state = {
    analyses: new Map(),     // symbol -> analysis
    unavailable: [],         // symbols with no live data
    horizon: "24h",
    plan: null,
    refreshTimer: null,
    loading: false,

  };

  // ------------------------------------------------------------------
  // Formatting helpers
  // ------------------------------------------------------------------
  const fmtUsd = (x) => x == null ? "—" : `$${x.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const fmtPct = (x) => x == null ? "—" : `${x >= 0 ? "+" : ""}${x.toFixed(2)}%`;
  const pctClass = (x) => x == null ? "" : x >= 0 ? "up" : "down";
  const scoreClass = (s) => s >= 65 ? "score-hi" : s >= 45 ? "score-mid" : "score-lo";
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // ------------------------------------------------------------------
  // Dual clocks: Market (ET) + Local — each in military AND standard time.
  // Local clock follows the device timezone, so it adjusts automatically
  // when you travel across states or countries.
  // ------------------------------------------------------------------
  function fmtBoth(date, timeZone) {
    const mil = new Intl.DateTimeFormat("en-US", { timeZone, hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(date);
    const std = new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", minute: "2-digit", second: "2-digit", hour12: true }).format(date);
    return `${mil} / ${std}`;
  }

  function updateClocks() {
    const now = new Date();
    $("#market-clock").textContent = fmtBoth(now, EWI_CONFIG.marketTimezone);

    const localTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    $("#local-clock").textContent = fmtBoth(now, localTz);
    const s = EWIData.loadSettings();
    const label = s.address ? `LOCAL · ${s.address.toUpperCase()}` : `LOCAL · ${localTz.replace(/_/g, " ").toUpperCase()}`;
    $("#local-clock-label").textContent = label;

    // Travel detection: if the device timezone changed, adjust + notify.
    if (s.lastTimezone && s.lastTimezone !== localTz) {
      const notice = $("#tz-notice");
      notice.hidden = false;
      notice.textContent = `Timezone change detected (${s.lastTimezone} → ${localTz}). Clocks adjusted automatically. If you have relocated, update your address in Settings.`;
    }
    if (s.lastTimezone !== localTz) {
      EWIData.saveSettings({ ...s, lastTimezone: localTz });
    }

    // Market open/closed (09:30–16:00 ET, weekdays)
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: EWI_CONFIG.marketTimezone, hour: "numeric", minute: "numeric", hour12: false, weekday: "short",
    }).formatToParts(now);
    const get = (t) => parts.find(p => p.type === t)?.value;
    const mins = parseInt(get("hour"), 10) * 60 + parseInt(get("minute"), 10);
    const isWeekday = !["Sat", "Sun"].includes(get("weekday"));
    const open = isWeekday && mins >= 570 && mins < 960;
    const el = $("#market-state");
    el.textContent = open ? "Market OPEN" : "Market CLOSED";
    el.className = `pill ${open ? "pill-open" : "pill-closed"}`;
  }

  // ------------------------------------------------------------------
  const symbols = [...new Set(EWI_CONFIG.universe.map(u=>u.symbol))];
  const prefix = 'etcc.web.';
  function readFeed(key) {
    try {
      const record=JSON.parse(localStorage.getItem(prefix+key));
      if(record && record.at<=Date.now() && Date.now()-record.at<7*86400000)return record;
    } catch {}
  }
  function remember(key,data,at) {
    try { localStorage.setItem(prefix+key,JSON.stringify({at,data})); } catch {}
  }
  // The existing JSON API also works during an installation upgrade.
  const stamp=at=>new Date(at).toLocaleString();
  let quoteTime=0,newsTime=0,newsBusy=false;
  function follow(kind,names,apply){
    return WebFeed.news(true).then(items=>apply(items,true,Date.now()));
  }
  function restoreQuotes(){
    const old=readFeed('quotes');
    if(!old)return;
    for(const sym of symbols){
      const q=old.data?.[sym];
      if(Number.isFinite(q?.price)&&q.symbol===sym){
        const a=EWIPlanner.analyze(sym,q,[]);a.saved=true;state.analyses.set(sym,a);
      }
    }
    if(!state.analyses.size)return;
    quoteTime=old.at;
    $('#data-mode').textContent='SAVED';
    $('#last-refresh').textContent='Snapshot · '+stamp(old.at);
    renderAll();
  }
  async function refreshQuotes(){
    if(state.loading)return;
    state.loading=true;
    const progress=$('#load-progress'),mode=$('#data-mode');
    progress.textContent='Checking market data…';
    try{
      const quotes=await WebFeed.quotes(symbols);
      const next=new Map();
      for(const [sym,q] of Object.entries(quotes))next.set(sym,EWIPlanner.analyze(sym,q,[]));
      if(!next.size)throw Error('No quotes');
      state.analyses=next;quoteTime=Date.now();
      remember('quotes',quotes,quoteTime);
      $('#last-refresh').textContent='Checked · '+stamp(quoteTime);
      mode.textContent='Delayed';mode.className='pill pill-neutral';
      progress.textContent=next.size+' of '+symbols.length+' symbols · TradingView · Quotes may be delayed. Latest session '+Object.values(quotes).map(q=>q.day).sort().at(-1);
      WebFeed.grade(quotes);
    }catch(e){
      console.warn('Market scan',e);
      for(const a of state.analyses.values())a.saved=true;
      mode.textContent=quoteTime?'Saved':'Unavailable';
      progress.textContent=quoteTime?'Update unavailable. Showing saved quotes.':'Quotes unavailable. Choose Refresh to retry.';
      if(!quoteTime)$('#movers-body').innerHTML='<tr><td colspan="9">Waiting for market data.</td></tr>';
    }finally{
      state.loading=false;renderAll();renderJournal();
    }
  }
  // ------------------------------------------------------------------
  // Renderers
  // ------------------------------------------------------------------
  function renderAll() {
    const eligible=[...state.analyses.values()].filter(a=>!a.saved&&a.quote.current&&a.sma50&&a.atr14);
    $('#generate-plan').disabled=eligible.length<10;
    WebFeed.radar(eligible);
    renderMovers();
    // Watchlist/Patterns are heavy with 500+ names — only build the visible one.
    if (!$("#tab-watchlist").hidden) renderWatchlist();
    if (!$("#tab-patterns").hidden) renderPatterns();
  }

  function renderMovers() {
    const body = $("#movers-body");
    const all = Array.from(state.analyses.values());
    if (!all.length) return;
    const h = state.horizon;
    const pool = all
      .filter(a => Number.isFinite(a.changes[h]))
      .sort((x, y) => Math.abs(y.changes[h]) - Math.abs(x.changes[h]));

    const rows = window.deskRows(pool,h);
    if(pool.length && !rows.length){
      body.innerHTML='<tr><td colspan="9" class="center muted">No matches. <button class="btn" id="resetSearch">Clear filters</button></td></tr>';
      $('#resetSearch').onclick=()=>{ $('#side').value=$('#query').value='';renderMovers(); };
      return;
    }
    if (!rows.length) {
      body.innerHTML = `<tr><td colspan="9" class="muted center">No symbols have enough history for this horizon.</td></tr>`;
      return;
    }

    body.innerHTML = rows.map((a, i) => {
      const chg = a.changes[h];
      const hasTrend = a.sma50 != null && a.sma200 != null;
      const trend = hasTrend ? (a.sma50 > a.sma200 ? "▲ Up" : "▼ Down") : "—";
      const trendCls = hasTrend ? (a.sma50 > a.sma200 ? "up" : "down") : "";
      return `<tr>
        <td>${i + 1}</td>
        <td class="sym">${esc(a.symbol)}${a.saved?" · saved":""}</td>
        <td class="num">${fmtUsd(a.price)}</td>
        <td class="num ${pctClass(chg)}">${fmtPct(chg)}</td>
        <td>${esc(a.name)}</td>
        <td class="muted">${esc(a.sector)}</td>
        <td class="num">${a.rsi14 != null ? a.rsi14.toFixed(0) : "—"}</td>
        <td class="num"><span class="score-badge ${scoreClass(a.score.total)}">${a.score.total}</span></td>
        <td class="${trendCls}">${trend}</td>
      </tr>`;
    }).join("");
  }

  function drawSparkline(canvas, values, positive) {
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth || 240, h = canvas.clientHeight || 48;
    canvas.width = w * dpr; canvas.height = h * dpr;
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);
    if (!values || values.length < 2) return;
    const min = Math.min(...values), max = Math.max(...values);
    const span = max - min || 1;
    const color = positive ? "#4986d9" : "#ff5d6c";
    ctx.beginPath();
    values.forEach((v, i) => {
      const x = (i / (values.length - 1)) * w;
      const y = h - 3 - ((v - min) / span) * (h - 6);
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    });
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath();
    ctx.fillStyle = positive ? "rgba(46,204,143,0.08)" : "rgba(255,93,108,0.08)";
    ctx.fill();
  }

  function renderWatchlist() {
    const grid = $("#watchlist-grid");
    const all = Array.from(state.analyses.values())
      .filter(a=>[a.symbol,a.name,a.sector].join(" ").toLowerCase().includes($("#watchQuery").value.trim().toLowerCase()))
      .sort((x, y) => y.score.total - x.score.total);
    if (!all.length) { grid.innerHTML = state.analyses.size ? "No matches. Try another symbol." : "Waiting for quotes…"; return; }

    grid.innerHTML = all.map(a => `
      <article class="card" aria-label="${esc(a.symbol)} card">
        <div class="card-top">
          <span class="sym">${esc(a.symbol)}${a.saved?" · saved":""}</span>
          <span class="score-badge ${scoreClass(a.score.total)}">${a.score.total}</span>
        </div>
        <p class="name">${esc(a.name)} · ${esc(a.sector)}</p>
        <div class="card-top">
          <span class="price">${fmtUsd(a.price)}</span>
          <span class="${pctClass(a.changes["24h"])}">${fmtPct(a.changes["24h"])}</span>
        </div>
        <canvas data-spark="${esc(a.symbol)}" aria-hidden="true"></canvas>
        <div class="card-meta">
          <span>6M ${fmtPct(a.changes["6m"])}</span>
          <span>RSI ${a.rsi14 != null ? a.rsi14.toFixed(0) : "—"}</span>
          ${a.score.confidence != null ? `<span class="conf-chip conf-${(a.score.confidence >= 70 ? "high" : a.score.confidence >= 45 ? "medium" : "low")}" title="Signal confidence">${a.score.confidence >= 70 ? "High" : a.score.confidence >= 45 ? "Med" : "Low"} ${a.score.confidence}</span>` : ""}
        </div>
      </article>`).join("");

    for (const a of all) {
      const canvas = grid.querySelector(`canvas[data-spark="${CSS.escape(a.symbol)}"]`);
      if (canvas) {
        const vals = a.closes.slice(-126);
        drawSparkline(canvas, vals, vals.length > 1 ? vals[vals.length - 1] >= vals[0] : true);
      }
    }
  }

  function renderPatterns() {
    const list = $("#patterns-list");
    const items = [];
    for (const a of state.analyses.values()) {
      for (const p of a.patterns) items.push({ a, p });
    }
    if (!items.length) { list.innerHTML = `<p class="muted">No patterns detected yet — check quote coverage.</p>`; return; }
    items.sort((x, y) => (y.p.bias - x.p.bias) || (y.a.score.total - x.a.score.total));
    list.innerHTML = items.map(({ a, p }) => `
      <div class="pattern-item ${p.bias > 0 ? "bull" : p.bias < 0 ? "bear" : ""}">
        <div class="head">
          <span class="sym">${esc(a.symbol)}${a.saved?" · saved":""}</span>
          <strong>${esc(p.label)}</strong>
          <span class="muted small">${esc(a.name)} · ${fmtUsd(a.price)} · Score ${a.score.total}</span>
        </div>
        <p class="note">${esc(p.note)}</p>
      </div>`).join("");
  }

  // ------------------------------------------------------------------
  // Daily plan
  // ------------------------------------------------------------------
  function generatePlan() {
    const s = EWIData.loadSettings();
    const analyses = Array.from(state.analyses.values()).filter(a => !a.saved && a.quote.current && a.sma50 && a.atr14);
    if (!analyses.length) return;
    state.plan = EWIPlanner.buildDailyPlan(analyses, Number(s.capital) || 10000, s.riskProfile);
    WebFeed.savePlan(state.plan,EWIPlanner.planToText(state.plan));
    renderPlan();
    $("#export-plan").disabled = false;
    $("#export-plan-pdf").disabled = false;
    $("#print-plan").disabled = false;
    attachPlanHeadlines();
  }

  /** Pull multi-source headlines (Yahoo, Google News wire [Reuters/
   *  Bloomberg/WSJ…], CNBC, MarketWatch) for the plan's names and
   *  fold them into the plan summary. Optional — plan stands without it. */
  async function attachPlanHeadlines() {
    const plan = state.plan;
    if (!plan) return;
    try {
      const syms = [...new Set(
        [...plan.longTerm, ...plan.timesheet].map(x => x.symbol))].slice(0, 12);
      const items = await EWIData.getNews(syms);
      if (state.plan !== plan) return; // a newer plan superseded this one
      plan.headlines = (items || []).slice(0, 12);
      renderPlan();
    } catch (_) { /* headlines are additive — never block the plan */ }
  }

  function renderPlan() {
    const p = state.plan;
    const out = $("#plan-output");
    if (!p) return;
    const dq = p.dataQuality;

    out.innerHTML = `
      <div class="plan-banner">
        <h3>Plan for ${esc(p.forTradingDay)} — market open 09:30 ET</h3>
        <p class="muted small">Generated ${new Date(p.generatedAt).toLocaleString()} · Capital ${fmtUsd(p.capital)} · Profile: ${esc(p.profile)} · Cash reserve ${fmtUsd(p.cashReserve)} · ${dq.total} symbols · Delayed web data</p>
        ${p.regime ? `<div class="regime-strip regime-${esc(p.regime.state)}">
          <span class="regime-tag">${esc(p.regime.label)}</span>
          <span class="muted small">Breadth ${p.regime.breadth50}% &gt; 50-SMA · ${p.regime.breadth200}% &gt; 200-SMA · target exposure ${Math.round(p.regime.exposure * 100)}% · avg confidence ${p.regime.avgConfidence}</span>
          <span class="regime-note">${esc(p.regime.note)}</span>
        </div>` : ""}
      </div>

      <div class="plan-section">
        <h3>1 · Long-Term Buys (execute at/after the 09:30 ET open)</h3>
        ${p.longTerm.length ? p.longTerm.map(x => `
          <div class="plan-card">
            <div class="row1">
              <span><span class="sym">${esc(x.symbol)}</span> ${esc(x.name)} <span class="muted small">· ${esc(x.sector)}</span></span>
              <span class="chips">
                ${x.confidence != null ? `<span class="conf-chip conf-${esc((x.confidenceLabel||"").toLowerCase())}" title="Signal confidence">${esc(x.confidenceLabel)} · ${x.confidence}</span>` : ""}
                <span class="score-badge ${scoreClass(x.score)}">${x.score}/100</span>
              </span>
            </div>
            <div class="nums">
              <span>Buy ≈ <b>${fmtUsd(x.price)}</b></span>
              <span>Allocate <b>${fmtUsd(x.allocation)}</b> (${x.shares} sh)</span>
              <span>Stop <b>${fmtUsd(x.stop)}</b></span>
              <span>12-mo target <b>${fmtUsd(x.target12m)}</b></span>
            </div>
            ${x.tranches && x.tranches.length ? `<div class="tranche-ladder">
              <span class="ladder-label">Entry ladder:</span>
              ${x.tranches.map(tr => `<span class="tranche">${esc(tr.label)} → <b>${fmtUsd(tr.price)}</b> <span class="muted small">(${tr.shares} sh)</span></span>`).join("")}
              <span class="muted small">Trim into strength if RSI &gt; ${x.trimAtRsi}.</span>
            </div>` : ""}
            <p class="thesis">${esc(x.thesis)}</p>
          </div>`).join("") : `<p class="muted">No names currently clear the quality bar (score, quality gate, and diversification cap). Cash is a position.</p>`}
      </div>

      <div class="plan-section">
        <h3>2 · Intraday Trade Timesheet (all times ET)</h3>
        ${p.timesheet.length ? p.timesheet.map(t => t.noTrade ? `
          <div class="plan-card no-trade">
            <div class="row1">
              <span><span class="sym">${esc(t.symbol)}</span> ${esc(t.name)} · <em>${esc(t.setup)}</em></span>
              <span class="timesheet-window muted">Stand aside</span>
            </div>
            <p class="thesis">${esc(t.rationale)}</p>
          </div>` : `
          <div class="plan-card">
            <div class="row1">
              <span><span class="sym">${esc(t.symbol)}</span> ${esc(t.name)} · <em>${esc(t.setup)}</em></span>
              <span class="chips">
                ${t.confidence != null ? `<span class="conf-chip conf-${esc((t.confidenceLabel||"").toLowerCase())}" title="Setup confidence">${esc(t.confidenceLabel)} · ${t.confidence}</span>` : ""}
                <span class="timesheet-window">BUY ${esc(t.buyWindow)} → SELL ${esc(t.sellWindow)}</span>
              </span>
            </div>
            <div class="nums">
              <span>Entry ≈ <b>${fmtUsd(t.entry)}</b></span>
              <span>T1 <b>${fmtUsd(t.target1)}</b></span>
              <span>T2 <b>${fmtUsd(t.target2)}</b></span>
              <span>Stop <b>${fmtUsd(t.stop)}</b></span>
              <span>R:R <b>${t.riskReward}</b></span>
              <span>Size <b>${t.shares} sh</b></span>
              <span>ATR <b>${t.expectedMovePct != null ? t.expectedMovePct.toFixed(1) + "%" : "—"}</b></span>
            </div>
            <p class="thesis"><span class="manage-tip">Scale at T1, trail the runner by ${t.trailAfterT1Atr} ATR toward T2.</span> ${esc(t.rationale)}</p>
          </div>`).join("") : `<p class="muted">No sufficiently volatile candidates today.</p>`}
      </div>

      <div class="plan-section">
        <h3>3 · Market headlines <span class="muted small">(multi-source: Yahoo · Google News wire · CNBC · MarketWatch)</span></h3>
        ${p.headlines && p.headlines.length ? p.headlines.map(n => `
          <div class="plan-card">
            <div class="row1">
              <span><a href="${esc(n.url)}" target="_blank" rel="noopener noreferrer">${esc(n.headline)}</a></span>
            </div>
            <p class="thesis muted small">${esc(n.source)}${n.datetime ? " · " + new Date(n.datetime).toLocaleString() : ""}</p>
          </div>`).join("") : `<p class="muted">No headlines attached. See News for updates.</p>`}
      </div>

      <div class="plan-section">
        <h3>4 · Execution Platforms</h3>
        ${p.platforms.map(pf => `
          <div class="plan-card">
            <div class="row1"><strong>${esc(pf.name)}</strong><span class="muted small">Day trading: ${esc(pf.dayTrading)}</span></div>
            <p class="thesis">${esc(pf.best)} · Fees: ${esc(pf.fees)}</p>
          </div>`).join("")}
      </div>

      <div class="disclaimer-box">
        <strong>Risk &amp; Compliance</strong>
        <ul>${p.disclaimers.map(d => `<li>${esc(d)}</li>`).join("")}</ul>
      </div>`;
  }

  function exportPlan() {
    if (!state.plan) return;
    const text = EWIPlanner.planToText(state.plan);
    const blob = new Blob([text], { type: "text/plain" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `EWI-daily-plan-${state.plan.forTradingDay}.txt`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  /**
   * Export the Daily Investment Plan as a polished, print-ready PDF.
   * Zero external dependencies — builds a self-contained, light-theme,
   * accessibility-minded (WCAG 2.2 AA contrast, semantic headings)
   * document in an isolated window and hands it to the browser's own
   * print engine ("Save as PDF"). Works fully offline; no data leaves
   * the device (data-sovereignty by design).
   */
  function exportPlanPDF() {
    const p = state.plan;
    if (!p) return;
    const money = (n) => `$${Math.round(Number(n) || 0).toLocaleString()}`;
    const money2 = (n) => `$${(Number(n) || 0).toFixed(2)}`;
    const e = (s) => String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const dq = p.dataQuality || { mode: "—", live: 0, total: 0 };
    const genLocal = new Date(p.generatedAt).toLocaleString();

    const longRows = (p.longTerm || []).map(r => `
      <tr>
        <td class="sym">${e(r.symbol)}</td>
        <td>${e(r.name)}</td>
        <td class="num"><span class="score">${e(r.score)}</span></td>
        <td class="num">${r.confidenceLabel ? e(r.confidenceLabel) + " · " + e(r.confidence) : "—"}</td>
        <td class="num">${money2(r.price)}</td>
        <td class="num">${money(r.allocation)}<span class="sub"> · ${e(r.shares)} sh</span></td>
        <td class="num">${money2(r.stop)}</td>
        <td class="num">${money2(r.target12m)}</td>
      </tr>
      <tr class="thesis-row"><td></td><td colspan="7" class="thesis">${e(r.thesis)}${r.tranches && r.tranches.length ? " · Entry ladder: " + r.tranches.map(t => e(t.label) + " @ " + money2(t.price)).join(" | ") : ""}</td></tr>`).join("");

    const tradeRows = (p.timesheet || []).map(t => t.noTrade ? `
      <tr>
        <td class="sym">${e(t.symbol)}</td>
        <td>${e(t.setup)}</td>
        <td class="win" colspan="6">Stand aside — ${e(t.rationale)}</td>
      </tr>` : `
      <tr>
        <td class="sym">${e(t.symbol)}</td>
        <td>${e(t.setup)}<span class="sub"> · ${e(t.confidenceLabel)} (${e(t.confidence)})</span></td>
        <td class="win">${e(t.buyWindow)} → ${e(t.sellWindow)}</td>
        <td class="num">${money2(t.entry)}</td>
        <td class="num">${money2(t.target1)}<span class="sub"> / ${money2(t.target2)}</span></td>
        <td class="num">${money2(t.stop)}</td>
        <td class="num">${e(t.riskReward)}</td>
        <td class="num">${e(t.shares)}</td>
      </tr>
      <tr class="thesis-row"><td></td><td colspan="7" class="thesis">${e(t.rationale)}</td></tr>`).join("");

    const headlines = (p.headlines && p.headlines.length) ? `
      <section>
        <h2>Market headlines</h2>
        <ul class="news">
          ${p.headlines.map(h => `<li><span class="src">${e(h.source)}</span> ${e(h.headline)}</li>`).join("")}
        </ul>
      </section>` : "";

    const platforms = (p.platforms || []).map(pf =>
      `<li><strong>${e(pf.name)}</strong> — ${e(pf.best)} <span class="sub">(${e(pf.fees)}; day trading: ${e(pf.dayTrading)})</span></li>`).join("");

    const disclaimers = (p.disclaimers || []).map(d => `<li>${e(d)}</li>`).join("");

    const html = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8">
<title>EWI Daily Investment Plan — ${e(p.forTradingDay)}</title>
<style>
  :root{ --ink:#0b1220; --muted:#5b6472; --line:#d9dee7; --brand:#1f5fd0;
         --brand-soft:#eef4ff; --up:#2258ad; --down:#b42318; --band:#f6f8fc; }
  *{ box-sizing:border-box; }
  html,body{ margin:0; padding:0; }
  body{ font:13px/1.5 -apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;
        color:var(--ink); background:#fff; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
  .page{ max-width:820px; margin:0 auto; padding:32px 36px; }
  header.doc{ display:flex; justify-content:space-between; align-items:flex-start;
        border-bottom:3px solid var(--brand); padding-bottom:14px; margin-bottom:18px; }
  .brand{ display:flex; align-items:center; gap:10px; }
  .mark{ font-size:26px; color:var(--brand); line-height:1; }
  .brand h1{ font-size:18px; margin:0; letter-spacing:.2px; }
  .brand .sub{ font-size:11px; color:var(--muted); text-transform:uppercase; letter-spacing:1.5px; }
  .meta{ text-align:right; font-size:11px; color:var(--muted); }
  .meta .day{ font-size:15px; color:var(--ink); font-weight:700; }
  .chips{ display:flex; gap:8px; flex-wrap:wrap; margin:14px 0 22px; }
  .chip{ background:var(--brand-soft); color:var(--brand); border:1px solid #d5e2fb;
         border-radius:999px; padding:4px 11px; font-size:11px; font-weight:600; }
  .chip.mode{ background:#eaf1fd; color:var(--up); border-color:#bdd2f5; }
  h2{ font-size:13px; text-transform:uppercase; letter-spacing:1px; color:var(--brand);
      margin:22px 0 8px; padding-bottom:5px; border-bottom:1px solid var(--line); }
  table{ width:100%; border-collapse:collapse; font-size:12px; }
  th{ text-align:left; font-size:10px; text-transform:uppercase; letter-spacing:.6px;
      color:var(--muted); padding:6px 8px; border-bottom:1px solid var(--line); }
  td{ padding:7px 8px; vertical-align:top; }
  tr:nth-child(4n+1) td{ background:var(--band); }
  .num{ text-align:right; font-variant-numeric:tabular-nums; white-space:nowrap; }
  .sym{ font-weight:700; color:var(--brand); }
  .score{ display:inline-block; min-width:26px; text-align:center; background:var(--brand);
          color:#fff; border-radius:5px; padding:1px 6px; font-weight:700; font-size:11px; }
  .sub{ color:var(--muted); font-size:10px; }
  .thesis-row td{ background:transparent !important; }
  .thesis{ color:var(--muted); font-size:11px; padding-top:0; padding-bottom:10px;
           border-bottom:1px solid #eef1f6; }
  .win{ white-space:nowrap; font-variant-numeric:tabular-nums; }
  ul{ margin:6px 0; padding-left:18px; }
  ul.news li, ul.plat li{ margin:4px 0; }
  ul.news .src{ display:inline-block; background:#eef1f6; color:var(--muted);
                border-radius:4px; padding:0 6px; font-size:10px; font-weight:600; margin-right:5px; }
  .disclaimer{ margin-top:18px; background:#fff8f1; border:1px solid #f4dcc0;
               border-radius:8px; padding:12px 16px; }
  .disclaimer h2{ color:#a15c12; border:0; margin:0 0 6px; }
  .disclaimer li{ color:#7a5320; font-size:11px; }
  footer.doc{ margin-top:22px; padding-top:10px; border-top:1px solid var(--line);
              font-size:10px; color:var(--muted); display:flex; justify-content:space-between; }
  section{ break-inside:avoid; }
  @media print{ .page{ padding:0; } @page{ margin:14mm; } }
</style></head>
<body><div class="page">
  <header class="doc">
    <div class="brand">
      <span class="mark" aria-hidden="true">◮</span>
      <div><h1>EWI Trading</h1><div class="sub">Command Center · Daily Investment Plan</div></div>
    </div>
    <div class="meta">
      <div class="day">${e(p.forTradingDay)}</div>
      <div>Market open 09:30 ET</div>
      <div>Generated ${e(genLocal)}</div>
    </div>
  </header>

  <div class="chips">
    <span class="chip">Capital ${money(p.capital)}</span>
    <span class="chip">Profile: ${e(p.profile)}</span>
    <span class="chip">Cash reserve ${money(p.cashReserve)}</span>
    ${p.regime ? `<span class="chip">Regime: ${e(p.regime.label)} · breadth ${e(p.regime.breadth50)}%</span>` : ""}
    <span class="chip mode">Data ${e(dq.mode)} · ${e(dq.live)}/${e(dq.total)} live</span>
  </div>

  <section>
    <h2>1 · Long-Term Buys <span class="sub" style="text-transform:none;letter-spacing:0">(execute at/after the 09:30 ET open)</span></h2>
    <table><thead><tr>
      <th>Sym</th><th>Name</th><th class="num">Score</th><th class="num">Conf.</th><th class="num">Buy</th>
      <th class="num">Allocation</th><th class="num">Stop</th><th class="num">12-mo Target</th>
    </tr></thead><tbody>${longRows || `<tr><td colspan="8" class="sub">No long-term buys in this plan.</td></tr>`}</tbody></table>
  </section>

  <section>
    <h2>2 · Intraday Trade Timesheet <span class="sub" style="text-transform:none;letter-spacing:0">(all times ET)</span></h2>
    <table><thead><tr>
      <th>Sym</th><th>Setup</th><th>Buy → Sell</th><th class="num">Entry</th>
      <th class="num">T1 / T2</th><th class="num">Stop</th><th class="num">R:R</th><th class="num">Size</th>
    </tr></thead><tbody>${tradeRows || `<tr><td colspan="8" class="sub">No intraday setups in this plan.</td></tr>`}</tbody></table>
  </section>

  ${headlines}

  <section>
    <h2>Execution Platforms</h2>
    <ul class="plat">${platforms}</ul>
  </section>

  <section class="disclaimer">
    <h2>Risk &amp; Compliance</h2>
    <ul>${disclaimers}</ul>
  </section>

  <footer class="doc">
    <span>EWI Trading Command Center — decision support, not financial advice.</span>
    <span>Generated on-device · ${e(dq.live)}/${e(dq.total)} symbols live</span>
  </footer>
</div>
<script>window.addEventListener("load",function(){setTimeout(function(){window.focus();window.print();},250);});<\/script>
</body></html>`;

    const w = window.open("", "_blank", "width=900,height=1000");
    if (!w) { alert("Please allow pop-ups to export the plan as a PDF."); return; }
    w.document.open();
    w.document.write(html);
    w.document.close();
  }

  // ------------------------------------------------------------------
  // News (live only)
  // ------------------------------------------------------------------
  function drawNews(items,at,label){
    newsTime=at;
    const list=$('#news-list');
    $('#feed-status').textContent=label+' · '+stamp(at);
      list.innerHTML = items.map(n => `
        <article class="news-item">
          <h3><a href="${esc(n.url)}" target="_blank" rel="noopener noreferrer">${esc(n.headline)}</a></h3>
          <p class="meta">${esc(n.source)} · ${n.datetime ? new Date(n.datetime).toLocaleString() : ""}</p>
          ${n.summary ? `<p class="summary">${esc(n.summary)}</p>` : ""}
        </article>`).join("");
  }
  async function loadNews(){
    if(newsBusy)return;
    newsBusy=true;
    const status=$('#feed-status');
    status.textContent=newsTime?'Saved · '+stamp(newsTime)+' · updating…':'Checking sources…';
    const movers=[...state.analyses.values()].sort((a,b)=>Math.abs(b.changes['24h'])-Math.abs(a.changes['24h'])).slice(0,12).map(a=>a.symbol);
    try {
      await follow('news',movers.length?movers:symbols.slice(0,12),(items,done,at)=>{
        if(!items?.length){if(done)throw Error('Empty feed');return}
        drawNews(items,at,done?'Feed checked':'More sources loading');
        remember('news',items,at);
      });
    } catch {
      status.textContent=newsTime?'Refresh unavailable · saved '+stamp(newsTime):'No news feeds available. Try Refresh.';
      if(!newsTime)$('#news-list').replaceChildren();
    } finally {newsBusy=false}
  }

  // ------------------------------------------------------------------
  // Settings + system status
  // ------------------------------------------------------------------
  function initSettings() {
    const s = EWIData.loadSettings();
    $("#address").value = s.address;
    $("#capital").value = s.capital;
    $("#risk").value = s.riskProfile;
    $("#refresh-ms").value = String(s.refreshMs);

    $("#settings-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const prev = EWIData.loadSettings();
      EWIData.saveSettings({
        ...prev,
        address: $("#address").value.trim(),
        capital: Number($("#capital").value) || 10000,
        riskProfile: $("#risk").value,
        refreshMs: Number($("#refresh-ms").value) || EWI_CONFIG.defaultRefreshMs,
      });
      $("#settings-saved").textContent = "✓ Saved.";
      setTimeout(() => { $("#settings-saved").textContent = ""; }, 4000);
      restartRefreshLoop();
      updateClocks();
    });
  }

  function renderJournal(){WebFeed.journal()}
  // ------------------------------------------------------------------
  // Tabs + events
  // ------------------------------------------------------------------
  function initTabs() {
    for (const id of ['query','side','order']) $('#'+id).addEventListener('input',renderMovers);
    $('#watchQuery').addEventListener('input',renderWatchlist);

    $$(".tab").forEach(btn => {
      btn.addEventListener("click", () => {
        $$(".tab").forEach(b => { b.classList.remove("active"); b.setAttribute("aria-selected", "false"); });
        btn.classList.add("active");
        btn.setAttribute("aria-selected", "true");
        $$(".tab-panel").forEach(p => { p.hidden = true; p.classList.remove("active"); });
        const panel = $(`#tab-${btn.dataset.tab}`);
        panel.hidden = false;
        panel.classList.add("active");
        window.scrollTo(0,0);btn.scrollIntoView({block:"nearest",inline:"nearest"});
        if (btn.dataset.tab === "watchlist") renderWatchlist();
        if (btn.dataset.tab === "patterns") renderPatterns();
        if (btn.dataset.tab === "journal") renderJournal();
        if (btn.dataset.tab === "settings") renderJournal();
      });
    });

    $$(".hbtn").forEach(btn => {
      btn.addEventListener("click", () => {
        $$(".hbtn").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        state.horizon = btn.dataset.horizon;
        renderMovers();
      });
    });

    $("#refresh-now").addEventListener("click", () => refreshQuotes());
    $("#refresh-news").addEventListener("click", loadNews);
    $("#generate-plan").addEventListener("click", generatePlan);
    $("#export-plan").addEventListener("click", exportPlan);
    $("#export-plan-pdf").addEventListener("click", exportPlanPDF);
    $("#print-plan").addEventListener("click", () => window.print());

    $("#journal-refresh").addEventListener("click", refreshQuotes);
    $("#retry").onclick=refreshQuotes;
  }

  function restartRefreshLoop() {
    if (state.refreshTimer) clearInterval(state.refreshTimer);
    const s = EWIData.loadSettings();
    state.refreshTimer = setInterval(() => refreshQuotes(), s.refreshMs);
  }

  // ------------------------------------------------------------------
  // Theme toggle — mirrors the EWI Suite home-page button exactly:
  // the same "ewi-theme" localStorage key, a pill with a gradient dot +
  // "Light"/"Dark" label in the header, and OS-preference fallback. The
  // no-FOUC pre-paint is handled by the inline <head> script in index.html.
  // ------------------------------------------------------------------
  function initThemeToggle() {
    const KEY = "ewi-theme";
    const root = document.documentElement;
    const btn = $("#ewi-theme-toggle");
    const sync = () => {
      const lbl = $("#themeLabel");
      if (lbl) lbl.textContent = root.getAttribute("data-theme") === "dark" ? "Dark" : "Light";
    };
    sync();
    if (btn) btn.addEventListener("click", () => {
      const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      try { localStorage.setItem(KEY, next); } catch (_) {}
      sync();
    });
    const mq = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)");
    if (mq && mq.addEventListener) mq.addEventListener("change", (e) => {
      let saved = null;
      try { saved = localStorage.getItem(KEY); } catch (_) {}
      if (saved !== "light" && saved !== "dark") {
        root.setAttribute("data-theme", e.matches ? "dark" : "light");
        sync();
      }
    });
  }

  // ------------------------------------------------------------------
  // Boot
  // ------------------------------------------------------------------
  async function boot() {
    initThemeToggle();
    initTabs();
    initSettings();
    updateClocks();
    setInterval(updateClocks, 1000);
    renderJournal();
    restoreQuotes();
    const old=readFeed('news');
    if(Array.isArray(old?.data)&&old.data.length)drawNews(old.data,old.at,'Saved');
    refreshQuotes();
    loadNews();
    setInterval(()=>{if(!document.hidden)loadNews()},300000);
    restartRefreshLoop();
    window.addEventListener("resize", () => {
      if (!$("#tab-watchlist").hidden) renderWatchlist();
    });
  }

  document.addEventListener("DOMContentLoaded", boot);
})();