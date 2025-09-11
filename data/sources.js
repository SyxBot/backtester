// data/sources.js — pluggable OHLC fetchers (return [{ts, open, high, low, close, volume}])
import fetch from "node-fetch";
import { getCandles } from '../server/services/datasources/index.js';

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// Kraken OHLC: /0/public/OHLC?pair=SOLUSD&interval=60&since=ts
export async function fetchKrakenOHLC({ symbol = "SOLUSD", intervalMin = 60, startISO, endISO }) {
  const startSec = Math.floor(Date.parse(startISO) / 1000);
  const endSec   = Math.floor(Date.parse(endISO)   / 1000);

  console.log(`${startISO.slice(0,10)} to ${endISO.slice(0,10)}`);
  console.log(`Fetching Kraken from ${new Date(startSec*1000).toISOString()}`);

  let since = startSec - 1;
  const rows = [];

  while (true) {
    const url = new URL("https://api.kraken.com/0/public/OHLC");
    url.searchParams.set("pair", symbol);
    url.searchParams.set("interval", String(intervalMin));
    url.searchParams.set("since", String(since));

    const res = await fetch(url);
    if (!res.ok) throw new Error(`Kraken HTTP ${res.status} ${res.statusText}`);
    const data = await res.json();
    if (data.error?.length) throw new Error(`Kraken error: ${data.error.join(", ")}`);

    const key = Object.keys(data.result).find(k => k !== "last");
    const arr = key ? data.result[key] : [];
    const last = data.result.last;

    for (const r of arr) {
      const ts = Number(r[0]) * 1000;
      const [ , o, h, l, c, , v ] = r.map(Number);
      if (ts/1000 >= startSec && ts/1000 < endSec) {
        rows.push({ ts, open:o, high:h, low:l, close:c, volume:v });
      }
    }

    if (!last || last <= since) break;
    since = last;
    if (since >= endSec) break;
    await sleep(150);
  }

  const map = new Map(rows.map(r => [r.ts, r]));
  const out = Array.from(map.values()).sort((a,b)=>a.ts-b.ts);
  console.log(`Fetched ${out.length} candles from Kraken`);
  return out;
}

// Binance OHLC: /api/v3/klines?symbol=SOLUSDT&interval=1h&startTime=ms&endTime=ms&limit=1000
export async function fetchBinanceOHLC({ symbol = "SOLUSDT", interval = "1h", startISO, endISO }) {
  const startMs = Date.parse(startISO);
  const endMs   = Date.parse(endISO);
  const limit   = 1000;
  const rows = [];

  console.log(`${startISO.slice(0,10)} to ${endISO.slice(0,10)}`);
  console.log(`Fetching Binance from ${new Date(startMs).toISOString()}`);

  let from = startMs;
  while (from < endMs) {
    const url = new URL("https://api.binance.com/api/v3/klines");
    url.searchParams.set("symbol", symbol);
    url.searchParams.set("interval", interval);
    url.searchParams.set("limit", String(limit));
    url.searchParams.set("startTime", String(from));
    url.searchParams.set("endTime", String(endMs));

    const res = await fetch(url);
    if (!res.ok) throw new Error(`Binance HTTP ${res.status} ${res.statusText}`);
    const arr = await res.json();
    if (!Array.isArray(arr) || arr.length === 0) break;

    for (const k of arr) {
      rows.push({
        ts: Number(k[0]),
        open: Number(k[1]),
        high: Number(k[2]),
        low:  Number(k[3]),
        close:Number(k[4]),
        volume:Number(k[5])
      });
    }
    const lastClose = arr[arr.length - 1][6];
    const nextFrom  = Number(lastClose) + 1;
    if (nextFrom <= from) break;
    from = nextFrom;
    await sleep(120);
  }

  const map = new Map(rows.map(r => [r.ts, r]));
  const out = Array.from(map.values()).sort((a,b)=>a.ts-b.ts);
  console.log(`Fetched ${out.length} candles from Binance`);
  return out;
}

// Adapter: pick source based on config with multi-exchange fallback
export async function fetchOHLC({ source, symbol, interval, startISO, endISO }) {
  // normalize interval to adapter format
  let intv = typeof interval === 'number'
    ? (interval % 60 === 0 && interval >= 60 ? `${interval/60}h` : `${interval}m`)
    : String(interval);
  
  // normalize symbols to UI format (BASE/QUOTE) when possible
  const toUiSymbol = (s) => s.includes('/') ? s : (s.match(/^([A-Z]+)(USDT|USD|USDC|EUR|BTC)$/i) ? `${RegExp.$1.toUpperCase()}/${RegExp.$2.toUpperCase()}` : s);
  const uiSymbol = toUiSymbol(symbol);
  
  const start = Date.parse(startISO);
  const end = Date.parse(endISO);
  
  try {
    const { data_source, candles } = await getCandles(source, uiSymbol, intv, start, end);
    console.log(`✅ Fetched ${candles.length} candles from ${data_source} (fallback system)`);
    return candles.map(c => ({ ts: c.t, open: c.o, high: c.h, low: c.l, close: c.c, volume: c.v }))
                  .sort((a,b) => a.ts - b.ts);
  } catch (error) {
    console.error('❌ Multi-exchange fallback failed:', error.message);
    throw error;
  }
}