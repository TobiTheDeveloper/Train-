import { PROP_CHALLENGE, PROP_FIRM, scanMarket } from './services/scanner';
import type { ScanResult, SignalDirection, TradeSignal } from './types';
import './styles/main.css';

type Filter = 'ALL' | SignalDirection;
type ViewMode = 'prop' | 'all';

let currentResult: ScanResult | null = null;
let activeFilter: Filter = 'ALL';
let viewMode: ViewMode = 'prop';
let isScanning = false;

const app = document.querySelector<HTMLDivElement>('#app')!;

function formatPrice(price: number, quote: string): string {
  const decimals = quote === 'JPY' ? 3 : 5;
  return price.toFixed(decimals);
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function directionClass(direction: SignalDirection): string {
  return direction.toLowerCase();
}

function renderHeader(): string {
  return `
    <header class="header">
      <div class="header-top">
        <div class="brand">
          <div class="brand-icon" aria-hidden="true">FX</div>
          <div>
            <h1>Forex Prop Scanner</h1>
            <p class="subtitle">Backtested setups targeting ≥${PROP_FIRM.minWinRate}% win rate @ 1:${PROP_FIRM.rewardRatio} R:R</p>
          </div>
        </div>
        <button id="scan-btn" class="btn btn-primary" ${isScanning ? 'disabled' : ''}>
          ${isScanning ? '<span class="spinner"></span> Scanning…' : 'Scan Market'}
        </button>
      </div>
      <div class="disclaimer" role="note">
        <strong>Prop firm mode:</strong> Only surfaces pairs where 365-day backtest shows
        ≥${PROP_FIRM.minWinRate}% win rate with positive expectancy at 1:${PROP_FIRM.rewardRatio} R:R.
        Past performance ≠ future results. Risk ${PROP_FIRM.riskPerTradePct}% per trade max.
        Not financial advice.
      </div>
    </header>
  `;
}

function renderPropChallenge(): string {
  return `
    <section class="prop-challenge">
      <h2 class="section-title">Prop Challenge Rules</h2>
      <div class="challenge-grid">
        <div class="challenge-item">
          <span class="challenge-label">Profit target</span>
          <span class="challenge-value">${PROP_CHALLENGE.profitTargetPct}%</span>
        </div>
        <div class="challenge-item">
          <span class="challenge-label">Max daily loss</span>
          <span class="challenge-value">${PROP_CHALLENGE.maxDailyLossPct}%</span>
        </div>
        <div class="challenge-item">
          <span class="challenge-label">Max drawdown</span>
          <span class="challenge-value">${PROP_CHALLENGE.maxTotalDrawdownPct}%</span>
        </div>
        <div class="challenge-item">
          <span class="challenge-label">Risk / trade</span>
          <span class="challenge-value">${PROP_FIRM.riskPerTradePct}%</span>
        </div>
        <div class="challenge-item">
          <span class="challenge-label">Target win rate</span>
          <span class="challenge-value">≥${PROP_FIRM.minWinRate}%</span>
        </div>
        <div class="challenge-item">
          <span class="challenge-label">Reward ratio</span>
          <span class="challenge-value">1:${PROP_FIRM.rewardRatio}</span>
        </div>
      </div>
    </section>
  `;
}

function renderStats(result: ScanResult | null): string {
  if (!result) {
    return `
      <section class="stats empty-stats">
        <p>Tap <strong>Scan Market</strong> to backtest 10 major pairs over 365 days and find prop-firm qualified setups with ≥${PROP_FIRM.minWinRate}% historical win rate.</p>
      </section>
      ${renderPropChallenge()}
    `;
  }

  const propCount = result.propQualifiedCount;
  const { avgWinRate, avgExpectancy, qualifiedPairs } = result.aggregateBacktest;

  return `
    <section class="stats">
      <div class="stat-card prop">
        <span class="stat-label">Prop qualified</span>
        <span class="stat-value">${propCount}</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Pairs w/ edge</span>
        <span class="stat-value">${qualifiedPairs}</span>
      </div>
      <div class="stat-card buy">
        <span class="stat-label">Avg win rate</span>
        <span class="stat-value">${avgWinRate > 0 ? avgWinRate.toFixed(1) : '—'}%</span>
      </div>
      <div class="stat-card sell">
        <span class="stat-label">Avg expectancy</span>
        <span class="stat-value">${avgExpectancy > 0 ? `+${avgExpectancy.toFixed(2)}R` : '—'}</span>
      </div>
    </section>
    <p class="last-scan">
      Last scan: ${formatTime(result.scannedAt)}
      ${propCount > 0 ? ` · <strong>${propCount} live setup${propCount > 1 ? 's' : ''}</strong> meet prop criteria now` : ' · No live setups meet all criteria right now'}
    </p>
    ${renderPropChallenge()}
  `;
}

function renderViewToggle(): string {
  return `
    <nav class="view-toggle" aria-label="View mode">
      <button class="view-btn ${viewMode === 'prop' ? 'active' : ''}" data-view="prop">
        Prop Qualified (${currentResult?.propQualifiedCount ?? 0})
      </button>
      <button class="view-btn ${viewMode === 'all' ? 'active' : ''}" data-view="all">
        All Pairs (${currentResult?.pairCount ?? 0})
      </button>
    </nav>
  `;
}

function renderFilters(): string {
  const filters: Filter[] = ['ALL', 'BUY', 'SELL', 'HOLD'];
  return `
    <nav class="filters" aria-label="Signal filters">
      ${filters
        .map(
          (f) =>
            `<button class="filter-btn ${activeFilter === f ? 'active' : ''}" data-filter="${f}">${f === 'ALL' ? 'All' : f}</button>`,
        )
        .join('')}
    </nav>
  `;
}

function renderBacktestBadge(signal: TradeSignal): string {
  const bt = signal.propFirm?.backtest;
  if (!bt) return '';

  const qualified = bt.qualified;
  return `
    <div class="backtest-badge ${qualified ? 'qualified' : 'unqualified'}">
      <span class="bt-label">${signal.propFirm?.edgeLabel ?? 'Backtest'}</span>
      <span class="bt-stat">${bt.winRate.toFixed(1)}% WR · ${bt.trades} trades · ${bt.expectancy >= 0 ? '+' : ''}${bt.expectancy.toFixed(2)}R exp</span>
    </div>
  `;
}

function renderTradePlan(signal: TradeSignal): string {
  const plan = signal.propFirm?.tradePlan;
  if (!plan || !signal.propFirm?.qualified) return '';

  return `
    <div class="trade-plan">
      <h3 class="plan-title">Trade Plan (1:${plan.rewardRatio} R:R)</h3>
      <div class="plan-grid">
        <div class="plan-item">
          <span class="plan-label">Entry</span>
          <span class="plan-value">${formatPrice(plan.entry, signal.pair.quote)}</span>
        </div>
        <div class="plan-item sl">
          <span class="plan-label">Stop loss</span>
          <span class="plan-value">${formatPrice(plan.stopLoss, signal.pair.quote)}</span>
        </div>
        <div class="plan-item tp">
          <span class="plan-label">Take profit</span>
          <span class="plan-value">${formatPrice(plan.takeProfit, signal.pair.quote)}</span>
        </div>
        <div class="plan-item">
          <span class="plan-label">Risk</span>
          <span class="plan-value">${plan.riskPct}% (${plan.riskAmount}% acct)</span>
        </div>
        <div class="plan-item">
          <span class="plan-label">Reward</span>
          <span class="plan-value">+${plan.potentialReward.toFixed(1)}% acct</span>
        </div>
        <div class="plan-item">
          <span class="plan-label">Confluence</span>
          <span class="plan-value">${signal.propFirm.confluence}/4+ factors</span>
        </div>
      </div>
    </div>
  `;
}

function renderSignalCard(signal: TradeSignal): string {
  const changeClass = signal.change24h >= 0 ? 'up' : 'down';
  const changeSign = signal.change24h >= 0 ? '+' : '';
  const isProp = signal.propFirm?.qualified;

  return `
    <article class="signal-card ${directionClass(signal.direction)} ${isProp ? 'prop-qualified' : ''}" data-direction="${signal.direction}">
      ${isProp ? '<div class="prop-ribbon">PROP QUALIFIED</div>' : ''}
      <div class="signal-header">
        <div>
          <h2 class="pair-name">${signal.pair.label}</h2>
          <span class="price">${formatPrice(signal.price, signal.pair.quote)}</span>
          <span class="change ${changeClass}">${changeSign}${signal.change24h.toFixed(2)}%</span>
        </div>
        <div class="signal-badge ${directionClass(signal.direction)}">
          <span class="direction">${signal.direction}</span>
          <span class="confidence">${signal.confidence}%</span>
        </div>
      </div>

      ${renderBacktestBadge(signal)}

      <div class="indicators">
        <div class="indicator">
          <span class="ind-label">RSI</span>
          <span class="ind-value">${signal.indicators.rsi.toFixed(1)}</span>
        </div>
        <div class="indicator">
          <span class="ind-label">Trend</span>
          <span class="ind-value trend-${signal.indicators.trend}">${signal.indicators.trend}</span>
        </div>
        <div class="indicator">
          <span class="ind-label">MACD</span>
          <span class="ind-value">${signal.indicators.macdHistogram >= 0 ? '▲' : '▼'} ${Math.abs(signal.indicators.macdHistogram).toFixed(5)}</span>
        </div>
        <div class="indicator">
          <span class="ind-label">365d WR</span>
          <span class="ind-value">${signal.propFirm?.backtest.winRate.toFixed(1) ?? '—'}%</span>
        </div>
      </div>

      ${renderTradePlan(signal)}

      <div class="confidence-bar" aria-hidden="true">
        <div class="confidence-fill ${directionClass(signal.direction)}" style="width: ${signal.confidence}%"></div>
      </div>

      <ul class="reasons">
        ${signal.reasons.map((r) => `<li>${r}</li>`).join('')}
      </ul>
    </article>
  `;
}

function renderSignals(result: ScanResult | null): string {
  if (!result) return '';

  const source = viewMode === 'prop' ? result.propSignals : result.signals;

  const filtered =
    activeFilter === 'ALL'
      ? source
      : source.filter((s) => s.direction === activeFilter);

  if (filtered.length === 0) {
    const msg =
      viewMode === 'prop'
        ? `No prop-qualified ${activeFilter === 'ALL' ? '' : activeFilter + ' '}setups right now. Pairs may have historical edge but lack live confluence — check All Pairs.`
        : `No ${activeFilter} signals in this scan.`;
    return `<p class="empty-filter">${msg}</p>`;
  }

  return `<section class="signals">${filtered.map(renderSignalCard).join('')}</section>`;
}

function renderError(message: string): string {
  return `<div class="error-banner" role="alert">${message}</div>`;
}

function render(): void {
  app.innerHTML = `
    <div class="app-shell">
      ${renderHeader()}
      <main class="main">
        <div id="error-container"></div>
        ${renderStats(currentResult)}
        ${currentResult ? renderViewToggle() : ''}
        ${currentResult ? renderFilters() : ''}
        ${renderSignals(currentResult)}
      </main>
      <footer class="footer">
        <p>365-day backtest · 1:${PROP_FIRM.rewardRatio} R:R · ATR stops · Data via <a href="https://www.frankfurter.app" target="_blank" rel="noopener">Frankfurter API</a></p>
      </footer>
    </div>
  `;

  attachListeners();
}

function attachListeners(): void {
  document.querySelector('#scan-btn')?.addEventListener('click', runScan);

  document.querySelectorAll('.filter-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeFilter = (btn as HTMLButtonElement).dataset.filter as Filter;
      render();
    });
  });

  document.querySelectorAll('.view-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      viewMode = (btn as HTMLButtonElement).dataset.view as ViewMode;
      activeFilter = 'ALL';
      render();
    });
  });
}

async function runScan(): Promise<void> {
  if (isScanning) return;

  isScanning = true;
  render();

  try {
    currentResult = await scanMarket();
    document.querySelector('#error-container')!.innerHTML = '';
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to scan market. Check your connection.';
    document.querySelector('#error-container')!.innerHTML = renderError(message);
  } finally {
    isScanning = false;
    render();
  }
}

export function initApp(): void {
  render();
}
