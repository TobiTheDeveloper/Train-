import type { IndicatorSnapshot, SignalDirection } from '../types';
import { PROP_FIRM } from '../config/propFirm';

export interface PropSignalEvaluation {
  direction: SignalDirection;
  score: number;
  reasons: string[];
  confluence: number;
}

/** Stricter confluence rules tuned for prop-firm style swing trades */
export function evaluatePropSignal(
  indicators: IndicatorSnapshot,
  prevRsi?: number,
): PropSignalEvaluation {
  let buyPoints = 0;
  let sellPoints = 0;
  const reasons: string[] = [];
  let confluence = 0;

  const rsi = indicators.rsi;
  const rsiRising = prevRsi !== undefined && rsi > prevRsi;
  const rsiFalling = prevRsi !== undefined && rsi < prevRsi;

  // RSI — mean-reversion in trend or momentum continuation
  if (rsi < 35 && rsiRising) {
    buyPoints += 30;
    confluence++;
    reasons.push(`RSI recovering from oversold (${rsi.toFixed(1)})`);
  } else if (rsi > 65 && rsiFalling) {
    sellPoints += 30;
    confluence++;
    reasons.push(`RSI rolling from overbought (${rsi.toFixed(1)})`);
  } else if (rsi >= 40 && rsi <= 55 && indicators.trend === 'bullish') {
    buyPoints += 20;
    confluence++;
    reasons.push(`RSI neutral-bullish (${rsi.toFixed(1)}) in uptrend`);
  } else if (rsi >= 45 && rsi <= 60 && indicators.trend === 'bearish') {
    sellPoints += 20;
    confluence++;
    reasons.push(`RSI neutral-bearish (${rsi.toFixed(1)}) in downtrend`);
  }

  // Trend alignment — required for prop setups
  if (indicators.trend === 'bullish') {
    buyPoints += 25;
    confluence++;
    reasons.push('SMA20 > SMA50 uptrend confirmed');
  } else if (indicators.trend === 'bearish') {
    sellPoints += 25;
    confluence++;
    reasons.push('SMA20 < SMA50 downtrend confirmed');
  }

  // MACD momentum
  if (indicators.macd > indicators.macdSignal && indicators.macdHistogram > 0) {
    buyPoints += 20;
    confluence++;
    reasons.push('MACD bullish crossover + positive histogram');
  } else if (indicators.macd < indicators.macdSignal && indicators.macdHistogram < 0) {
    sellPoints += 20;
    confluence++;
    reasons.push('MACD bearish crossover + negative histogram');
  }

  // EMA stack
  if (indicators.ema12 > indicators.ema26 && indicators.price > indicators.ema12) {
    buyPoints += 15;
    reasons.push('Price above rising EMA stack');
  } else if (indicators.ema12 < indicators.ema26 && indicators.price < indicators.ema12) {
    sellPoints += 15;
    reasons.push('Price below falling EMA stack');
  }

  // Price vs SMA20 — pullback entries
  const pullBackPct =
    ((indicators.price - indicators.sma20) / indicators.sma20) * 100;
  if (pullBackPct >= -0.8 && pullBackPct <= 0.2 && indicators.trend === 'bullish') {
    buyPoints += 10;
    reasons.push('Pullback to SMA20 in uptrend');
  } else if (pullBackPct <= 0.8 && pullBackPct >= -0.2 && indicators.trend === 'bearish') {
    sellPoints += 10;
    reasons.push('Pullback to SMA20 in downtrend');
  }

  const diff = buyPoints - sellPoints;
  const maxScore = 100;

  // Prop firm requires minimum confluence (3+ agreeing factors)
  if (confluence < 3 || Math.abs(diff) < 25) {
    return {
      direction: 'HOLD',
      score: 50,
      reasons: [...reasons, 'Insufficient confluence for prop-firm entry'],
      confluence,
    };
  }

  if (diff > 0) {
    return {
      direction: 'BUY',
      score: Math.min(maxScore, 50 + diff),
      reasons,
      confluence,
    };
  }

  return {
    direction: 'SELL',
    score: Math.min(maxScore, 50 + Math.abs(diff)),
    reasons,
    confluence,
  };
}

export function meetsPropScoreThreshold(score: number, direction: SignalDirection): boolean {
  return direction !== 'HOLD' && score >= PROP_FIRM.minSignalScore;
}
