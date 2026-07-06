/** Prop-firm style rules: ~35% win rate is viable with 1:2.5+ R:R */
export const PROP_FIRM = {
  /** Minimum historical win rate to qualify a setup */
  minWinRate: 35,
  /** Reward-to-risk ratio (TP distance / SL distance) */
  rewardRatio: 2.5,
  /** ATR multiplier for stop-loss distance */
  atrSlMultiplier: 1.5,
  /** Max bars to hold before time exit */
  maxHoldDays: 12,
  /** Risk per trade (% of account) — standard prop firm cap */
  riskPerTradePct: 1,
  /** Minimum closed trades in backtest for statistical relevance */
  minBacktestTrades: 6,
  /** Minimum signal score (0–100) for prop entries */
  minSignalScore: 72,
  /** Backtest lookback days */
  backtestDays: 365,
} as const;

export const PROP_CHALLENGE = {
  profitTargetPct: 8,
  maxDailyLossPct: 5,
  maxTotalDrawdownPct: 10,
  minTradingDays: 5,
} as const;
