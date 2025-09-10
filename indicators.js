// Minimal SOL Backtester — real candles from Binance, simple fills (market at close)
// Outputs: trades.csv + console summary. Works on Node 16+ (uses node-fetch).

import fs from "fs";
import fetch from "node-fetch";

// ===================== CONFIG =====================
const SYMBOL   = "SOLUSDT";              // Binance spot pair
const INTERVAL = "1m";                   // 1m, 5m, 15m, 1h, 4h, 1d...
// Date range (ISO). Keep it reasonable (API caps 1000 bars per call; this code auto-loops)
const START    = "2024-06-01T00:00:00Z"; // inclusive
const END      = "2024-09-01T00:00:00Z"; // exclusive

// Strategy params
const FAST_EMA = 8;
const SLOW_EMA = 34;
const RSI_LEN  = 14;
const RSI_LONG = 25;                     // enter long if RSI <= this and fastEMA > slowEMA

// Backtest starting balance
const START_BALANCE = 1000;              // USD

// Costs — keep 0 for now (we can add realism later)
const FEE_RATE = 0.0;                    // 0.001 = 0.1% per side
const SLIPPAGE = 0.0;                    // 0.0005 = 0.05%

// Output
const TRADES_CSV = "trades.csv";

// ===================== DATA FETCH =====================
async function fetchKlines(symbol, interval, startISO, endISO) {
  const startMs = Date.parse(startISO);
  const endMs   = Date.parse(endISO);
  const limit   = 1000; // max per request

  let from = startMs;
  const rows = [];

  while (from < endMs) {
    const url = new URL("https://api.binance.com/api/v3/klines");
    url.searchParams.set("symbol", symbol);
    url.searchParams.set("interval", interval);
    url.searchParams.set("limit", String(limit));
    url.searchParams.set("startTime", String(from));
    url.searchParams.set("endTime", String(endMs));

    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
    const arr = await res.json();

    if (!Array.isArray(arr) || arr.length === 0) break;

    for (const k of arr) {
      // [ openTime, open, high, low, close, volume, closeTime, ... ]
      rows.push({
        ts: Number(k[0]),
        open: Number(k[1]),
        high: Number(k[2]),
        low:  Number(k[3]),
        close:Number(k[4]),
        vol:  Number(k[5]),
        closeTs: Number(k[6]),
      });
    }

    // advance to the next chunk: last closeTime + 1 ms
    const lastClose = arr[arr.length - 1][6];
    const nextFrom = Number(lastClose) + 1;
    if (nextFrom <= from) break;
    from = nextFrom;

    // small pause to be polite (avoid rate limiting)
    await new Promise(r => setTimeout(r, 120));
  }

  // Dedup + sort
  const byTs = new Map(rows.map(r => [r.ts, r]));
  const out = Array.from(byTs.values()).sort((a,b)=>a.ts - b.ts);
  return out;
}

// ===================== INDICATORS =====================
function ema(series, length) {
  const out = new Array(series.length).fill(NaN);
  if (length <= 1) return series.slice();
  if (series.length < length) return out;

  const k = 2 / (length + 1);

  // seed with simple average
  let sum = 0;
  for (let i = 0; i < length; i++) sum += series[i];
  let prev = sum / length;
  out[length - 1] = prev;

  // continue EMA
  for (let i = length; i < series.length; i++) {
    const x = series[i];
    prev = x * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}

function rsi(series, length) {
  const n = series.length;
  const out = new Array(n).fill(NaN);
  if (n < length + 1) return out;

  let gains = 0, losses = 0;
  for (let i = 1; i <= length; i++) {
    const change = series[i] - series[i - 1];
    gains  += Math.max(0, change);
    losses += Math.max(0, -change);
  }
  let avgGain = gains / length;
  let avgLoss = losses / length;
  let rs = avgLoss === 0 ? Infinity : avgGain / avgLoss;
  out[length] = 100 - (100 / (1 + rs));

  for (let i = length + 1; i < n; i++) {
    const change = series[i] - series[i - 1];
    const gain = Math.max(0, change);
    const loss = Math.max(0, -change);
    avgGain = (avgGain * (length - 1) + gain) / length;
    avgLoss = (avgLoss * (length - 1) + loss) / length;
    rs = avgLoss === 0 ? Infinity : avgGain / Math.max(1e-12, avgLoss);
    out[i] = 100 - (100 / (1 + rs));
  }
  return out;
}

// ===================== METRICS =====================
function computeDrawdown(equity) {
  let peak = -Infinity;
  let maxDD = 0;
  for (const v of equity) {
    peak = Math.max(peak, v);
    maxDD = Math.max(maxDD, peak > 0 ? (peak - v) / peak : 0);
  }
  return maxDD; // fraction
}

function summarize(trades, equity) {
  const buys  = trades.filter(t => t.side === "BUY");
  const sells = trades.filter(t => t.side === "SELL");
  const roundTrips = Math.min(buys.length, sells.length);

  let wins = 0, gross = 0;
  for (let i = 0; i < roundTrips; i++) {
    const pnl = sells[i].cashAfter - buys[i].cashBefore;
    gross += pnl;
    if (pnl > 0) wins++;
  }
  const losses = roundTrips - wins;
  const finalEquity = equity.length ? equity[equity.length - 1] : START_BALANCE;
  const maxDD = computeDrawdown(equity);

  return {
    trades: roundTrips,
    wins,
    losses,
    winRate: roundTrips ? (wins / roundTrips) * 100 : 0,
    grossPnl: gross,
    finalEquity,
    maxDrawdownPct: maxDD * 100
  };
}

// ===================== BACKTEST =====================
async function run() {
  console.log(`Downloading ${SYMBOL} ${INTERVAL} from ${START} to ${END} ...`);
  const klines = await fetchKlines(SYMBOL, INTERVAL, START, END);
  if (klines.length === 0) {
    console.error("No data returned. Check symbol/interval/date range.");
    process.exit(1);
  }
  const close = klines.map(k => k.close);

  const emaFast = ema(close, FAST_EMA);
  const emaSlow = ema(close, SLOW_EMA);
  const rsiVal  = rsi(close, RSI_LEN);

  // state
  let cash = START_BALANCE;   // USD
  let pos = 0;                // units of SOL
  const trades = [];
  const equity = [];

  for (let i = 0; i < klines.length; i++) {
    const k = klines[i];
    const c  = k.close;

    const ef = emaFast[i];
    const es = emaSlow[i];
    const r  = rsiVal[i];

    // skip until indicators ready
    if (!Number.isFinite(ef) || !Number.isFinite(es) || !Number.isFinite(r)) {
      equity.push(cash + pos * c);
      continue;
    }

    // ENTRY: fast EMA > slow EMA AND RSI <= threshold
    if (pos === 0 && ef > es && r <= RSI_LONG) {
      const buyPx = c * (1 + SLIPPAGE);
      if (buyPx > 0 && cash > 0) {
        const fee = cash * FEE_RATE;
        const spend = cash - fee;
        const units = spend / buyPx;

        trades.push({
          time: new Date(k.ts).toISOString(),
          side: "BUY",
          price: buyPx,
          qty: units,
          cashBefore: cash,
          cashAfter: 0
        });

        pos = units;
        cash = 0;
      }
    }

    // EXIT: fast EMA < slow EMA
    else if (pos > 0 && ef < es) {
      const sellPx = c * (1 - SLIPPAGE);
      const gross = pos * sellPx;
      const fee = gross * FEE_RATE;
      const proceeds = gross - fee;

      trades.push({
        time: new Date(k.ts).toISOString(),
        side: "SELL",
        price: sellPx,
        qty: pos,
        cashBefore: 0,
        cashAfter: proceeds
      });

      cash = proceeds;
      pos = 0;
    }

    equity.push(cash + pos * c);
  }

  // close any open position at last close
  const last = klines[klines.length - 1];
  if (pos > 0) {
    const sellPx = last.close * (1 - SLIPPAGE);
    const gross = pos * sellPx;
    const fee = gross * FEE_RATE;
    const proceeds = gross - fee;

    trades.push({
      time: new Date(last.ts).toISOString(),
      side: "SELL",
      price: sellPx,
      qty: pos,
      cashBefore: 0,
      cashAfter: proceeds
    });

    cash = proceeds;
    pos = 0;
    equity[equity.length - 1] = cash;
  }

  // write CSV
  const lines = ["time,side,price,qty,cash_before,cash_after"];
  for (const t of trades) {
    lines.push(`${t.time},${t.side},${t.price},${t.qty},${t.cashBefore ?? ""},${t.cashAfter ?? ""}`);
  }
  fs.writeFileSync(TRADES_CSV, lines.join("\n"), "utf8");

  // summary
  const summary = summarize(trades, equity);
  console.log("\n=== SUMMARY ===");
  console.log(`Trades        : ${summary.trades}`);
  console.log(`Win rate      : ${summary.winRate.toFixed(1)}%`);
  console.log(`Gross PnL     : ${summary.grossPnl.toFixed(2)} USD`);
  console.log(`Final equity  : ${summary.finalEquity.toFixed(2)} USD`);
  console.log(`Max drawdown  : ${summary.maxDrawdownPct.toFixed(2)}%`);
  console.log(`Saved trade log -> ${TRADES_CSV}`);
}

run().catch(err => { console.error(err); process.exit(1); });
