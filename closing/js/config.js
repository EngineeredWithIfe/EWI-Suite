/* =========================================================================
   EWI Trading Command Center — Configuration
   Universe: your curated watchlist + core ETFs. Fully editable.
   ========================================================================= */
"use strict";

const EWI_CONFIG = {
  appName: "EWI Trading Command Center",
  version: "1.0.0",
  marketTimezone: "America/New_York",
  marketOpen: "09:30",
  marketClose: "16:00",

  // Refresh cadence (ms) — adjustable in Settings.
  defaultRefreshMs: 60_000,

  // Live data is fetched autonomously by server.py from Yahoo Finance
  // public endpoints (keyless). Browserbase powers agent web automation.
  dataProvider: "Yahoo Finance via local server (keyless, live)",

  // Horizons for the "Biggest Movers" engine
  horizons: [
    { id: "24h", label: "24 Hours",  tradingDays: 1 },
    { id: "6m",  label: "6 Months",  tradingDays: 126 },
    { id: "5y",  label: "5 Years",   tradingDays: 1260 },
    { id: "10y", label: "10 Years",  tradingDays: 2520 },
    { id: "20y", label: "20 Years",  tradingDays: 5040 },
  ],

  // Composite score weights (sum = 1.0) — explainable, tunable.
  // Expanded from 7 to 11 factors so a score reflects trend QUALITY (ADX),
  // momentum PERSISTENCE (MACD), accumulation (OBV), and how close price sits
  // to a breakout — not just raw return. More independent evidence per name →
  // fewer false positives → higher grade reliability.
  scoreWeights: {
    momentum24h:       0.10, // short-term push (live quote)
    momentum6m:        0.15, // intermediate trend return
    trend:             0.12, // price vs 50/200 SMA structure
    trendStrength:     0.10, // ADX(14): is the trend real or chop?
    rsiPosition:       0.10, // RSI in the constructive 45–65 band
    macdMomentum:      0.08, // MACD histogram direction & sign
    volumeSurge:       0.07, // today's volume vs 20-day average
    volumeTrend:       0.06, // OBV slope: accumulation vs distribution
    longTermCagr:      0.10, // 5-year compounding quality
    stability:         0.07, // inverse of ATR% (smoother = safer sizing)
    breakoutProximity: 0.05, // nearness to 52-week high (continuation edge)
  },

  // Confluence engine — the single biggest driver of grade reliability.
  // Independent bullish signals that AGREE earn a bounded bonus; conflicting
  // bearish signals subtract. This rewards *evidence stacking* over any one
  // noisy indicator, mirroring how disciplined desks require multiple
  // confirmations before committing capital.
  confluence: {
    perSignal: 3,      // points per agreeing bullish signal
    penalty:   4,      // points removed per conflicting bearish signal
    maxBonus:  15,     // cap so no single factor dominates the score
    minConfidenceSignals: 3, // signals needed for "high confidence"
  },

  // Market-regime gate — context before conviction. Breadth (share of the
  // universe above its 50- and 200-day SMA) classifies the tape as risk-on,
  // neutral, or risk-off, then scales exposure and tightens intraday filters.
  // Trading with the regime, not against it, is what lifts hit-rate.
  regime: {
    riskOnBreadth:  0.55, // ≥55% of names above their 50-SMA → risk-on
    riskOffBreadth: 0.35, // ≤35% → risk-off (raise cash, demand more edge)
    exposure: { "risk-on": 1.00, neutral: 0.80, "risk-off": 0.55 },
    minScoreBump: { "risk-on": 0, neutral: 3, "risk-off": 8 }, // raise the bar in weak tapes
  },

  riskProfiles: {
    conservative: { label: "Conservative", maxPositionPct: 0.12, cashReservePct: 0.20, longTermPicks: 24,  dayTradePicks: 24, stopLossAtr: 1.5, targetAtr: 2.0, minScore: 62, sectorCap: 4 },
    balanced:     { label: "Balanced",     maxPositionPct: 0.18, cashReservePct: 0.10, longTermPicks: 32,  dayTradePicks: 32, stopLossAtr: 2.0, targetAtr: 3.0, minScore: 55, sectorCap: 6 },
    aggressive:   { label: "Aggressive",   maxPositionPct: 0.25, cashReservePct: 0.05, longTermPicks: 38, dayTradePicks: 38, stopLossAtr: 2.5, targetAtr: 4.0, minScore: 50, sectorCap: 8 },
  },

  // Long-term buy construction — more, and smarter, options.
  //  • Quality gate: reject deteriorating compounders up front.
  //  • Sector cap: enforce diversification (per riskProfiles.sectorCap).
  //  • Entry ladder: split each buy into tranches so you average in and
  //    never chase a single print — a documented way to reduce timing risk.
  longTermPlan: {
    qualityGate: { minCagr5y: -10, maxDrawdown5y: 70, requireUptrendOrBase: true },
    tranches: [
      { label: "At the 09:30 open",        weight: 0.50, offsetAtr: 0.0 },
      { label: "On a −0.75 ATR pullback",  weight: 0.30, offsetAtr: -0.75 },
      { label: "On a −1.5 ATR pullback",   weight: 0.20, offsetAtr: -1.5 },
    ],
    trimAtRsi: 78, // suggest trimming into strength above this RSI
  },

  // Intraday setup catalog — a broader, ranked playbook. Each setup carries
  // its own windows (ET), target/stop math, and the market structure it
  // exploits. The planner picks the best-fit setup per name and grades a
  // confidence on it; low-confidence names are surfaced as "no-trade".
  intradayPlan: {
    perTradePct: 0.10,   // capital deployed per intraday position
    maxConcurrent: 7,
    atrMinPct: 1.2,      // needs enough range to pay for spread/slippage
    target1Atr: 1.0,     // first scale-out
    target2Atr: 2.0,     // runner target
    stopAtr: 0.9,
    trailAfterT1Atr: 0.75, // trail the runner by this once T1 hits
    noTradeAdxMax: 15,   // ADX below this + no setup ⇒ stand aside
    maxDailyLossPct: 0.06, // hard daily stop (portfolio-level guidance)
  },

  // Recommended execution platforms (US retail, ranked for day trading)
  platforms: [
    { name: "Interactive Brokers (IBKR Pro)", best: "Lowest margin rates, fastest fills, global markets", fees: "$0.0005–0.0035/share", dayTrading: "Excellent" },
    { name: "Charles Schwab (thinkorswim)",   best: "Best charting/pattern tools, paper trading",          fees: "$0 stocks/ETFs",     dayTrading: "Excellent" },
    { name: "Fidelity",                        best: "Best for long-term buys, fractional shares, no PFOF", fees: "$0 stocks/ETFs",     dayTrading: "Very good" },
    { name: "Webull",                          best: "Free level-2 data, extended hours 4am–8pm ET",        fees: "$0 stocks/ETFs",     dayTrading: "Good" },
    { name: "Robinhood",                       best: "Simplest UX, 24-hour market on select names",         fees: "$0 stocks/ETFs",     dayTrading: "Casual only" },
  ],

  // ------------------------------------------------------------------
  // Universe — 500+ tickers spanning PAST (enduring compounders), PRESENT
  // (today's leaders), and FUTURE (space, quantum, fusion, AI, robotics).
  // Company names are filled in live from the data server; here we only
  // need the ticker, its sector, and a time-horizon theme tag. Duplicates
  // across groups are de-duplicated automatically (first sector wins).
  // ------------------------------------------------------------------
  universe: (() => {
    const mk = (sector, theme, syms) => syms.map(s => ({ symbol: s, sector, theme }));
    const groups = [
      mk("Big Tech", "present", ["AAPL","MSFT","GOOGL","GOOG","AMZN","META","ORCL","IBM","ACN","SAP","CSCO"]),
      mk("Software", "present", ["ADBE","CRM","NOW","INTU","SHOP","TEAM","WDAY","HUBS","DOCU","ZM","DDOG","SNOW","NET","MDB","CFLT","GTLB","APP","MNDY","ASAN","BILL","PCOR","U","TTD","ROKU"]),
      mk("Cybersecurity", "present", ["PANW","CRWD","ZS","FTNT","S","OKTA","CYBR","QLYS","TENB","RPD","VRNS"]),
      mk("Semiconductor", "present", ["NVDA","AMD","AVGO","INTC","MU","TSM","ASML","AMAT","LRCX","KLAC","SNPS","CDNS","TXN","QCOM","ADI","MRVL","MCHP","NXPI","ON","ONTO","SWKS","MPWR","TER","ENTG","LSCC","ALGM","AMBA","INDI","POWI","SITM","CRUS","DIOD","SMCI","ARM","QCOM"]),
      mk("GaN / Power Semis", "future", ["WOLF","NVTS","IFNNY","QRVO","POWI"]),
      mk("AI / Data", "future", ["PLTR","AI","BBAI","SOUN","NBIS","ALAB","CRDO","VRT","ANET","CIEN","SMCI","TSSI"]),
      mk("AI / Automation", "future", ["PATH","DV","INOD","CXAI"]),
      mk("Quantum", "future", ["IONQ","RGTI","QBTS","QUBT","ARQQ"]),
      mk("Space Tech", "future", ["ASTS","RKLB","LUNR","PL","RDW","SPCE","ACHR","JOBY","EH","BKSY","SIDU","VSAT","IRDM","GSAT","SATS","MNTS"]),
      mk("Aerospace & Defense", "present", ["LMT","RTX","NOC","BA","GD","HII","LHX","TDG","HEI","KTOS","AVAV","BWXT","LDOS","AXON"]),
      mk("Nuclear Energy", "future", ["SMR","OKLO","NNE","LEU","CCJ","UEC","UUUU","NXE","DNN","CEG","VST"]),
      mk("Clean Energy", "future", ["GEV","NEE","BE","PLUG","FCEL","BLDP","ENPH","SEDG","FSLR","RUN","NOVA","SHLS","ARRY"]),
      mk("EV / Autonomous", "future", ["TSLA","RIVN","LCID","NIO","XPEV","LI","GM","F","STLA","QS","CHPT","BLNK","EVGO","MBLY","PSNY"]),
      mk("Battery / Lithium", "future", ["ALB","SQM","LAC","PCRFY","AMPX","ENVX","FREY"]),
      mk("Robotics / Industrial", "future", ["ABB","ROK","EMR","ETN","PH","ISRG","SYM","OMCL","NDSN","ZBRA","TRMB"]),
      mk("Biotech", "future", ["MRNA","BNTX","CRSP","NTLA","BEAM","EDIT","NVAX","VRTX","REGN","GILD","BIIB","AMGN","ILMN","PACB","TXG","EXAS","RXRX","SDGR","TEM","DNA","CDNA","RARE","ALNY","SRPT","BMRN"]),
      mk("Pharma / Health", "present", ["LLY","JNJ","PFE","MRK","ABBV","BMY","TMO","DHR","ABT","MDT","SYK","BSX","UNH","CVS","CI","HUM","ELV","CNC","HCA","ZTS","DXCM","IDXX"]),
      mk("Energy", "present", ["XOM","CVX","COP","EOG","SLB","HAL","OXY","PSX","MPC","VLO","WMB","KMI","OKE","ET","EPD","LNG","FANG","DVN","HES","BKR","TRGP","CTRA"]),
      mk("Utilities / Power", "present", ["DUK","SO","D","AEP","EXC","XEL","ED","PEG","SRE","PCG","ETR","WEC","AEE","DTE","PPL","FE","EIX"]),
      mk("Materials / Mining", "present", ["FCX","SCCO","TECK","NUE","STLD","CLF","AA","VALE","RIO","BHP","LYB","DOW","OLN","APD","LIN","SHW","ECL","CF","MOS","NTR"]),
      mk("Rare Earth / Critical", "future", ["MP","LYSCF","UAMY","REMX"]),
      mk("Precious Metals", "present", ["NEM","GOLD","AEM","WPM","FNV","KGC","AGI","PAAS"]),
      mk("Industrials", "present", ["HON","GE","CAT","DE","MMM","ITW","UNP","CSX","NSC","PCAR","CMI","PH","DOV","IR","GGG","FAST","URI"]),
      mk("Financials / Banks", "past", ["JPM","BAC","WFC","C","GS","MS","BLK","SCHW","AXP","USB","PNC","TFC","COF","BK","STT","SPGI","MCO","ICE","CME"]),
      mk("Payments", "present", ["V","MA","PYPL","FI","FIS","GPN","XYZ"]),
      mk("FinTech / Crypto", "future", ["COIN","HOOD","SOFI","AFRM","UPST","MSTR","MARA","RIOT","CLSK","HUT","BITF","WULF","CIFR","GLXY","BMNR"]),
      mk("Private Equity", "present", ["BX","KKR","APO","ARES","CG","OWL"]),
      mk("Consumer Discretionary", "present", ["HD","LOW","TGT","NKE","LULU","TJX","ROST","DG","DLTR","MCD","SBUX","CMG","YUM","DPZ","ORLY","AZO","ULTA","BBY","DECK","ONON","RL","TPR"]),
      mk("E-Commerce", "present", ["AMZN","BABA","JD","PDD","MELI","SE","CVNA","CHWY","ETSY","W","EBAY","RVLV"]),
      mk("Consumer Staples", "past", ["PG","KO","PEP","CL","KMB","GIS","K","MDLZ","MO","PM","KHC","HSY","STZ","KDP","SYY","ADM","BG","TSN","CLX","CHD"]),
      mk("Travel / Leisure", "present", ["DAL","UAL","AAL","LUV","CCL","RCL","NCLH","MAR","HLT","ABNB","EXPE","BKNG","MGM","LVS","WYNN","CZR"]),
      mk("Logistics", "present", ["UPS","FDX","ODFL","JBHT","KNX","CHRW","EXPD","XPO","GXO","SAIA"]),
      mk("Real Estate / REIT", "present", ["AMT","PLD","CCI","EQIX","DLR","O","SPG","PSA","WELL","VICI","IRM","ARE","EXR","AVB","EQR","SBAC"]),
      mk("Telecom", "present", ["T","VZ","TMUS","CMCSA","CHTR","AMX"]),
      mk("Media / Streaming", "present", ["NFLX","DIS","WBD","PARA","SPOT","FOXA","NYT","LYV"]),
      mk("Gaming", "present", ["EA","TTWO","RBLX","NTES","BILI","DKNG","FLUT","FLTCF"]),
      mk("Internet / Social", "present", ["SNAP","PINS","RDDT","MTCH","BIDU","GRAB","TCEHY"]),
      mk("Storage", "present", ["WDC","STX","SNDK","NTAP","PSTG","DELL","HPE","HPQ"]),
      mk("China Growth", "future", ["BABA","JD","PDD","BIDU","NIO","XPEV","LI","TCEHY","NTES","BILI","BYDDY","YUMC"]),
      mk("Index ETF", "present", ["SPY","VOO","IVV","VTI","QQQ","QQQM","DIA","IWM","VUG","VTV","SCHD","RSP","XLG"]),
      mk("Income ETF", "present", ["JEPI","JEPQ","SCHD","DIVO","VYM","HDV"]),
      mk("Sector ETF", "present", ["XLK","XLF","XLE","XLV","XLY","XLP","XLI","XLB","XLU","XLRE","XLC","SMH","SOXX","IGV","VGT","VHT","VDE","VFH"]),
      mk("Thematic ETF", "future", ["ARKK","ARKG","ARKQ","ARKW","BOTZ","ROBO","ICLN","TAN","LIT","REMX","URA","NLR","PBW","UFO","ROKT","XT","AIQ","QTUM","IRBO","QGRW"]),
      mk("Biotech ETF", "present", ["XBI","IBB","ARKG"]),
      mk("Cyber ETF", "present", ["CIBR","HACK","IHAK","BUG","WCBR"]),
      mk("Semiconductor", "future", ["DRAM"]),
    ];
    const seen = new Set();
    const out = [];
    for (const g of groups) for (const e of g) {
      if (!seen.has(e.symbol)) { seen.add(e.symbol); out.push(e); }
    }
    return out;
  })(),
};


