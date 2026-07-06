import type { Candle, CurrencyPair } from '../types';

export const MAJOR_PAIRS: CurrencyPair[] = [
  { id: 'EURUSD', base: 'EUR', quote: 'USD', label: 'EUR/USD' },
  { id: 'GBPUSD', base: 'GBP', quote: 'USD', label: 'GBP/USD' },
  { id: 'USDJPY', base: 'USD', quote: 'JPY', label: 'USD/JPY' },
  { id: 'USDCHF', base: 'USD', quote: 'CHF', label: 'USD/CHF' },
  { id: 'AUDUSD', base: 'AUD', quote: 'USD', label: 'AUD/USD' },
  { id: 'USDCAD', base: 'USD', quote: 'CAD', label: 'USD/CAD' },
  { id: 'NZDUSD', base: 'NZD', quote: 'USD', label: 'NZD/USD' },
  { id: 'EURGBP', base: 'EUR', quote: 'GBP', label: 'EUR/GBP' },
  { id: 'EURJPY', base: 'EUR', quote: 'JPY', label: 'EUR/JPY' },
  { id: 'GBPJPY', base: 'GBP', quote: 'JPY', label: 'GBP/JPY' },
];

const API_BASE = 'https://api.frankfurter.app';

function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function daysAgo(days: number): Date {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date;
}

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Forex API error: ${response.status}`);
  }
  return response.json() as Promise<T>;
}

interface FrankfurterSeriesResponse {
  rates: Record<string, Record<string, number>>;
}

export async function fetchPairHistory(
  pair: CurrencyPair,
  days = 120,
): Promise<Candle[]> {
  const start = formatDate(daysAgo(days));
  const end = formatDate(new Date());
  const url = `${API_BASE}/${start}..${end}?from=${pair.base}&to=${pair.quote}`;

  const data = await fetchJson<FrankfurterSeriesResponse>(url);
  const dates = Object.keys(data.rates).sort();

  return dates.map((date) => ({
    date,
    close: data.rates[date][pair.quote],
  }));
}

export async function fetchAllPairHistories(
  pairs: CurrencyPair[] = MAJOR_PAIRS,
): Promise<Map<string, Candle[]>> {
  const results = await Promise.allSettled(
    pairs.map(async (pair) => [pair.id, await fetchPairHistory(pair)] as const),
  );

  const map = new Map<string, Candle[]>();
  for (const result of results) {
    if (result.status === 'fulfilled') {
      map.set(result.value[0], result.value[1]);
    }
  }
  return map;
}
