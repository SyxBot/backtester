/**
 * Fetch candles from OKX public API. Returns array of { t, o, h, l, c, v }.
 */
import { HttpError } from './errors.js';

export async function getCandles(symbol, interval, start, end) {
  const url = `https://www.okx.com/api/v5/market/candles?instId=${symbol}&bar=${interval}&after=${start}&before=${end}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new HttpError(`OKX API error: ${res.statusText}`, res.status, 'okx');
  }
  const { data } = await res.json();
  if (!data || !Array.isArray(data)) {
    throw new Error(`OKX: No data found for symbol ${symbol}`);
  }
  return data.map(row => ({
    t: parseInt(row[0], 10),
    o: parseFloat(row[1]),
    h: parseFloat(row[2]),
    l: parseFloat(row[3]),
    c: parseFloat(row[4]),
    v: parseFloat(row[5]),
  }));
}

