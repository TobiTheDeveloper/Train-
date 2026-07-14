import { PROP_FIRM } from '../config/propFirm';
import { evaluatePropSignal, meetsPropScoreThreshold } from './signalEngine';
import {
  analyzeCandlesAt,
  getAtrAt,
  getRsiAt,
} from './technicalAnalysis';
import type { BacktestResult, Candle } from '../types';

interface SimulatedTrade {
  direction: 'BUY' | 'SELL';
  entryIndex: number;
  entry: number;
  stopLoss: number;
  takeProfit: number;
  outcome: 'win' | 'loss' | 'timeout';
  rMultiple: number;
}

function simulateTrade(
  candles: Candle[],
  entryIndex: number,
  direction: 'BUY' | 'SELL',
  entry: number,
  stopLoss: number,
  takeProfit: number,
  maxHoldDays: number,
): SimulatedTrade {
  const slDist = Math.abs(entry - stopLoss);

  for (let j = entryIndex + 1; j < Math.min(entryIndex + 1 + maxHoldDays, candles.length); j++) {
    const price = candles[j].close;

    if (direction === 'BUY') {
      if (price <= stopLoss) {
        return { direction, entryIndex, entry, stopLoss, takeProfit, outcome: 'loss', rMultiple: -1 };
      }
      if (price >= takeProfit) {
        return {
          direction,
          entryIndex,
          entry,
          stopLoss,
          takeProfit,
          outcome: 'win',
          rMultiple: PROP_FIRM.rewardRatio,
        };
      }
    } else {
      if (price >= stopLoss) {
        return { direction, entryIndex, entry, stopLoss, takeProfit, outcome: 'loss', rMultiple: -1 };
      }
      if (price <= takeProfit) {
        return {
          direction,
          entryIndex,
          entry,
          stopLoss,
          takeProfit,
          outcome: 'win',
          rMultiple: PROP_FIRM.rewardRatio,
        };
      }
    }
  }

  const exitPrice = candles[Math.min(entryIndex + maxHoldDays, candles.length - 1)].close;
  const pnl =
    direction === 'BUY' ? exitPrice - entry : entry - exitPrice;
  const rMultiple = slDist > 0 ? pnl / slDist : 0;

  return {
    direction,
    entryIndex,
    entry,
    stopLoss,
    takeProfit,
    outcome: 'timeout',
    rMultiple,
  };
}

export function backtestPair(candles: Candle[]): BacktestResult {
  const trades: SimulatedTrade[] = [];
  const warmup = 55;
  let lastExitIndex = warmup - 1;

  for (let i = warmup; i < candles.length - 1; i++) {
    if (i <= lastExitIndex) continue;

    const indicators = analyzeCandlesAt(candles, i);
    if (!indicators) continue;

    const prevRsi = getRsiAt(candles, i - 1);
    const evaluation = evaluatePropSignal(indicators, prevRsi);

    if (!meetsPropScoreThreshold(evaluation.score, evaluation.direction)) continue;
    if (evaluation.direction === 'HOLD') continue;

    const direction = evaluation.direction as 'BUY' | 'SELL';
    const entry = candles[i].close;
    const atr = getAtrAt(candles, i);
    const slDistance = atr * PROP_FIRM.atrSlMultiplier;
    const tpDistance = slDistance * PROP_FIRM.rewardRatio;

    const stopLoss = direction === 'BUY' ? entry - slDistance : entry + slDistance;
    const takeProfit = direction === 'BUY' ? entry + tpDistance : entry - tpDistance;

    const trade = simulateTrade(
      candles,
      i,
      direction,
      entry,
      stopLoss,
      takeProfit,
      PROP_FIRM.maxHoldDays,
    );

    trades.push(trade);
    lastExitIndex = Math.min(
      i + PROP_FIRM.maxHoldDays,
      candles.length - 1,
    );
  }

  const wins = trades.filter((t) => t.outcome === 'win').length;
  const losses = trades.filter((t) => t.outcome === 'loss').length;
  const total = trades.length;
  const winRate = total > 0 ? (wins / total) * 100 : 0;
  const totalR = trades.reduce((sum, t) => sum + t.rMultiple, 0);
  const expectancy = total > 0 ? totalR / total : 0;

  const qualified =
    total >= PROP_FIRM.minBacktestTrades &&
    winRate >= PROP_FIRM.minWinRate &&
    expectancy > 0;

  return {
    trades: total,
    wins,
    losses,
    winRate,
    expectancy,
    totalR,
    rewardRatio: PROP_FIRM.rewardRatio,
    qualified,
  };
}
