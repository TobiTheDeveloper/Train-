import { PROP_FIRM, PROP_CHALLENGE } from '../config/propFirm';
import { fetchAllPairHistories, MAJOR_PAIRS } from './forexApi';
import { backtestPair } from './backtest';
import { evaluatePropSignal, meetsPropScoreThreshold } from './signalEngine';
import {
  analyzeCandles,
  buildTradePlan,
  getAtrAt,
  getRsiAt,
  pctChange,
} from './technicalAnalysis';
import type { PropFirmSignal, ScanResult, TradePlan, TradeSignal } from '../types';

function buildDirectionalTradePlan(
  direction: 'BUY' | 'SELL',
  entry: number,
  atr: number,
): TradePlan {
  const plan = buildTradePlan(
    direction,
    entry,
    atr,
    PROP_FIRM.rewardRatio,
    PROP_FIRM.atrSlMultiplier,
  );

  return {
    entry,
    stopLoss: plan.stopLoss,
    takeProfit: plan.takeProfit,
    riskPct: PROP_FIRM.riskPerTradePct,
    rewardRatio: PROP_FIRM.rewardRatio,
    riskAmount: PROP_FIRM.riskPerTradePct,
    potentialReward: PROP_FIRM.riskPerTradePct * PROP_FIRM.rewardRatio,
  };
}

function edgeLabel(backtestWinRate: number, expectancy: number): string {
  if (backtestWinRate >= 45) return 'Strong edge';
  if (backtestWinRate >= PROP_FIRM.minWinRate && expectancy >= 0.15) return 'Prop viable';
  if (backtestWinRate >= PROP_FIRM.minWinRate) return 'Meets 35% target';
  return 'Below threshold';
}

export async function scanMarket(): Promise<ScanResult> {
  const histories = await fetchAllPairHistories(MAJOR_PAIRS);
  const scannedAt = new Date().toISOString();
  const signals: TradeSignal[] = [];
  const propSignals: TradeSignal[] = [];

  let winRateSum = 0;
  let expectancySum = 0;
  let qualifiedPairs = 0;

  for (const pair of MAJOR_PAIRS) {
    const candles = histories.get(pair.id);
    if (!candles || candles.length < 55) continue;

    const indicators = analyzeCandles(candles);
    if (!indicators) continue;

    const prevRsi = getRsiAt(candles, candles.length - 2);
    const evaluation = evaluatePropSignal(indicators, prevRsi);
    const backtest = backtestPair(candles);
    const change24h = pctChange(candles, 1);

    if (backtest.qualified) {
      qualifiedPairs++;
      winRateSum += backtest.winRate;
      expectancySum += backtest.expectancy;
    }

    const confidence =
      evaluation.direction === 'HOLD'
        ? Math.max(0, 100 - evaluation.score)
        : evaluation.score;

    const atr = getAtrAt(candles, candles.length - 1);
    const meetsLiveThreshold = meetsPropScoreThreshold(
      evaluation.score,
      evaluation.direction,
    );

    const propQualified =
      backtest.qualified &&
      meetsLiveThreshold &&
      evaluation.direction !== 'HOLD';

    const tradePlan =
      propQualified && evaluation.direction !== 'HOLD'
        ? buildDirectionalTradePlan(
            evaluation.direction,
            indicators.price,
            atr,
          )
        : null;

    const propFirm: PropFirmSignal = {
      qualified: propQualified,
      backtest,
      tradePlan,
      confluence: evaluation.confluence,
      edgeLabel: edgeLabel(backtest.winRate, backtest.expectancy),
    };

    const signal: TradeSignal = {
      pair,
      direction: evaluation.direction,
      confidence,
      score: evaluation.score,
      price: indicators.price,
      change24h,
      indicators,
      reasons: evaluation.reasons.slice(0, 6),
      scannedAt,
      propFirm,
    };

    signals.push(signal);
    if (propQualified) propSignals.push(signal);
  }

  signals.sort((a, b) => {
    const aProp = a.propFirm?.qualified ? 1 : 0;
    const bProp = b.propFirm?.qualified ? 1 : 0;
    if (bProp !== aProp) return bProp - aProp;
    if (a.direction === 'HOLD' && b.direction !== 'HOLD') return 1;
    if (b.direction === 'HOLD' && a.direction !== 'HOLD') return -1;
    return b.confidence - a.confidence;
  });

  propSignals.sort((a, b) => (b.propFirm?.backtest.winRate ?? 0) - (a.propFirm?.backtest.winRate ?? 0));

  return {
    signals,
    propSignals,
    scannedAt,
    pairCount: signals.length,
    propQualifiedCount: propSignals.length,
    aggregateBacktest: {
      avgWinRate: qualifiedPairs > 0 ? winRateSum / qualifiedPairs : 0,
      avgExpectancy: qualifiedPairs > 0 ? expectancySum / qualifiedPairs : 0,
      qualifiedPairs,
    },
  };
}

export { PROP_FIRM, PROP_CHALLENGE };
