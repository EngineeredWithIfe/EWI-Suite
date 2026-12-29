/* =========================================================================
   EWI Planner — Daily Investment Plan + Intraday Trade Timesheet
   Fully explainable: every pick carries a component-score breakdown and a
   written thesis. Times are US market hours (ET). Deterministic given data.
   ========================================================================= */
"use strict";

const EWIPlanner = (() => {
  const I = EWIIndicators;

  /** Clamp helper → 0..1 */
  const unit = (x) => Math.max(0, Math.min(1, x));

  /**
   * Build a full analysis object for one symbol from its quote + daily bars.
   */
  function analyze(symbol, quote, bars) {
    const meta = EWI_CONFIG.universe.find(u => u.symbol === symbol) || { name: symbol, sector: "—" };
    // Prefer the live company name from the quote; fall back to the universe.
    const name = (quote && quote.name) || meta.name || symbol;
    const sector = meta.sector || "—";
    const analysis = {...quote.indicators,symbol,name,sector,quote,price:quote.price,dataLive:false};
    analysis.patterns = I.detectPatterns(analysis);
    analysis.score = scoreStock(analysis);
    return analysis;
  }

  /**
   * Composite 0–100 score with a transparent component breakdown.
   */
  function scoreStock(a) {
    const w = EWI_CONFIG.scoreWeights;
    const comps = {};

    comps.momentum24h = unit(((a.changes["24h"] ?? 0) + 5) / 10);          // -5%..+5% → 0..1
    comps.momentum6m  = unit(((a.changes["6m"] ?? 0) + 20) / 60);          // -20%..+40% → 0..1
    comps.trend = (a.sma50 != null && a.sma200 != null)
      ? unit(0.5 + (a.price > a.sma50 ? 0.2 : -0.2) + (a.sma50 > a.sma200 ? 0.3 : -0.3))
      : 0.5;
    // Trend STRENGTH (ADX): rewards real, persistent trends over chop
    comps.trendStrength = a.adx14 == null ? 0.5 : unit((a.adx14 - 12) / 33); // 12..45 → 0..1
    // RSI sweet spot 45–65 (room to run); oversold gets a partial bounce credit
    comps.rsiPosition = a.rsi14 == null ? 0.5
      : a.rsi14 >= 45 && a.rsi14 <= 65 ? 1
      : a.rsi14 < 45 ? unit(0.35 + (45 - a.rsi14) / 60)  // deeper oversold → modest credit
      : unit(1 - (a.rsi14 - 65) / 35);                    // overbought decays to 0
    // MACD histogram: positive & rising rewarded, negative penalized
    comps.macdMomentum = (() => {
      const m = a.macdData;
      if (!m || m.histogram == null) return 0.5;
      const base = m.histogram > 0 ? 0.65 : 0.35;
      const slope = (m.prevHistogram != null && m.histogram > m.prevHistogram) ? 0.2 : -0.05;
      return unit(base + slope + (m.macd > 0 ? 0.1 : -0.1));
    })();
    comps.volumeSurge = a.volSurge == null ? 0.5 : unit((a.volSurge - 0.5) / 2.5);
    // OBV slope: accumulation vs distribution (normalized)
    comps.volumeTrend = a.obvSlp == null ? 0.5 : unit(0.5 + a.obvSlp);
    comps.longTermCagr = a.cagr5y == null ? 0.5 : unit((a.cagr5y + 5) / 35);  // -5%..+30% CAGR
    comps.stability = a.atrPct == null ? 0.5 : unit(1 - (a.atrPct - 1) / 7);  // 1%..8% ATR
    // Breakout proximity: closer to the 52-week high = continuation edge
    comps.breakoutProximity = a.nearHighPct == null ? 0.5 : unit((a.nearHighPct - 80) / 20); // 80%..100%

    let total = 0;
    for (const k of Object.keys(w)) total += (comps[k] ?? 0.5) * w[k];
    let raw = total * 100;

    // ---- Confluence: reward agreement, penalize conflict (bounded) ----
    const cf = EWI_CONFIG.confluence;
    const bulls = (a.patterns || []).filter(p => p.bias > 0).length;
    const bears = (a.patterns || []).filter(p => p.bias < 0).length;
    const confluenceBonus = Math.max(
      -cf.maxBonus,
      Math.min(cf.maxBonus, bulls * cf.perSignal - bears * cf.penalty)
    );
    raw += confluenceBonus;

    // ---- Confidence 0–100: how much independent evidence agrees ----
    // Blends signal agreement, trend strength, and data freshness so the UI
    // can label High/Medium/Low conviction — the honest complement to a score.
    const agreement = bulls + bears > 0 ? bulls / (bulls + bears) : 0.5;
    const adxConf = a.adx14 == null ? 0.4 : unit((a.adx14 - 10) / 30);
    const evidenceConf = unit(bulls / Math.max(cf.minConfidenceSignals, 1));
    const confidence = Math.round(
      (0.45 * agreement + 0.30 * adxConf + 0.25 * evidenceConf) * 100 * (a.dataLive ? 1 : 0.9)
    );

    return {
      total: Math.max(0, Math.min(100, Math.round(raw))),
      base: Math.round(total * 100),
      confluenceBonus,
      confidence,
      bulls, bears,
      components: comps,
    };
  }

  /**
   * Market regime from breadth — the % of the universe trading above its
   * 50- and 200-day SMA. Classifies the tape as risk-on / neutral / risk-off,
   * which scales exposure and raises the score bar in weak markets. Context
   * before conviction: the same setup is worth more in a risk-on tape.
   */
  function marketRegime(analyses) {
    const valid = analyses.filter(a => a.sma50 != null && a.price != null);
    const n = valid.length || 1;
    const above50 = valid.filter(a => a.price > a.sma50).length / n;
    const above200 = valid.filter(a => a.sma200 != null && a.price > a.sma200).length / n;
    const avgConf = Math.round(analyses.reduce((s, a) => s + (a.score?.confidence ?? 0), 0) / n);
    const r = EWI_CONFIG.regime;
    let state = "neutral";
    if (above50 >= r.riskOnBreadth && above200 >= r.riskOnBreadth * 0.85) state = "risk-on";
    else if (above50 <= r.riskOffBreadth) state = "risk-off";
    return {
      state,
      breadth50: Math.round(above50 * 100),
      breadth200: Math.round(above200 * 100),
      exposure: r.exposure[state],
      scoreBump: r.minScoreBump[state],
      avgConfidence: avgConf,
      label: state === "risk-on" ? "Risk-On" : state === "risk-off" ? "Risk-Off" : "Neutral",
      note: state === "risk-on"
        ? "Broad participation — trend and breakout setups are favored; deploy toward full exposure."
        : state === "risk-off"
        ? "Weak breadth — raise cash, demand stronger scores, and favor mean-reversion over breakouts."
        : "Mixed tape — be selective; require confluence and honor stops.",
    };
  }

  /**
   * Intraday entry/exit windows (ET), chosen by setup type. These reflect
   * well-documented intraday liquidity/volatility structure: the open auction
   * (9:30–10:00) carries the most volatility, 10:00 is the first reversal
   * checkpoint, lunch (12:00–14:00) is thin, and 15:00–16:00 brings closing
   * (MOC) flows. Every window includes its rationale.
   */
  function tradeWindow(a) {
    const gap = a.gapPct ?? 0;
    const has = (id) => a.patterns.some(p => p.id === id);
    const adx = a.adx14 ?? 0;
    const pctB = a.boll?.pctB;
    const strongTrend = has("uptrend") || has("adx-strong-trend");
    const oversold = has("rsi-oversold") || has("stoch-oversold");
    const overbought = has("rsi-overbought") || has("stoch-overbought");
    const squeeze = has("coil") || has("bb-squeeze");

    // Richer, prioritized catalog. `t1`/`t2`/`stop` are ATR multiples; the
    // planner turns them into prices. Ordered most- to least-specific.
    if (gap >= 4) return {
      setup: "Pre-Market Gapper", buy: "09:31–09:38", sell: "10:00–10:30",
      t1: 0.8, t2: 1.6, stop: 0.7,
      rationale: "Gap up ≥4% on news/volume: take the first 1-minute breakout, scale at 10:00 as the initial impulse peaks — gappers fade fast, so bank early.",
    };
    if (gap >= 2) return {
      setup: "Gap-and-Go", buy: "09:32–09:40", sell: "10:15–10:45",
      t1: 1.0, t2: 2.0, stop: 0.8,
      rationale: "Gap up ≥2% with volume: enter once the opening 2-minute range confirms up; scale into the 10:00–10:45 momentum peak before mean reversion.",
    };
    if (gap <= -2) return {
      setup: "Gap-Fill Reversal", buy: "09:55–10:10", sell: "11:30–12:00",
      t1: 1.0, t2: 1.8, stop: 0.9,
      rationale: "Gap down: let the 9:30–9:55 flush exhaust, enter on 10:00 stabilization above VWAP, target the gap-fill; exit as it stalls near lunch.",
    };
    if (strongTrend && adx >= 25 && (a.volSurge ?? 1) >= 1.3) return {
      setup: "Opening Range Breakout", buy: "09:45–10:05", sell: "15:30–15:55",
      t1: 1.2, t2: 2.4, stop: 0.9,
      rationale: "Strong ADX trend with volume: buy the break of the 15-minute opening range, trail the runner, and ride MOC buy imbalances into 15:55.",
    };
    if (has("pullback-trend")) return {
      setup: "VWAP Reclaim", buy: "10:15–11:00", sell: "14:00–15:30",
      t1: 1.0, t2: 2.0, stop: 0.8,
      rationale: "Uptrend pulling back to the 50-SMA/VWAP: enter on the reclaim of VWAP after 10:15, a lower-risk continuation with the trend at your back.",
    };
    if (squeeze && (has("uptrend") || (pctB != null && pctB >= 0.5))) return {
      setup: "Bull Flag / Squeeze", buy: "10:30–11:30", sell: "14:30–15:45",
      t1: 1.1, t2: 2.2, stop: 0.85,
      rationale: "Volatility coil inside an uptrend: buy the flag breakout on volume expansion; squeezes resolve with an outsized directional move.",
    };
    if (oversold) return {
      setup: "Oversold Bounce", buy: "10:00–10:30", sell: "14:30–15:30",
      t1: 0.9, t2: 1.8, stop: 0.9,
      rationale: "RSI/Stochastic ≤ oversold: let the open settle, buy the first higher-low after 10:00, hold the mean-reversion into the afternoon, exit before the close.",
    };
    if (strongTrend && (a.volSurge ?? 1) >= 1.1) return {
      setup: "Power-Hour Momentum", buy: "15:00–15:20", sell: "15:50–15:58",
      t1: 0.7, t2: 1.3, stop: 0.6,
      rationale: "Trending name into the close: enter the 15:00 power-hour push and ride MOC imbalance flows; a tight, fast momentum window — exit by 15:58.",
    };
    if (overbought || (pctB != null && pctB > 0.95)) return {
      setup: "Mean-Reversion Band", buy: "13:30–14:15", sell: "15:15–15:45",
      t1: 0.8, t2: 1.4, stop: 0.7,
      rationale: "Stretched to the upper band: fade extension back toward the 20-SMA mid-band in the thin lunch tape; a counter-trend scalp — keep stops tight.",
    };
    // No-trade gate — honest guidance beats a forced trade.
    if (adx < (EWI_CONFIG.intradayPlan?.noTradeAdxMax ?? 15)) return {
      setup: "No-Trade (Chop)", buy: "—", sell: "—", noTrade: true,
      t1: 0, t2: 0, stop: 0,
      rationale: `ADX ${adx.toFixed(0)} with no defined setup — directionless chop. Standing aside preserves capital; wait for a trend or a clean level.`,
    };
    return {
      setup: "Range Scalp", buy: "10:00–10:30", sell: "13:30–14:30",
      t1: 0.8, t2: 1.4, stop: 0.7,
      rationale: "No dominant setup: trade the post-open range only — buy near VWAP support after 10:00, exit before the 14:30 pre-close positioning begins.",
    };
  }

  /**
   * Build the complete next-trading-day plan.
   * analyses: array of analysis objects. capital: USD. profileId: risk key.
   */
  function buildDailyPlan(analyses, capital, profileId) {
    const profile = EWI_CONFIG.riskProfiles[profileId] || EWI_CONFIG.riskProfiles.balanced;
    const LP = EWI_CONFIG.longTermPlan;
    const IP = EWI_CONFIG.intradayPlan;
    const sorted = analyses.slice().sort((x, y) => y.score.total - x.score.total);

    // ---------------- Market regime (context before conviction) ----------------
    const regime = marketRegime(analyses);
    const minScore = (profile.minScore ?? 55) + (regime.scoreBump ?? 0);
    // Weak tapes pull cash up and exposure down.
    const investable = capital * (1 - profile.cashReservePct) * (regime.exposure ?? 1);

    // ---------------- Long-term buys ----------------
    // Quality gate + diversification cap + laddered (tranche) entries.
    const gate = (a) => {
      if (a.score.total < minScore) return false;
      if (a.patterns.some(p => p.id === "death-cross" || p.id === "downtrend")) return false;
      if (LP.qualityGate.minCagr5y != null && a.cagr5y != null && a.cagr5y < LP.qualityGate.minCagr5y) return false;
      if (LP.qualityGate.maxDrawdown5y != null && a.maxDD5y != null && a.maxDD5y > LP.qualityGate.maxDrawdown5y) return false;
      if (LP.qualityGate.requireUptrendOrBase && a.sma50 != null && a.sma200 != null &&
          a.sma50 < a.sma200 && !a.patterns.some(p => p.id === "golden-cross" || p.id === "coil" || p.id === "bb-squeeze"))
        return false;
      return true;
    };

    const sectorCap = profile.sectorCap ?? 3;
    const sectorCount = {};
    const picks = [];
    for (const a of sorted) {
      if (picks.length >= profile.longTermPicks) break;
      if (!gate(a)) continue;
      const sec = a.sector || "—";
      if ((sectorCount[sec] || 0) >= sectorCap) continue; // enforce diversification
      sectorCount[sec] = (sectorCount[sec] || 0) + 1;
      picks.push(a);
    }

    const scoreSum = picks.reduce((s, a) => s + a.score.total, 0) || 1;
    const longTerm = picks.map(a => {
      const rawAlloc = investable * 0.75 * (a.score.total / scoreSum);
      const alloc = Math.min(rawAlloc, capital * profile.maxPositionPct);
      const shares = a.price > 0 ? Math.floor((alloc / a.price) * 100) / 100 : 0;
      const stop = a.atr14 ? a.price - profile.stopLossAtr * a.atr14 : a.price * 0.92;
      const target = a.atr14 ? a.price + profile.targetAtr * a.atr14 * 4 : a.price * 1.25;
      // Laddered entry tranches — average in instead of chasing one print.
      const tranches = LP.tranches.map(t => {
        const px = a.atr14 ? a.price + t.offsetAtr * a.atr14 : a.price * (1 + t.offsetAtr * 0.01);
        return {
          label: t.label,
          price: Math.max(px, 0.01),
          allocation: alloc * t.weight,
          shares: px > 0 ? Math.floor((alloc * t.weight / px) * 100) / 100 : 0,
        };
      });
      return {
        symbol: a.symbol, name: a.name, sector: a.sector,
        price: a.price, allocation: alloc, shares,
        stop, target12m: target,
        score: a.score.total,
        confidence: a.score.confidence,
        confidenceLabel: confLabel(a.score.confidence),
        tranches,
        trimAtRsi: LP.trimAtRsi,
        thesis: buildThesis(a),
        patterns: a.patterns.filter(p => p.bias >= 0).map(p => p.label),
        dataLive: a.dataLive,
      };
    });

    const allocatedTotal = longTerm.reduce((s, p) => s + p.allocation, 0);

    // ---------------- Day-trade timesheet ----------------
    // Rank by tradability: |24h move| × volume surge × ATR% (needs range to profit)
    const dayRanked = sorted
      .filter(a => (a.atrPct ?? 0) >= (IP.atrMinPct ?? 1.2) && (a.volSurge ?? 1) >= 0.8)
      .sort((x, y) => tradability(y) - tradability(x))
      .slice(0, profile.dayTradePicks);

    const perTradeCapital = Math.min(investable * 0.25 / Math.max(dayRanked.length,1),capital * (IP.perTradePct ?? 0.10));
    const timesheet = dayRanked.map(a => {
      const win = tradeWindow(a);
      const entry = a.price;
      const atr = a.atr14 || entry * 0.02;
      const stop = entry - (win.stop ?? IP.stopAtr) * atr;
      const target1 = entry + (win.t1 ?? IP.target1Atr) * atr;
      const target2 = entry + (win.t2 ?? IP.target2Atr) * atr;
      return {
        symbol: a.symbol, name: a.name,
        setup: win.setup, buyWindow: win.buy, sellWindow: win.sell,
        noTrade: Boolean(win.noTrade),
        entry, stop,
        target: target1,           // backward-compatible primary target
        target1, target2,
        trailAfterT1Atr: IP.trailAfterT1Atr,
        expectedMovePct: a.atrPct,
        confidence: a.score.confidence,
        confidenceLabel: confLabel(a.score.confidence),
        // Fractional sizing (supported by Fidelity, Schwab, IBKR, Robinhood)
        shares: win.noTrade ? 0 : Math.floor((perTradeCapital / entry) * 100) / 100,
        riskReward: ((target2 - entry) / Math.max(entry - stop, 0.01)).toFixed(2),
        rationale: win.rationale,
        dataLive: a.dataLive,
      };
    });

    const liveCount = analyses.filter(a => a.dataLive).length;

    return {
      generatedAt: new Date().toISOString(),
      forTradingDay: nextTradingDay(),
      capital, profile: profile.label,
      cashReserve: capital - allocatedTotal - timesheet.reduce((sum,t)=>sum+t.shares*t.entry,0),
      regime,
      longTerm, timesheet,
      platforms: EWI_CONFIG.platforms,
      dataQuality: {
        total: analyses.length, live: liveCount,
        mode: "DELAYED · WEB PAPER PLAN",
      },
      disclaimers: [
        "This plan is decision support generated from quantitative signals — it is not financial advice and no outcome is guaranteed.",
        "Markets are probabilistic: no system, human or machine, can promise accuracy on future prices. Position sizing and stops are your risk controls.",
        "Verify pre-market news (earnings, Fed, geopolitics) after 8:00 AM ET and before executing — a single headline can invalidate any setup.",
        `Daily loss limit guidance: halt intraday trading if losses reach ${Math.round((IP.maxDailyLossPct ?? 0.06) * 100)}% of capital — capital preservation first.`,
      ],
    };
  }

  const confLabel = (c) => c >= 70 ? "High" : c >= 45 ? "Medium" : "Low";


  function tradability(a) {
    return Math.abs(a.changes["24h"] ?? 0) * (a.volSurge ?? 1) * (a.atrPct ?? 1);
  }

  function buildThesis(a) {
    const bits = [];
    if (a.changes["6m"] != null) bits.push(`6-month move ${fmtPct(a.changes["6m"])}`);
    if (a.cagr5y != null) bits.push(`5-year CAGR ${fmtPct(a.cagr5y)}`);
    if (a.sma50 != null && a.sma200 != null)
      bits.push(a.sma50 > a.sma200 ? "50>200 SMA (uptrend)" : "50<200 SMA (repair phase)");
    if (a.rsi14 != null) bits.push(`RSI ${a.rsi14.toFixed(0)}`);
    if (a.adx14 != null) bits.push(`ADX ${a.adx14.toFixed(0)}`);
    if (a.volSurge != null && a.volSurge > 1.5) bits.push(`volume ${a.volSurge.toFixed(1)}× avg`);
    if (a.score && a.score.confidence != null) bits.push(`confidence ${confLabel(a.score.confidence)} (${a.score.confidence})`);
    const bull = a.patterns.filter(p => p.bias > 0).map(p => p.label);
    if (bull.length) bits.push(`signals: ${bull.join(", ")}`);
    return bits.join(" · ");
  }

  function fmtPct(x) { return `${x >= 0 ? "+" : ""}${x.toFixed(1)}%`; }

  /** Next US trading day (skips weekends; holidays approximated). */
  function nextTradingDay() {
    const d = new Date(WebFeed.eastern(Date.now())+'T12:00:00Z');
    do { d.setUTCDate(d.getUTCDate()+1); } while ([0,6].includes(d.getUTCDay()));
    return d.toISOString().slice(0,10);
  }

  /** Render the plan as portable plain text (for export / printing). */
  function planToText(plan) {
    const L = [];
    L.push(`EWI TRADING — DAILY INVESTMENT PLAN`);
    L.push(`Trading day: ${plan.forTradingDay} (market open 09:30 ET)`);
    L.push(`Generated: ${plan.generatedAt}  |  Data mode: ${plan.dataQuality.mode} (${plan.dataQuality.live}/${plan.dataQuality.total} live)`);
    L.push(`Capital: $${plan.capital.toLocaleString()}  |  Profile: ${plan.profile}  |  Cash reserve: $${Math.round(plan.cashReserve).toLocaleString()}`);
    if (plan.regime) {
      L.push(`Market regime: ${plan.regime.label} — breadth ${plan.regime.breadth50}% > 50-SMA, ${plan.regime.breadth200}% > 200-SMA | exposure ${Math.round(plan.regime.exposure * 100)}% | avg confidence ${plan.regime.avgConfidence}`);
      L.push(`   ${plan.regime.note}`);
    }
    L.push("");
    L.push(`── LONG-TERM BUYS (execute at/after 09:30 ET open) ──`);
    for (const p of plan.longTerm) {
      L.push(`${p.symbol.padEnd(6)} ${p.name} — Score ${p.score}/100 | Confidence ${p.confidenceLabel} (${p.confidence})`);
      L.push(`   Buy ~$${p.price.toFixed(2)} | Allocate $${Math.round(p.allocation).toLocaleString()} (${p.shares} sh) | Stop $${p.stop.toFixed(2)} | 12-mo target $${p.target12m.toFixed(2)}`);
      if (p.tranches && p.tranches.length) {
        L.push(`   Entry ladder: ${p.tranches.map(t => `${t.label} @ $${t.price.toFixed(2)} (${t.shares} sh)`).join("  |  ")}`);
        L.push(`   Trim into strength if RSI > ${p.trimAtRsi}.`);
      }
      L.push(`   Thesis: ${p.thesis}`);
    }
    L.push("");
    L.push(`── INTRADAY TRADE TIMESHEET (all times ET) ──`);
    for (const t of plan.timesheet) {
      if (t.noTrade) {
        L.push(`${t.symbol.padEnd(6)} NO-TRADE (${t.setup}) — ${t.rationale}`);
        continue;
      }
      L.push(`${t.symbol.padEnd(6)} ${t.setup} | BUY ${t.buyWindow} → SELL ${t.sellWindow} | Confidence ${t.confidenceLabel} (${t.confidence})`);
      L.push(`   Entry ~$${t.entry.toFixed(2)} | T1 $${t.target1.toFixed(2)} | T2 $${t.target2.toFixed(2)} | Stop $${t.stop.toFixed(2)} | R:R ${t.riskReward} | Size ${t.shares} sh`);
      L.push(`   Manage: scale at T1, trail the runner by ${t.trailAfterT1Atr} ATR toward T2.`);
      L.push(`   Why: ${t.rationale}`);
    }
    if (plan.headlines && plan.headlines.length) {
      const sources = [...new Set(plan.headlines.map(h => h.source))].join(", ");
      L.push("");
      L.push(`── HEADLINES FOR THESE NAMES (multi-source: ${sources}) ──`);
      for (const h of plan.headlines) {
        L.push(`• [${h.source}] ${h.headline}`);
        if (h.url) L.push(`   ${h.url}`);
      }
    }
    L.push("");
    L.push(`── EXECUTION PLATFORMS ──`);
    for (const pf of plan.platforms) L.push(`• ${pf.name} — ${pf.best} (${pf.fees}; day trading: ${pf.dayTrading})`);
    L.push("");
    L.push(`── RISK & COMPLIANCE ──`);
    for (const d of plan.disclaimers) L.push(`• ${d}`);
    return L.join("\n");
  }

  return { analyze, scoreStock, marketRegime, buildDailyPlan, planToText, nextTradingDay };
})();