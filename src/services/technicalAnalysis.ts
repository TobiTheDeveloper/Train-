import type { Candle, IndicatorSnapshot } from '../types';

function sma(values: number[], period: number): number[] {
  const result: number[] = [];
  for (let i = 0; i < values.length; i++) {
    if (i < period - 1) {
      result.push(NaN);
      continue;
    }
    const slice = values.slice(i - period + 1, i + 1);
    result.push(slice.reduce((a, b) => a + b, 0) / period);
  }
  return result;
}

function ema(values: number[], period: number): number[] {
  const result: number[] = [];
  const multiplier = 2 / (period + 1);

  for (let i = 0; i < values.length; i++) {
    if (i === 0) {
      result.push(values[0]);
      continue;
    }
    const prev = result[i - 1];
    result.push((values[i] - prev) * multiplier + prev);
  }
  return result;
}

function computeRsi(closes: number[], period = 14): number[] {
  const result: number[] = new Array(closes.length).fill(NaN);
  if (closes.length <= period) return result;

  let avgGain = 0;
  let avgLoss = 0;

  for (let i = 1; i <= period; i++) {
    const change = closes[i] - closes[i - 1];
    if (change >= 0) avgGain += change;
    else avgLoss -= change;
  }
  avgGain /= period;
  avgLoss /= period;

  result[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);

  for (let i = period + 1; i < closes.length; i++) {
    const change = closes[i] - closes[i - 1];
    const gain = change > 0 ? change : 0;
    const loss = change < 0 ? -change : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    result[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  }

  return result;
}

function computeMacd(closes: number[]): {
  macd: number[];
  signal: number[];
  histogram: number[];
} {
  const ema12 = ema(closes, 12);
  const ema26 = ema(closes, 26);
  const macd = ema12.map((v, i) => v - ema26[i]);
  const signal = ema(macd, 9);
  const histogram = macd.map((v, i) => v - signal[i]);
  return { macd, signal, histogram };
}

/** ATR from close-only data (approximates true range via |close - prevClose|) */
export function computeAtr(closes: number[], period = 14): number[] {
  const tr: number[] = [0];
  for (let i = 1; i < closes.length; i++) {
    tr.push(Math.abs(closes[i] - closes[i - 1]));
  }
  return sma(tr, period);
}

export function analyzeCandles(candles: Candle[]): IndicatorSnapshot | null {
  return analyzeCandlesAt(candles, candles.length - 1);
}

export function analyzeCandlesAt(
  candles: Candle[],
  index: number,
): IndicatorSnapshot | null {
  if (index < 54 || candles.length < 55) return null;

  const slice = candles.slice(0, index + 1);
  const closes = slice.map((c) => c.close);
  const last = closes.length - 1;
  const price = closes[last];

  const rsiSeries = computeRsi(closes);
  const sma20Series = sma(closes, 20);
  const sma50Series = sma(closes, 50);
  const ema12Series = ema(closes, 12);
  const ema26Series = ema(closes, 26);
  const { macd, signal, histogram } = computeMacd(closes);

  const rsi = rsiSeries[last];
  const sma20 = sma20Series[last];
  const sma50 = sma50Series[last];
  const ema12 = ema12Series[last];
  const ema26 = ema26Series[last];

  let trend: IndicatorSnapshot['trend'] = 'neutral';
  if (price > sma20 && sma20 > sma50) trend = 'bullish';
  else if (price < sma20 && sma20 < sma50) trend = 'bearish';

  return {
    rsi,
    macd: macd[last],
    macdSignal: signal[last],
    macdHistogram: histogram[last],
    sma20,
    sma50,
    ema12,
    ema26,
    price,
    trend,
  };
}

export function getAtrAt(candles: Candle[], index: number, period = 14): number {
  const closes = candles.slice(0, index + 1).map((c) => c.close);
  const atrSeries = computeAtr(closes, period);
  const val = atrSeries[atrSeries.length - 1];
  return Number.isFinite(val) ? val : closes[closes.length - 1] * 0.005;
}

export function getRsiAt(candles: Candle[], index: number): number | undefined {
  const closes = candles.slice(0, index + 1).map((c) => c.close);
  const rsiSeries = computeRsi(closes);
  const val = rsiSeries[rsiSeries.length - 1];
  return Number.isFinite(val) ? val : undefined;
}

export function pctChange(candles: Candle[], days = 1): number {
  if (candles.length < days + 1) return 0;
  const current = candles[candles.length - 1].close;
  const previous = candles[candles.length - 1 - days].close;
  return ((current - previous) / previous) * 100;
}

export function buildTradePlan(
  direction: 'BUY' | 'SELL',
  entry: number,
  atr: number,
  rewardRatio: number,
  atrSlMultiplier: number,
): { stopLoss: number; takeProfit: number; riskPips: number; rewardPips: number } {
  const slDistance = atr * atrSlMultiplier;
  const tpDistance = slDistance * rewardRatio;

  if (direction === 'BUY') {
    return {
      stopLoss: entry - slDistance,
      takeProfit: entry + tpDistance,
      riskPips: slDistance,
      rewardPips: tpDistance,
    };
  }

  return {
    stopLoss: entry + slDistance,
    takeProfit: entry - tpDistance,
    riskPips: slDistance,
    rewardPips: tpDistance,
  };
}
