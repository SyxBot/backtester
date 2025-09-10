// ui/server.js — serves a small UI and runs backtests on POST /run
import path from "path";
import express from "express";
import { fileURLToPath } from "url";
import { fetchOHLC } from "../data/sources.js";
import { runBacktest } from "../engine/backtester.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, "public"))); // serves index.html

app.post("/run", async (req, res) => {
  try {
    const {
      source, symbol, interval, start, end,
      fastEma, slowEma, rsiLen, rsiLong,
      balance, fee, slip, n8n
    } = req.body;

    // Build ISO dates
    const START_ISO = new Date(`${start}T00:00:00Z`).toISOString();
    const END_ISO   = new Date(`${end}T00:00:00Z`).toISOString();

    // Fetch candles
    const candles = await fetchOHLC({
      source,
      symbol,
      interval,
      startISO: START_ISO,
      endISO: END_ISO
    });

    // Dynamic import strategy (fixed to ema_rsi here, but you can make it selectable)
    const strategy = await import("../strategies/ema_rsi.js");

    // Run engine with UI params
    const result = await runBacktest({
      candles,
      strategy,
      config: {
        startBalance: Number(balance),
        feeRate: Number(fee),
        slippage: Number(slip),
        symbol,
        timeframe: String(interval),
        csvPath: "trades.csv",
        webhookUrl: n8n || "",
        logSignals: false, // less noisy for UI
        strategyCfg: {
          fastEma: Number(fastEma),
          slowEma: Number(slowEma),
          rsiLen: Number(rsiLen),
          rsiLong: Number(rsiLong)
        },
        verbose: false
      }
    });

    res.json({ ok: true, ...result });
  } catch (e) {
    console.error(e);
    res.status(500).json({ ok: false, error: e.message || String(e) });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`UI running on http://localhost:${PORT}`);
});
