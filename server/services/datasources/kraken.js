/**
 * Fetch candles from Kraken public API. Returns array of { t, o, h, l, c, v }.
 */
import { HttpError } from './errors.js';

export async function getCandles(symbol, interval, start, end) {
  const url = `https://api.kraken.com/0/public/OHLC?pair=${symbol}&interval=${interval}&since=${Math.floor(start / 1000)}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new HttpError(`Kraken API error: ${res.statusText}`, res.status, 'kraken');
  }
  const { result } = await res.json();
  const key = Object.keys(result).find(k => k !== 'last');
  if (!result[key]) {
    throw new Error(`Kraken: No data found for symbol ${symbol}`);
  }
  return result[key]
    .map(row => ({
      t: row[0] * 1000,
      o: parseFloat(row[1]),
      h: parseFloat(row[2]),
      l: parseFloat(row[3]),
      c: parseFloat(row[4]),
      v: parseFloat(row[6]),
    }))
    .filter(candle => candle.t <= end);
}

