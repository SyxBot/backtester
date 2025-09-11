/**
 * Fetch candles from KuCoin public API. Returns array of { t, o, h, l, c, v }.
 */
import { HttpError } from './errors.js';

export async function getCandles(symbol, interval, start, end) {
  const url = `https://api.kucoin.com/api/v1/market/candles?type=${interval}&symbol=${symbol}&startAt=${Math.floor(start / 1000)}&endAt=${Math.floor(end / 1000)}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new HttpError(`KuCoin API error: ${res.statusText}`, res.status, 'kucoin');
  }
  const { data } = await res.json();
  if (!data || !Array.isArray(data)) {
    throw new Error(`KuCoin: No data found for symbol ${symbol}`);
  }
  return data.map(row => ({
    t: row[0] * 1000,
    o: parseFloat(row[1]),
    c: parseFloat(row[2]),
    h: parseFloat(row[3]),
    l: parseFloat(row[4]),
    v: parseFloat(row[5]),
  }));
}

