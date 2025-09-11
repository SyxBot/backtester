// engine/backtester.js — core loop, fills, CSV, webhook, returns results for UI
import fs from "fs";
import fetch from "node-fetch";
import { RiskManager } from "./risk.js";

export async function runBacktest({ candles, strategy, config }) {
  const {
    startBalance = 10000,
    feeRate = 0.0,
    slippage = 0.0,
    symbol = "SOLUSDT",
    timeframe = "1h",
    webhookUrl = "",
    webhookUser = "",
    webhookPass = "",
    csvPath = "trades.csv",
    logSignals = true,
    strategyCfg = {},
    verbose = true               // UI can set false to reduce console noise
  } = config;

  if (!candles?.length) throw new Error("No candles provided");

  // Initialize risk manager
  const riskMgr = new RiskManager(config);

  let cash = startBalance;
  let pos = 0;
  let entryCashBefore = 0;
  let tradeId = 0;

  const equity = [];
  const trades = [];
  const csvLines = ["time,side,price,qty,cash_before,cash_after,pnl,balance_after,equity_after"];

  let peak = startBalance;
  let maxDDPct = 0;

  if (typeof strategy.init === "function") {
    await strategy.init(strategyCfg);
  }

  const authHeader = webhookUser
    ? { Authorization: "Basic " + Buffer.from(`${webhookUser}:${webhookPass}`).toString("base64") }
    : {};

  async function postWebhook(payload) {
    if (!webhookUrl) return;
    try {
      const res = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeader },
        body: JSON.stringify(payload)
      });
      if (!res.ok && verbose) {
        const t = await res.text();
        console.error("Webhook error:", res.status, t);
      }
    } catch (e) {
      if (verbose) console.error("Webhook exception:", e.message);
    }
  }

  for (let i = 0; i < candles.length; i++) {
    const bar = candles[i];
    const ctx = { i, bar, candles, state: { cash, pos, equity, tradeId } };
    const extra = typeof strategy.indicators === "function" ? strategy.indicators(ctx) : null;

    const eq = cash + pos * bar.close;
    equity.push(eq);
    peak = Math.max(peak, eq);
    maxDDPct = Math.max(maxDDPct, peak > 0 ? (peak - eq) / peak * 100 : 0);

    const sigObj = await strategy.onBar(ctx) || {};
    const signal = sigObj.signal || "HOLD";

    if (verbose && logSignals && signal === "BUY") {
      const bits = [
        `Potential entry: ${new Date(bar.ts).toISOString()}`,
        `Price: ${bar.close.toFixed(4)}`
      ];
      if (extra?.fastEma !== undefined) bits.push(`Fast EMA: ${extra.fastEma.toFixed(4)}`);
      if (extra?.slowEma !== undefined) bits.push(`Slow EMA: ${extra.slowEma.toFixed(4)}`);
      if (extra?.rsi !== undefined)      bits.push(`RSI: ${extra.rsi.toFixed(2)}`);
      console.log(bits.join(" | "));
    }

    // ENTRY
    if (signal === "BUY" && pos === 0) {
      const buyPx = bar.close * (1 + slippage);
      if (buyPx > 0 && cash > 0) {
        const fee = cash * feeRate;
        const spend = cash - fee;
        const units = spend / buyPx;

        tradeId += 1;
        const t = {
          time: new Date(bar.ts).toISOString(),
          side: "BUY",
          price: buyPx,
          qty: units,
          cashBefore: cash,
          cashAfter: 0,
          pnl: null,
          balanceAfter: 0,
          equityAfter: eq,
          trade_id: tradeId
        };

        csvLines.push(`${t.time},${t.side},${t.price},${t.qty},${t.cashBefore},,${""},${t.balanceAfter},${t.equityAfter}`);
        await postWebhook({
          type: "trade_log", symbol, timeframe,
          side: "BUY", price: t.price, qty: t.qty, ts: bar.ts,
          trade_id: t.trade_id, pnl: null,
          balance_after: t.balanceAfter,
          equity_after: t.equityAfter,
          max_drawdown_pct: Number(maxDDPct.toFixed(2)),
          indicators: extra || undefined
        });

        pos = units;
        entryCashBefore = cash;
        cash = 0;
        trades.push(t);

        if (verbose) {
          console.log(`ENTER LONG: ${t.time} | Price: ${t.price.toFixed(4)} | Qty: ${t.qty.toFixed(6)} | Cash: 0.00`);
        }
      }
    }

    // EXIT
    if (signal === "SELL" && pos > 0) {
      const sellPx = bar.close * (1 - slippage);
      const gross = pos * sellPx;
      const fee = gross * feeRate;
      const proceeds = gross - fee;
      const pnl = proceeds - entryCashBefore;

      cash = proceeds;
      const eqAfter = cash;

      const t = {
        time: new Date(bar.ts).toISOString(),
        side: "SELL",
        price: sellPx,
        qty: pos,
        cashBefore: 0,
        cashAfter: proceeds,
        pnl,
        balanceAfter: cash,
        equityAfter: eqAfter,
        trade_id: tradeId
      };

      csvLines.push(`${t.time},${t.side},${t.price},${t.qty},,${t.cashAfter},${t.pnl},${t.balanceAfter},${t.equityAfter}`);
      await postWebhook({
        type: "trade_log", symbol, timeframe,
        side: "SELL", price: t.price, qty: t.qty, ts: bar.ts,
        trade_id: t.trade_id, pnl: Number(t.pnl.toFixed(2)),
        balance_after: Number(t.balanceAfter.toFixed(2)),
        equity_after: Number(t.equityAfter.toFixed(2)),
        max_drawdown_pct: Number(maxDDPct.toFixed(2)),
        indicators: extra || undefined
      });

      pos = 0;
      entryCashBefore = 0;
      trades.push(t);

      if (verbose) {
        console.log(`EXIT LONG: ${t.time} | Price: ${t.price.toFixed(4)} | PnL: ${pnl.toFixed(2)} | Cash: ${cash.toFixed(2)}`);
      }
    }
  }

  // Force exit at last bar if needed
  const last = candles[candles.length - 1];
  if (pos > 0) {
    const sellPx = last.close * (1 - slippage);
    const gross = pos * sellPx;
    const fee = gross * feeRate;
    const proceeds = gross - fee;
    const pnl = proceeds - entryCashBefore;
    cash = proceeds;

    const t = {
      time: new Date(last.ts).toISOString(),
      side: "SELL",
      price: sellPx,
      qty: pos,
      cashBefore: 0,
      cashAfter: proceeds,
      pnl,
      balanceAfter: cash,
      equityAfter: cash,
      trade_id: tradeId
    };

    csvLines.push(`${t.time},${t.side},${t.price},${t.qty},,${t.cashAfter},${t.pnl},${t.balanceAfter},${t.equityAfter}`);
    await postWebhook({
      type: "trade_log", symbol, timeframe,
      side: "SELL", price: t.price, qty: t.qty, ts: last.ts,
      trade_id: t.trade_id,
      pnl: Number(t.pnl.toFixed(2)),
      balance_after: Number(t.balanceAfter.toFixed(2)),
      equity_after: Number(t.equityAfter.toFixed(2)),
      max_drawdown_pct: Number(maxDDPct.toFixed(2))
    });

    pos = 0;
  }

  // Write CSV
  fs.writeFileSync(csvPath, csvLines.join("\n"), "utf8");

  // Build summary
  const finalEquity = cash;
  const sells = trades.filter(t => t.side === "SELL");
  const buys  = trades.filter(t => t.side === "BUY");
  const roundTrips = Math.min(buys.length, sells.length);

  let wins = 0, gross = 0;
  for (const t of sells) {
    gross += t.pnl;
    if (t.pnl > 0) wins++;
  }
  const losses = roundTrips - wins;
  const winRate = roundTrips ? (wins / roundTrips) * 100 : 0;

  const summary = {
    symbol, timeframe,
    trades: roundTrips,
    wins, losses, winRate,
    startBalance,
    finalEquity,
    grossPnl: gross,
    maxDrawdownPct: maxDDPct
  };

  if (verbose) {
    console.log("\n============================================================");
    console.log("BACKTEST RESULTS SUMMARY");
    console.log("============================================================");
    console.log(`Symbol: ${symbol} | Interval: ${timeframe}`);
    console.log(`Trades: ${roundTrips} | Wins: ${wins} | Losses: ${losses} | Win rate: ${winRate.toFixed(2)}%`);
    console.log(`Start: $${startBalance.toFixed(2)} | Final: $${finalEquity.toFixed(2)} | Gross PnL: $${gross.toFixed(2)}`);
    console.log(`Max Drawdown: ${maxDrawdownPct.toFixed(2)}%`);
    console.log("============================================================");
    console.log(`Trade history saved to ${csvPath}`);
  }

  // Return for UI
  return { summary, trades, equity, csvPath: csvPath };
}
