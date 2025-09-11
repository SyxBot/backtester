// Registry and utilities for fetching candle data from multiple exchanges with fallback support.
import fetch from 'node-fetch';
import { HttpError } from './errors.js';

// Ensure fetch is available globally for adapters
if (!global.fetch) {
  global.fetch = fetch;
}

// Each adapter exports a getCandles(symbol, interval, start, end) function that returns an array
// of objects: { t, o, h, l, c, v }.
import * as binance from './binance.js';
import * as kraken from './kraken.js';
import * as coinbase from './coinbase.js';
import * as kucoin from './kucoin.js';
import * as bybit from './bybit.js';
import * as okx from './okx.js';

const adapters = {
  binance,
  kraken,
  coinbase,
  kucoin,
  bybit,
  okx
};

/**
 * Map a UI symbol (e.g. SOL/USD) to the format expected by each exchange.
 */
function mapSymbol(exchange, uiSymbol) {
  const [base, quote] = uiSymbol.split('/');
  switch (exchange) {
    case 'binance':
      return `${base}${quote === 'USD' ? 'USDT' : quote}`;
    case 'coinbase':
      return `${base}-${quote}`;
    case 'kucoin':
      return `${base}-${quote === 'USD' ? 'USDT' : quote}`;
    case 'okx':
      return `${base}-${quote === 'USD' ? 'USDT' : quote}`;
    case 'bybit':
      return `${base}${quote === 'USD' ? 'USDT' : quote}`;
    case 'kraken':
      // Kraken uses XBTUSD for BTC/USD, but most others work with base+quote
      if (base === 'BTC' && quote === 'USD') return 'XBTUSD';
      return `${base}${quote}`;
    default:
      return uiSymbol.replace('/', '');
  }
}

/**
 * Fetch candle data from a primary exchange with fallback support.  Exchanges are tried in the
 * order specified by DATA_FALLBACK_ORDER, with the selected exchange (if provided) tried first.
 * Only HTTP 429/5xx errors trigger a retry on the next fallback exchange.
 *
 * @param {string} exchange Primary exchange identifier (e.g. binance, kraken).
 * @param {string} symbol UI symbol (e.g. SOL/USD).
 * @param {string} interval Candle interval (e.g. 1m, 1h, 1d).
 * @param {number} start Epoch ms start time.
 * @param {number} end Epoch ms end time.
 * @returns {Promise<{ data_source: string, candles: Array }>}
 */
/**
 * Normalize interval format for each exchange
 */
function normalizeInterval(exchange, interval) {
  switch (exchange) {
    case 'kraken':
      const krakenMap = { '1m': 1, '5m': 5, '15m': 15, '30m': 30, '1h': 60, '4h': 240, '1d': 1440 };
      return krakenMap[interval] || 1;
    case 'kucoin':
      const kucoinMap = { '1m': '1min', '5m': '5min', '15m': '15min', '30m': '30min', '1h': '1hour', '4h': '4hour', '1d': '1day' };
      return kucoinMap[interval] || '1min';
    case 'okx':
      const okxMap = { '1m': '1m', '5m': '5m', '15m': '15m', '30m': '30m', '1h': '1H', '4h': '4H', '1d': '1D' };
      return okxMap[interval] || '1m';
    case 'bybit':
      const bybitMap = { '1m': '1', '5m': '5', '15m': '15', '30m': '30', '1h': '60', '4h': '240', '1d': 'D' };
      return bybitMap[interval] || '1';
    default:
      return interval;
  }
}

async function getCandles(exchange, symbol, interval, start, end) {
  let sources = process.env.DATA_FALLBACK_ORDER
    ? process.env.DATA_FALLBACK_ORDER.split(',').map(s => s.trim()).filter(Boolean)
    : ['coinbase','kucoin','bybit','okx','binance','kraken'];
  if (exchange) {
    const idx = sources.indexOf(exchange);
    if (idx >= 0) sources.splice(idx, 1);
    sources.unshift(exchange);
  }
  let lastError;
  for (const source of sources) {
    try {
      console.log(`Attempting to fetch data from ${source} for ${symbol}`);
      const adapter = adapters[source];
      const mapped = mapSymbol(source, symbol);
      const normalizedInterval = normalizeInterval(source, interval);
      const candles = await adapter.getCandles(mapped, normalizedInterval, start, end);
      console.log(`Successfully fetched ${candles.length} candles from ${source}`);
      return { data_source: source, candles };
    } catch (err) {
      console.log(`Failed to fetch from ${source}: ${err.message}`);
      lastError = err;
      // Only retry on rate limit (429) or server errors (5xx)
      if (err instanceof HttpError && [429, 500, 502, 503, 504].includes(err.status)) {
        console.log(`Retrying due to ${err.status} error from ${source}`);
        continue;
      }
      // For non-HTTP errors or 4xx client errors (except 429), don't retry
      console.log(`Not retrying ${source} due to non-retryable error`);
    }
  }
  throw lastError || new Error('All data sources failed');
}

export { getCandles, mapSymbol };