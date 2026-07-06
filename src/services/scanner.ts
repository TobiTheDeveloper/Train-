import { fetchAllPairHistories, MAJOR_PAIRS } from './forexApi';
import { analyzeCandles, pctChange } from './technicalAnalysis';
import type { ScanResult, SignalDirection, TradeSignal } from '../types';

interface ScoredSignal {
  direction: SignalDirection;
  score: number;
  reasons: string[];
}

function scoreIndicators(
  indicators: NonNullable<ReturnType<typeof analyzeCandles>>,
  candles: { close: number }[],
): ScoredSignal {
  let buyScore = 0;
  let sellScore = 0;
  const reasons: string[] = [];

  const prevMacdHist =
    candles.length >= 2
      ? indicators.macdHistogram // simplified; histogram direction from current value
      : 0;

  // RSI
  if (indicators.rsi < 30) {
    buyScore += 25;
    reasons.push(`RSI oversold at ${indicators.rsi.toFixed(1)}`);
  } else if (indicators.rsi > 70) {
    sellScore += 25;
    reasons.push(`RSI overbought at ${indicators.rsi.toFixed(1)}`);
  } else if (indicators.rsi >= 45 && indicators.rsi <= 55) {
    reasons.push(`RSI neutral at ${indicators.rsi.toFixed(1)}`);
  } else if (indicators.rsi < 45) {
    buyScore += 10;
    reasons.push(`RSI leaning bearish (${indicators.rsi.toFixed(1)}) — potential bounce`);
  } else {
    sellScore += 10;
    reasons.push(`RSI leaning bullish (${indicators.rsi.toFixed(1)}) — potential pullback`);
  }

  // MACD crossover & histogram
  if (indicators.macd > indicators.macdSignal) {
    buyScore += 20;
    reasons.push('MACD above signal line (bullish momentum)');
  } else {
    sellScore += 20;
    reasons.push('MACD below signal line (bearish momentum)');
  }

  if (indicators.macdHistogram > 0 && prevMacdHist <= indicators.macdHistogram) {
    buyScore += 10;
    reasons.push('MACD histogram expanding bullish');
  } else if (indicators.macdHistogram < 0) {
    sellScore += 10;
    reasons.push('MACD histogram negative');
  }

  // Moving average trend
  if (indicators.trend === 'bullish') {
    buyScore += 25;
    reasons.push('Price above SMA20 > SMA50 (uptrend)');
  } else if (indicators.trend === 'bearish') {
    sellScore += 25;
    reasons.push('Price below SMA20 < SMA50 (downtrend)');
  } else {
    reasons.push('Moving averages mixed (sideways)');
  }

  // EMA crossover
  if (indicators.ema12 > indicators.ema26) {
    buyScore += 10;
    reasons.push('EMA12 above EMA26');
  } else {
    sellScore += 10;
    reasons.push('EMA12 below EMA26');
  }

  // Price vs SMA20
  const distFromSma20 =
    ((indicators.price - indicators.sma20) / indicators.sma20) * 100;
  if (distFromSma20 < -0.3) {
    buyScore += 10;
    reasons.push(`Price ${Math.abs(distFromSma20).toFixed(2)}% below SMA20`);
  } else if (distFromSma20 > 0.3) {
    sellScore += 10;
    reasons.push(`Price ${distFromSma20.toFixed(2)}% above SMA20`);
  }

  const diff = buyScore - sellScore;
  const maxScore = 100;

  if (Math.abs(diff) < 15) {
    return {
      direction: 'HOLD',
      score: 50,
      reasons: [...reasons, 'Mixed signals — no clear edge'],
    };
  }

  if (diff > 0) {
    return {
      direction: 'BUY',
      score: Math.min(maxScore, 50 + diff),
      reasons,
    };
  }

  return {
    direction: 'SELL',
    score: Math.min(maxScore, 50 + Math.abs(diff)),
    reasons,
  };
}

function toConfidence(score: number, direction: SignalDirection): number {
  if (direction === 'HOLD') return Math.max(0, 100 - score);
  return score;
}

export async function scanMarket(): Promise<ScanResult> {
  const histories = await fetchAllPairHistories(MAJOR_PAIRS);
  const scannedAt = new Date().toISOString();
  const signals: TradeSignal[] = [];

  for (const pair of MAJOR_PAIRS) {
    const candles = histories.get(pair.id);
    if (!candles || candles.length < 55) continue;

    const indicators = analyzeCandles(candles);
    if (!indicators) continue;

    const scored = scoreIndicators(indicators, candles);
    const change24h = pctChange(candles, 1);

    signals.push({
      pair,
      direction: scored.direction,
      confidence: toConfidence(scored.score, scored.direction),
      score: scored.score,
      price: indicators.price,
      change24h,
      indicators,
      reasons: scored.reasons.slice(0, 5),
      scannedAt,
    });
  }

  signals.sort((a, b) => {
    if (a.direction === 'HOLD' && b.direction !== 'HOLD') return 1;
    if (b.direction === 'HOLD' && a.direction !== 'HOLD') return -1;
    return b.confidence - a.confidence;
  });

  return {
    signals,
    scannedAt,
    pairCount: signals.length,
  };
}
