# Forex Market Scanner PWA

A Progressive Web App that scans major forex currency pairs and surfaces **BUY**, **SELL**, and **HOLD** signals using technical analysis (RSI, MACD, SMA/EMA crossovers).

> **Disclaimer:** No trading system can guarantee wins. Forex trading involves substantial risk of loss. Signals are for educational purposes only and are not financial advice.

## Features

- Scans 10 major pairs (EUR/USD, GBP/USD, USD/JPY, and more)
- Technical indicators: RSI, MACD, SMA20/50, EMA12/26
- Confidence scoring with filterable signal cards
- Installable PWA with offline shell and API caching
- Mobile-first dark UI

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

Daily exchange rates from the [Frankfurter API](https://www.frankfurter.app) (ECB reference rates). Not real-time tick data — suitable for swing/position-style analysis, not scalping.

## License

MIT
