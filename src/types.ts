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

export interface TradePlan {
  entry: number;
  stopLoss: number;
  takeProfit: number;
  riskPct: number;
  rewardRatio: number;
  riskAmount: number;
  potentialReward: number;
}

export interface BacktestResult {
  trades: number;
  wins: number;
  losses: number;
  winRate: number;
  expectancy: number;
  totalR: number;
  rewardRatio: number;
  qualified: boolean;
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
  propFirm?: PropFirmSignal;
}

export interface PropFirmSignal {
  qualified: boolean;
  backtest: BacktestResult;
  tradePlan: TradePlan | null;
  confluence: number;
  edgeLabel: string;
}

export interface ScanResult {
  signals: TradeSignal[];
  propSignals: TradeSignal[];
  scannedAt: string;
  pairCount: number;
  propQualifiedCount: number;
  aggregateBacktest: {
    avgWinRate: number;
    avgExpectancy: number;
    qualifiedPairs: number;
  };
}
