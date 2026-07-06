import { scanMarket } from './services/scanner';
import type { ScanResult, SignalDirection, TradeSignal } from './types';
import './styles/main.css';

type Filter = 'ALL' | SignalDirection;

let currentResult: ScanResult | null = null;
let activeFilter: Filter = 'ALL';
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
            <h1>Forex Market Scanner</h1>
            <p class="subtitle">Technical analysis across major currency pairs</p>
          </div>
        </div>
        <button id="scan-btn" class="btn btn-primary" ${isScanning ? 'disabled' : ''}>
          ${isScanning ? '<span class="spinner"></span> Scanning…' : 'Scan Market'}
        </button>
      </div>
      <div class="disclaimer" role="note">
        <strong>Important:</strong> No trading system can guarantee wins. Forex carries substantial
        risk. Signals are educational indicators only — not financial advice. Always use stop-losses
        and never risk more than you can afford to lose.
      </div>
    </header>
  `;
}

function renderStats(result: ScanResult | null): string {
  if (!result) {
    return `
      <section class="stats empty-stats">
        <p>Tap <strong>Scan Market</strong> to analyze ${10} major pairs using RSI, MACD, and moving averages.</p>
      </section>
    `;
  }

  const buyCount = result.signals.filter((s) => s.direction === 'BUY').length;
  const sellCount = result.signals.filter((s) => s.direction === 'SELL').length;
  const holdCount = result.signals.filter((s) => s.direction === 'HOLD').length;
  const topSignal = result.signals.find((s) => s.direction !== 'HOLD');

  return `
    <section class="stats">
      <div class="stat-card">
        <span class="stat-label">Pairs scanned</span>
        <span class="stat-value">${result.pairCount}</span>
      </div>
      <div class="stat-card buy">
        <span class="stat-label">Buy signals</span>
        <span class="stat-value">${buyCount}</span>
      </div>
      <div class="stat-card sell">
        <span class="stat-label">Sell signals</span>
        <span class="stat-value">${sellCount}</span>
      </div>
      <div class="stat-card hold">
        <span class="stat-label">Hold / mixed</span>
        <span class="stat-value">${holdCount}</span>
      </div>
    </section>
    ${
      topSignal
        ? `<p class="last-scan">Last scan: ${formatTime(result.scannedAt)} · Strongest: <strong>${topSignal.pair.label} ${topSignal.direction}</strong> (${topSignal.confidence}% confidence)</p>`
        : `<p class="last-scan">Last scan: ${formatTime(result.scannedAt)}</p>`
    }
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

function renderSignalCard(signal: TradeSignal): string {
  const changeClass = signal.change24h >= 0 ? 'up' : 'down';
  const changeSign = signal.change24h >= 0 ? '+' : '';

  return `
    <article class="signal-card ${directionClass(signal.direction)}" data-direction="${signal.direction}">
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
          <span class="ind-label">SMA20/50</span>
          <span class="ind-value">${signal.indicators.price > signal.indicators.sma20 ? 'Above' : 'Below'} / ${signal.indicators.sma20 > signal.indicators.sma50 ? 'Bull' : 'Bear'}</span>
        </div>
      </div>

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

  const filtered =
    activeFilter === 'ALL'
      ? result.signals
      : result.signals.filter((s) => s.direction === activeFilter);

  if (filtered.length === 0) {
    return `<p class="empty-filter">No ${activeFilter} signals in this scan.</p>`;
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
        ${currentResult ? renderFilters() : ''}
        ${renderSignals(currentResult)}
      </main>
      <footer class="footer">
        <p>Data via <a href="https://www.frankfurter.app" target="_blank" rel="noopener">Frankfurter API</a> · Daily ECB reference rates</p>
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
