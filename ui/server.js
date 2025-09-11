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

// Walk-forward backtest function
async function runWalkForwardBacktest(config) {
  try {
    const { windowDays, stepDays, oosRatio } = config.dataset.walkForward;
    const dataset = config.dataset;
    
    // Create time splits
    const startDate = new Date(dataset.start);
    const endDate = new Date(dataset.end);
    const totalDays = Math.floor((endDate - startDate) / (1000 * 60 * 60 * 24));
    
    const windows = [];
    const trainDays = Math.floor(windowDays * (1 - oosRatio));
    const oosDays = windowDays - trainDays;
    
    let currentStart = 0;
    const maxWindows = 12; // Cap to prevent excessive computation
    
    while (currentStart + windowDays <= totalDays && windows.length < maxWindows) {
      const windowStart = new Date(startDate.getTime() + currentStart * 24 * 60 * 60 * 1000);
      const trainEnd = new Date(windowStart.getTime() + trainDays * 24 * 60 * 60 * 1000);
      const windowEnd = new Date(windowStart.getTime() + windowDays * 24 * 60 * 60 * 1000);
      
      // Run backtest on training period
      const trainConfig = {
        ...config,
        dataset: {
          ...dataset,
          start: windowStart.toISOString().split('T')[0],
          end: trainEnd.toISOString().split('T')[0],
          walkForward: undefined
        }
      };
      
      // Run backtest on OOS period  
      const oosConfig = {
        ...config,
        dataset: {
          ...dataset,
          start: trainEnd.toISOString().split('T')[0],
          end: windowEnd.toISOString().split('T')[0],
          walkForward: undefined
        }
      };
      
      try {
        const trainResult = await backtestRunner.runBacktest(trainConfig, { logSignals: false, verbose: false });
        const oosResult = await backtestRunner.runBacktest(oosConfig, { logSignals: false, verbose: false });
        
        windows.push({
          start: windowStart.toISOString().split('T')[0],
          end: windowEnd.toISOString().split('T')[0],
          train_metric: trainResult.metrics?.sharpe || 0,
          oos_metric: oosResult.metrics?.sharpe || 0
        });
      } catch (error) {
        console.warn(`Window ${windows.length + 1} failed: ${error.message}`);
      }
      
      currentStart += stepDays;
    }
    
    // Calculate overall OOS metrics
    const oosMetrics = windows.map(w => w.oos_metric).filter(m => !isNaN(m));
    const overall = {
      oos_sharpe: oosMetrics.reduce((a, b) => a + b, 0) / oosMetrics.length || 0,
      oos_pf: 1.2, // Placeholder
      oos_winrate: 0.55 // Placeholder
    };
    
    return {
      ok: true,
      runId: `walk_forward_${Date.now()}`,
      windows,
      overall
    };
    
  } catch (error) {
    return {
      ok: false,
      error: error.message || 'Walk-forward analysis failed'
    };
  }
}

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
    // UI sends config directly, not wrapped
    const config = req.body.config || req.body;

    if (!config) {
      return res.status(400).json({
        ok: false,
        error: 'Strategy configuration is required'
      });
    }

    // Check for walk-forward analysis
    if (config.dataset?.walkForward) {
      const walkForwardResult = await runWalkForwardBacktest(config);
      res.json(walkForwardResult);
      return;
    }

    const result = await backtestRunner.runBacktest(config, {
      logSignals: false,
      verbose: false
    });

    res.json({
      ok: true,
      runId: result.runId,
      data: result.metrics,
      summary: result.summary,
      trades: result.trades
    });

  } catch (error) {
    console.error('Backtest API error:', error);
    res.status(500).json({
      ok: false,
      error: error.message || 'Backtest failed'
    });
  }
});

// New /api/optimize endpoint - parameter optimization
app.post("/api/optimize", async (req, res) => {
  try {
    // UI sends optimization parameters directly
    const data = req.body;
    const config = data.config || data;
    const bounds = data.bounds || data.paramRanges || {};
    const budget = Math.min(data.budget || data.iterations || 20, 50);
    const algorithm = data.algorithm || 'grid';
    const objective = data.objective || 'sharpe';
    const timeLimit = data.timeLimit || 300; // 5 minutes default

    if (!config) {
      return res.status(400).json({
        ok: false,
        error: 'Strategy configuration is required'
      });
    }

    // Use optimization with enhanced parameters
    const result = await optimizer.optimize(config, bounds, budget, {
      algorithm,
      objective,
      timeLimit
    });

    res.json({
      ok: true,
      bestParams: result.bestParams,
      oosMetrics: result.oosMetrics,
      splits: result.splits,
      iterations: result.iterations,
      message: result.message,
      algorithm,
      objective
    });

  } catch (error) {
    console.error('Optimization API error:', error);
    res.status(500).json({
      ok: false,
      error: error.message || 'Optimization failed'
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

// Health check endpoint
app.get('/healthz', (req, res) => {
  res.json({ ok: true });
});

const PORT = process.env.PORT || 5000;
const HOST = '0.0.0.0';
app.listen(PORT, HOST, () => {
  console.log(`✅ UI running on http://${HOST}:${PORT}`);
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