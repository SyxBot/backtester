/**
 * Fetch candles from Binance public API. Returns array of { t, o, h, l, c, v }.
 */
import { HttpError } from './errors.js';

export async function getCandles(symbol, interval, start, end) {
  const url = `https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=${interval}&startTime=${start}&endTime=${end}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new HttpError(`Binance API error: ${res.statusText}`, res.status, 'binance');
  }
  const data = await res.json();
  return data.map(row => ({
    t: row[0],
    o: parseFloat(row[1]),
    h: parseFloat(row[2]),
    l: parseFloat(row[3]),
    c: parseFloat(row[4]),
    v: parseFloat(row[5]),
  }));
}

