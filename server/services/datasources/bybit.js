/**
 * Fetch candles from Bybit public API. Returns array of { t, o, h, l, c, v }.
 */
import { HttpError } from './errors.js';

export async function getCandles(symbol, interval, start, end) {
  const url = `https://api.bybit.com/v2/public/kline/list?symbol=${symbol}&interval=${interval}&from=${Math.floor(start / 1000)}&limit=2000`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new HttpError(`Bybit API error: ${res.statusText}`, res.status, 'bybit');
  }
  const { result } = await res.json();
  if (!result || !Array.isArray(result)) {
    throw new Error(`Bybit: No data found for symbol ${symbol}`);
  }
  return result
    .map(row => ({
      t: row.open_time * 1000,
      o: parseFloat(row.open),
      h: parseFloat(row.high),
      l: parseFloat(row.low),
      c: parseFloat(row.close),
      v: parseFloat(row.volume),
    }))
    .filter(candle => candle.t <= end);
}

