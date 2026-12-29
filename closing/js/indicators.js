/* =========================================================================
   EWI Indicators & Pattern Engine
   Pure functions — deterministic, testable, explainable.
   Series convention: arrays ordered OLDEST → NEWEST (index 0 = oldest).
   ========================================================================= */
"use strict";

const EWIIndicators = (() => {

  /** Simple moving average of the LAST `period` values. */
  function sma(values, period) {
    if (!values || values.length < period) return null;
    let sum = 0;
    for (let i = values.length - period; i < values.length; i++) sum += values[i];
    return sum / period;
  }

  /** Exponential moving average (full-series, returns latest). */
  function ema(values, period) {
    if (!values || values.length < period) return null;
    const k = 2 / (period + 1);
    let e = sma(values.slice(0, period), period);
    for (let i = period; i < values.length; i++) e = values[i] * k + e * (1 - k);
    return e;
  }

  /** Wilder's RSI (14 default). Returns 0–100 or null. */
  function rsi(closes, period = 14) {
    if (!closes || closes.length < period + 1) return null;
    let gain = 0, loss = 0;
    for (let i = 1; i <= period; i++) {
      const d = closes[i] - closes[i - 1];
      if (d >= 0) gain += d; else loss -= d;
    }
    let avgGain = gain / period, avgLoss = loss / period;
    for (let i = period + 1; i < closes.length; i++) {
      const d = closes[i] - closes[i - 1];
      avgGain = (avgGain * (period - 1) + Math.max(d, 0)) / period;
      avgLoss = (avgLoss * (period - 1) + Math.max(-d, 0)) / period;
    }
    if (avgLoss === 0) return 100;
    const rs = avgGain / avgLoss;
    return 100 - 100 / (1 + rs);
  }

  /** MACD (12, 26, 9). Returns { macd, signal, histogram, prevHistogram }. */
  function macd(closes, fast = 12, slow = 26, signalP = 9) {
    if (!closes || closes.length < slow + signalP + 1) return null;
    const emaSeries = (vals, period) => {
      const k = 2 / (period + 1);
      const out = [];
      let e = vals.slice(0, period).reduce((a, b) => a + b, 0) / period;
      for (let i = 0; i < vals.length; i++) {
        if (i < period) { out.push(null); continue; }
        e = vals[i] * k + e * (1 - k);
        out.push(e);
      }
      return out;
    };
    const fastE = emaSeries(closes, fast);
    const slowE = emaSeries(closes, slow);
    const macdLine = closes.map((_, i) =>
      fastE[i] != null && slowE[i] != null ? fastE[i] - slowE[i] : null);
    const valid = macdLine.filter(v => v != null);
    if (valid.length < signalP + 2) return null;
    const sigSeries = emaSeries(valid, signalP);
    const m = valid[valid.length - 1];
    const mPrev = valid[valid.length - 2];
    const s = sigSeries[sigSeries.length - 1];
    const sPrev = sigSeries[sigSeries.length - 2];
    if (s == null || sPrev == null) return null;
    return { macd: m, signal: s, histogram: m - s, prevHistogram: mPrev - sPrev };
  }

  /** ATR from OHLC bars [{high, low, close}] — Wilder's smoothing. */
  function atr(bars, period = 14) {
    if (!bars || bars.length < period + 1) return null;
    const trs = [];
    for (let i = 1; i < bars.length; i++) {
      const h = bars[i].high, l = bars[i].low, pc = bars[i - 1].close;
      trs.push(Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc)));
    }
    let a = trs.slice(0, period).reduce((x, y) => x + y, 0) / period;
    for (let i = period; i < trs.length; i++) a = (a * (period - 1) + trs[i]) / period;
    return a;
  }

  /** % return over the last `days` trading days. */
  function pctChange(closes, days) {
    if (!closes || closes.length < days + 1) return null;
    const now = closes[closes.length - 1];
    const then = closes[closes.length - 1 - days];
    if (!then) return null;
    return ((now - then) / then) * 100;
  }

  /** Annualized CAGR over the last `days` trading days (252/yr). */
  function cagr(closes, days) {
    if (!closes || closes.length < days + 1) return null;
    const now = closes[closes.length - 1];
    const then = closes[closes.length - 1 - days];
    if (!then || then <= 0) return null;
    const years = days / 252;
    return (Math.pow(now / then, 1 / years) - 1) * 100;
  }

  /** Volume surge: today's volume ÷ 20-day average volume. */
  function volumeSurge(volumes, period = 20) {
    if (!volumes || volumes.length < period + 1) return null;
    const today = volumes[volumes.length - 1];
    const avg = sma(volumes.slice(0, -1), period);
    return avg ? today / avg : null;
  }

  /** Max drawdown % over the window (positive number = size of drawdown). */
  function maxDrawdown(closes) {
    if (!closes || closes.length < 2) return null;
    let peak = closes[0], mdd = 0;
    for (const c of closes) {
      if (c > peak) peak = c;
      const dd = (peak - c) / peak;
      if (dd > mdd) mdd = dd;
    }
    return mdd * 100;
  }

  /** ADX (Wilder, 14) — trend STRENGTH regardless of direction. 0–100.
   *  <20 = choppy/no-trend, 20–25 = emerging, >25 = strong, >40 = very strong.
   *  This lets the engine tell a real trend from noise — the difference
   *  between a high-probability continuation and a whipsaw. */
  function adx(bars, period = 14) {
    if (!bars || bars.length < period * 2 + 1) return null;
    const plusDM = [], minusDM = [], tr = [];
    for (let i = 1; i < bars.length; i++) {
      const up = bars[i].high - bars[i - 1].high;
      const down = bars[i - 1].low - bars[i].low;
      plusDM.push(up > down && up > 0 ? up : 0);
      minusDM.push(down > up && down > 0 ? down : 0);
      const h = bars[i].high, l = bars[i].low, pc = bars[i - 1].close;
      tr.push(Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc)));
    }
    const wilder = (arr) => {
      let s = arr.slice(0, period).reduce((a, b) => a + b, 0);
      const out = [s];
      for (let i = period; i < arr.length; i++) { s = s - s / period + arr[i]; out.push(s); }
      return out;
    };
    const trS = wilder(tr), pS = wilder(plusDM), mS = wilder(minusDM);
    const dx = [];
    for (let i = 0; i < trS.length; i++) {
      const pDI = 100 * (pS[i] / (trS[i] || 1));
      const mDI = 100 * (mS[i] / (trS[i] || 1));
      const denom = (pDI + mDI) || 1;
      dx.push(100 * Math.abs(pDI - mDI) / denom);
    }
    if (dx.length < period) return null;
    let a = dx.slice(0, period).reduce((x, y) => x + y, 0) / period;
    for (let i = period; i < dx.length; i++) a = (a * (period - 1) + dx[i]) / period;
    return a;
  }

  /** Bollinger Bands (20, 2σ). Returns { mid, upper, lower, bandwidth, pctB }.
   *  bandwidth = (upper−lower)/mid → a squeeze (low bandwidth) precedes
   *  expansion; pctB places price within the band (0 = lower, 1 = upper). */
  function bollinger(closes, period = 20, mult = 2) {
    if (!closes || closes.length < period) return null;
    const win = closes.slice(-period);
    const mid = win.reduce((a, b) => a + b, 0) / period;
    const variance = win.reduce((a, b) => a + (b - mid) ** 2, 0) / period;
    const sd = Math.sqrt(variance);
    const upper = mid + mult * sd, lower = mid - mult * sd;
    const price = closes[closes.length - 1];
    return {
      mid, upper, lower,
      bandwidth: mid ? (upper - lower) / mid : null,
      pctB: (upper - lower) ? (price - lower) / (upper - lower) : 0.5,
    };
  }

  /** Stochastic oscillator (%K 14, %D 3) — momentum vs recent range. */
  function stochastic(bars, kPeriod = 14, dPeriod = 3) {
    if (!bars || bars.length < kPeriod + dPeriod) return null;
    const ks = [];
    for (let i = kPeriod - 1; i < bars.length; i++) {
      const win = bars.slice(i - kPeriod + 1, i + 1);
      const hh = Math.max(...win.map(b => b.high));
      const ll = Math.min(...win.map(b => b.low));
      ks.push((hh - ll) ? 100 * (bars[i].close - ll) / (hh - ll) : 50);
    }
    const k = ks[ks.length - 1];
    const d = ks.slice(-dPeriod).reduce((a, b) => a + b, 0) / Math.min(dPeriod, ks.length);
    const prevK = ks.length >= 2 ? ks[ks.length - 2] : k;
    return { k, d, prevK };
  }

  /** On-Balance Volume slope — accumulation (+) vs distribution (−).
   *  Returns a normalized slope over the last `lookback` bars in
   *  standard-deviations-per-bar, so it's comparable across tickers. */
  function obvSlope(closes, volumes, lookback = 20) {
    if (!closes || !volumes || closes.length < lookback + 1) return null;
    const obv = [0];
    for (let i = 1; i < closes.length; i++) {
      const dir = Math.sign(closes[i] - closes[i - 1]);
      obv.push(obv[i - 1] + dir * (volumes[i] || 0));
    }
    const seg = obv.slice(-lookback);
    const n = seg.length;
    const mean = seg.reduce((a, b) => a + b, 0) / n;
    const sd = Math.sqrt(seg.reduce((a, b) => a + (b - mean) ** 2, 0) / n) || 1;
    // least-squares slope of the normalized series
    const xs = seg.map((_, i) => i);
    const xm = (n - 1) / 2;
    let num = 0, den = 0;
    for (let i = 0; i < n; i++) { num += (xs[i] - xm) * ((seg[i] - mean) / sd); den += (xs[i] - xm) ** 2; }
    return den ? num / den : 0;
  }

  /** Rate of change (%) over `period` bars — raw momentum thrust. */
  function roc(closes, period = 12) {
    if (!closes || closes.length < period + 1) return null;
    const now = closes[closes.length - 1], then = closes[closes.length - 1 - period];
    return then ? ((now - then) / then) * 100 : null;
  }

  /**
   * Pattern detection — each returns { id, label, bias, note }.
   * bias: +1 bullish, -1 bearish, 0 neutral/informational.
   */
  function detectPatterns(analysis) {
    const p = [];
    const { closes, sma50, sma200, prevSma50, prevSma200, rsi14, macdData,
            volSurge, high52w, low52w, price, gapPct,
            adx14, boll, stoch, obvSlp, roc12 } = analysis;

    if (sma50 != null && sma200 != null && prevSma50 != null && prevSma200 != null) {
      if (prevSma50 <= prevSma200 && sma50 > sma200)
        p.push({ id: "golden-cross", label: "Golden Cross", bias: 1, note: "50-day SMA crossed above 200-day SMA — classic long-term bullish signal." });
      if (prevSma50 >= prevSma200 && sma50 < sma200)
        p.push({ id: "death-cross", label: "Death Cross", bias: -1, note: "50-day SMA crossed below 200-day SMA — long-term caution." });
      if (sma50 > sma200 && price > sma50)
        p.push({ id: "uptrend", label: "Confirmed Uptrend", bias: 1, note: "Price > 50-SMA > 200-SMA — trend-following entries favored." });
      if (sma50 < sma200 && price < sma50)
        p.push({ id: "downtrend", label: "Confirmed Downtrend", bias: -1, note: "Price < 50-SMA < 200-SMA — avoid new longs or wait for reversal." });
    }

    if (rsi14 != null) {
      if (rsi14 <= 30) p.push({ id: "rsi-oversold", label: `RSI Oversold (${rsi14.toFixed(0)})`, bias: 1, note: "Mean-reversion bounce candidate — pair with volume confirmation." });
      else if (rsi14 >= 70) p.push({ id: "rsi-overbought", label: `RSI Overbought (${rsi14.toFixed(0)})`, bias: -1, note: "Extended — take partial profits or tighten stops." });
    }

    if (macdData) {
      if (macdData.prevHistogram <= 0 && macdData.histogram > 0)
        p.push({ id: "macd-bull-cross", label: "MACD Bullish Cross", bias: 1, note: "MACD crossed above signal — momentum turning positive." });
      if (macdData.prevHistogram >= 0 && macdData.histogram < 0)
        p.push({ id: "macd-bear-cross", label: "MACD Bearish Cross", bias: -1, note: "MACD crossed below signal — momentum fading." });
    }

    if (volSurge != null && volSurge >= 2)
      p.push({ id: "volume-surge", label: `Volume Surge (${volSurge.toFixed(1)}×)`, bias: 1, note: "Volume ≥ 2× 20-day average — institutional interest; validates the move." });

    if (high52w != null && price >= high52w * 0.995)
      p.push({ id: "breakout-52w", label: "52-Week High Breakout", bias: 1, note: "Trading at/near 52-week high — breakout continuation setup." });
    if (low52w != null && price <= low52w * 1.005)
      p.push({ id: "low-52w", label: "52-Week Low", bias: -1, note: "At 52-week low — falling-knife risk; only for deep-value theses." });

    if (gapPct != null) {
      if (gapPct >= 2) p.push({ id: "gap-up", label: `Gap Up +${gapPct.toFixed(1)}%`, bias: 1, note: "Opening gap up — watch 9:30–9:45 for gap-and-go vs. gap-fill." });
      if (gapPct <= -2) p.push({ id: "gap-down", label: `Gap Down ${gapPct.toFixed(1)}%`, bias: -1, note: "Opening gap down — possible dip-buy after 10:00 stabilization." });
    }

    // Tight consolidation → breakout watch
    if (closes && closes.length >= 10) {
      const last10 = closes.slice(-10);
      const range = (Math.max(...last10) - Math.min(...last10)) / price;
      if (range < 0.03 && volSurge != null && volSurge > 1.2)
        p.push({ id: "coil", label: "Volatility Coil", bias: 0, note: "10-day range under 3% with rising volume — breakout imminent, direction unconfirmed." });
    }

    // ---- Expanded confirmation signals (trend quality, bands, momentum) ----
    if (adx14 != null) {
      if (adx14 >= 25 && sma50 != null && price > sma50)
        p.push({ id: "adx-strong-trend", label: `Strong Trend (ADX ${adx14.toFixed(0)})`, bias: 1, note: "ADX ≥ 25 with price above the 50-SMA — the trend is real, not chop; continuation entries are higher-probability." });
      else if (adx14 < 15)
        p.push({ id: "adx-no-trend", label: `No Trend (ADX ${adx14.toFixed(0)})`, bias: 0, note: "ADX < 15 — directionless chop; favor mean-reversion or stand aside." });
    }

    if (boll) {
      if (boll.bandwidth != null && boll.bandwidth < 0.10 && volSurge != null && volSurge > 1.1)
        p.push({ id: "bb-squeeze", label: "Bollinger Squeeze", bias: 0, note: "Bandwidth compressed under 10% with firming volume — energy coiling for an expansion move." });
      if (boll.pctB != null && boll.pctB > 1 && volSurge != null && volSurge >= 1.5)
        p.push({ id: "bb-breakout", label: "Band Breakout", bias: 1, note: "Close above the upper band on ≥1.5× volume — momentum expansion in force." });
    }

    if (stoch && stoch.k != null) {
      if (stoch.k <= 20 && stoch.k > (stoch.prevK ?? stoch.k))
        p.push({ id: "stoch-oversold", label: `Stochastic Turn (${stoch.k.toFixed(0)})`, bias: 1, note: "%K turning up from ≤20 — early mean-reversion trigger; confirm with volume." });
      else if (stoch.k >= 80 && stoch.k < (stoch.prevK ?? stoch.k))
        p.push({ id: "stoch-overbought", label: `Stochastic Rollover (${stoch.k.toFixed(0)})`, bias: -1, note: "%K rolling over from ≥80 — momentum exhaustion; tighten stops or trim." });
    }

    if (obvSlp != null) {
      if (obvSlp > 0.15)
        p.push({ id: "obv-accumulation", label: "OBV Accumulation", bias: 1, note: "On-balance volume rising — buyers are in control on up-days; validates the trend." });
      else if (obvSlp < -0.15)
        p.push({ id: "obv-distribution", label: "OBV Distribution", bias: -1, note: "On-balance volume falling — distribution into strength; a warning under a rising price." });
    }

    // Constructive pullback inside an uptrend — the classic "buy the dip" entry
    if (sma50 != null && sma200 != null && price != null &&
        sma50 > sma200 && rsi14 != null && rsi14 >= 40 && rsi14 <= 52 &&
        price >= sma50 * 0.98 && price <= sma50 * 1.05)
      p.push({ id: "pullback-trend", label: "Pullback to Trend", bias: 1, note: "Uptrend cooling to the 50-SMA with RSI in the 40–52 reset zone — a lower-risk continuation entry." });

    if (roc12 != null && roc12 >= 8 && adx14 != null && adx14 >= 20)
      p.push({ id: "roc-thrust", label: `Momentum Thrust (+${roc12.toFixed(0)}%)`, bias: 1, note: "12-day rate-of-change ≥ 8% inside a trending tape — durable momentum, not a one-day spike." });

    return p;
  }

  return { sma, ema, rsi, macd, atr, pctChange, cagr, volumeSurge, maxDrawdown,
           adx, bollinger, stochastic, obvSlope, roc, detectPatterns };
})();
