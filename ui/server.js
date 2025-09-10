// ui/server.js — serves a small UI and runs backtests on POST /run
import path from "path";
import express from "express";
import { fileURLToPath } from "url";
import { fetchOHLC } from "../data/sources.js";
import { runBacktest } from "../engine/backtester.js";

// Import new API routes
import templatesRouter from "../src/server/routes/templates.js";
import indicatorsRouter from "../src/server/routes/indicators.js";
import strategyRouter from "../src/server/routes/strategy.js";
import backtestRunner from "../src/backtester/run.js";
import optimizer from "../src/opt/search.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '10mb' })); // Increase limit for file uploads
app.use(express.static(path.join(__dirname, "public"))); // serves index.html

// Mount API routes
app.use('/api/templates', templatesRouter);
app.use('/api/indicators', indicatorsRouter);
app.use('/api/strategy', strategyRouter);

// Original /run endpoint for backward compatibility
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

// New /api/backtest endpoint - enhanced backtest with strategy configs
app.post("/api/backtest", async (req, res) => {
  try {
    const { config } = req.body;

    if (!config) {
      return res.status(400).json({
        success: false,
        error: 'Strategy configuration is required'
      });
    }

    const result = await backtestRunner.runBacktest(config, {
      logSignals: false,
      verbose: false
    });

    res.json({
      success: true,
      runId: result.runId,
      metricsSummary: result.metrics,
      summary: result.summary,
      trades: result.trades,
      artifacts: result.artifacts
    });

  } catch (error) {
    console.error('Backtest API error:', error);
    res.status(500).json({
      success: false,
      error: 'Backtest failed',
      message: error.message
    });
  }
});

// New /api/optimize endpoint - parameter optimization
app.post("/api/optimize", async (req, res) => {
  try {
    const { config, train, test, options = {} } = req.body;

    if (!config || !train || !test) {
      return res.status(400).json({
        success: false,
        error: 'Configuration, train period, and test period are required'
      });
    }

    // Validate periods
    if (!train.start || !train.end || !test.start || !test.end) {
      return res.status(400).json({
        success: false,
        error: 'Train and test periods must have start and end dates'
      });
    }

    const result = await optimizer.optimize(config, train, test, {
      method: options.method || 'random',
      iterations: Math.min(options.iterations || 20, 50), // Cap at 50
      objective: options.objective || 'sharpe_ratio',
      paramRanges: options.paramRanges || {}
    });

    if (!result.success) {
      return res.status(500).json(result);
    }

    res.json({
      success: true,
      bestParams: result.bestParams,
      oosMetrics: result.oosMetrics,
      runId: result.testRunId,
      summary: result.summary,
      optimization: {
        method: result.method,
        iterations: result.iterations,
        objective: result.objective
      }
    });

  } catch (error) {
    console.error('Optimization API error:', error);
    res.status(500).json({
      success: false,
      error: 'Optimization failed',
      message: error.message
    });
  }
});

// Get backtest run history
app.get("/api/runs", async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 10;
    const history = await backtestRunner.getRunHistory(limit);
    
    res.json({
      success: true,
      data: history,
      count: history.length
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve run history',
      message: error.message
    });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`UI running on http://localhost:${PORT}`);
  console.log('Available API endpoints:');
  console.log('  POST /run - Legacy backtest endpoint');
  console.log('  GET /api/templates - Strategy templates');
  console.log('  GET /api/indicators - Available indicators');
  console.log('  POST /api/indicators/import - Import custom indicators');
  console.log('  POST /api/strategy/validate - Validate strategy');
  console.log('  POST /api/strategy/save - Save strategy');
  console.log('  GET /api/strategy/list - List saved strategies');
  console.log('  POST /api/backtest - Enhanced backtest');
  console.log('  POST /api/optimize - Parameter optimization');
  console.log('  GET /api/runs - Backtest run history');
});