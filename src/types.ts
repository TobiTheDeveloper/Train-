export type SignalDirection = 'BUY' | 'SELL' | 'HOLD';

export interface Candle {
  date: string;
  close: number;
}

export interface CurrencyPair {
  id: string;
  base: string;
  quote: string;
  label: string;
}

export interface IndicatorSnapshot {
  rsi: number;
  macd: number;
  macdSignal: number;
  macdHistogram: number;
  sma20: number;
  sma50: number;
  ema12: number;
  ema26: number;
  price: number;
  trend: 'bullish' | 'bearish' | 'neutral';
}

export interface TradeSignal {
  pair: CurrencyPair;
  direction: SignalDirection;
  confidence: number;
  score: number;
  price: number;
  change24h: number;
  indicators: IndicatorSnapshot;
  reasons: string[];
  scannedAt: string;
}

export interface ScanResult {
  signals: TradeSignal[];
  scannedAt: string;
  pairCount: number;
}
