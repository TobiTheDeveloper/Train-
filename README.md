# Forex Prop Scanner PWA

A Progressive Web App that scans major forex pairs and surfaces **prop-firm qualified** trade setups — pairs where a 365-day backtest shows **≥35% win rate** with positive expectancy at **1:2.5 risk/reward**.

> **Disclaimer:** Past backtest performance does not guarantee future results. Forex trading involves substantial risk. Not financial advice.

## Prop firm strategy

| Parameter | Value |
|-----------|-------|
| Target win rate | ≥35% |
| Reward ratio | 1:2.5 |
| Stop loss | 1.5× ATR(14) |
| Risk per trade | 1% of account |
| Backtest period | 365 days |
| Min trades | 6 closed trades |

At 35% win rate with 1:2.5 R:R, expectancy = `0.35 × 2.5 − 0.65 × 1 = +0.225R` per trade — viable for prop firm challenges when combined with strict risk management.

## Features

- **Prop Qualified filter** — only live setups where the pair's backtest meets the 35% threshold
- **365-day backtesting** with ATR-based stops and take-profits
- **Trade plans** with entry, SL, TP, and position sizing
- **Confluence scoring** — RSI + trend + MACD + EMA alignment required
- Installable PWA with offline shell

## Quick start

```bash
npm install
npm run dev
```

Open http://localhost:5173 and tap **Scan Market**.

## Build

```bash
npm run build
npm run preview
```

## Data source

Daily ECB reference rates via [Frankfurter API](https://www.frankfurter.app). Suitable for swing-style prop trading, not scalping.

## License

MIT
