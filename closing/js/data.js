/* =========================================================================
   EWI Data Layer — LIVE ONLY. No demo data, ever.
   All market data is fetched autonomously by the local server (server.py)
   from Yahoo Finance public endpoints — no API keys, no sign-ups.
   If data is unavailable for a symbol, it is reported honestly as such.
   ========================================================================= */
"use strict";

const EWIData = (() => {

  // ------------------------------------------------------------------
  // Settings (persisted locally in your browser)
  // ------------------------------------------------------------------
  const SETTINGS_KEY = "ewi.settings.v2";

  const defaultSettings = {
    capital: 10000,
    riskProfile: "balanced",
    refreshMs: EWI_CONFIG.defaultRefreshMs,
    address: "",           // your home base — label for the local clock
    lastTimezone: "",      // for travel detection
  };

  function loadSettings() {
    try {
      return { ...defaultSettings, ...(JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {}) };
    } catch { return { ...defaultSettings }; }
  }

  function saveSettings(s) {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  }

  // ------------------------------------------------------------------
  return {loadSettings,saveSettings,getNews:()=>WebFeed.news()};
})();
