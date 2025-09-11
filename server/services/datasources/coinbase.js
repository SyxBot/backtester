/**
 * Fetch candles from Coinbase public API. Returns array of { t, o, h, l, c, v }.
 */
import { HttpError } from './errors.js';

export async function getCandles(symbol, interval, start, end) {
  const granularityMap = { '1m': 60, '5m': 300, '15m': 900, '1h': 3600, '4h': 14400, '1d': 86400 };
  const granularity = granularityMap[interval] || 60;
  const url = `https://api.exchange.coinbase.com/products/${symbol}/candles?granularity=${granularity}&start=${new Date(start).toISOString()}&end=${new Date(end).toISOString()}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new HttpError(`Coinbase API error: ${res.statusText}`, res.status, 'coinbase');
  }
  const data = await res.json();
  if (!data || !Array.isArray(data)) {
    throw new Error(`Coinbase: No data found for symbol ${symbol}`);
  }
  return data.map(row => ({
    t: row[0] * 1000,
    l: row[1],
    h: row[2],
    o: row[3],
    c: row[4],
    v: row[5],
  }));
}

