// Walk-forward time-series optimization with anti-overfitting constraints
import { runBacktest } from '../../engine/backtester.js';
import { fetchOHLC } from '../../data/sources.js';

export function timeSeriesSplits({start, end, trainLen, valLen, step}) {
  const startDate = new Date(start);
  const endDate = new Date(end);
  const totalDays = Math.floor((endDate - startDate) / (1000 * 60 * 60 * 24));
  
  // Anti-overfitting constraint: training must be at least 3x validation
  if (trainLen < valLen * 3) {
    throw new Error('Training length must be at least 3× validation length to prevent overfitting');
  }
  
  if (totalDays < trainLen + valLen) {
    throw new Error('Insufficient data: need at least trainLen + valLen days');
  }

  const splits = [];
  let currentStart = 0;
  
  while (currentStart + trainLen + valLen <= totalDays) {
    const trainStart = new Date(startDate.getTime() + currentStart * 24 * 60 * 60 * 1000);
    const trainEnd = new Date(trainStart.getTime() + trainLen * 24 * 60 * 60 * 1000);
    const valEnd = new Date(trainEnd.getTime() + valLen * 24 * 60 * 60 * 1000);
    
    splits.push({
      train: {
        start: trainStart.toISOString().split('T')[0],
        end: trainEnd.toISOString().split('T')[0]
      },
      validate: {
        start: trainEnd.toISOString().split('T')[0],
        end: valEnd.toISOString().split('T')[0]
      }
    });
    
    currentStart += step;
  }
  
  // Minimum splits constraint for robust optimization
  if (splits.length < 3) {
    throw new Error(`Insufficient data for walk-forward: need at least 3 splits, got ${splits.length}`);
  }
  
  return splits;
}

export async function walkForwardOptimize(config, bounds, budget = 20) {
  // Extract dataset configuration or use defaults (ensure sufficient window)
  const dataset = config.dataset || {
    source: 'kraken',
    symbol: 'SOLUSD',
    interval: '60',
    start: '2025-07-15',  // Extended window to ensure 30+ days
    end: '2025-09-01'
  };
  
  // Conservative defaults per anti-overfitting constraints
  const trainLen = 21; // 3 weeks minimum
  const valLen = 7;    // 1 week minimum  
  const minSplits = 3; // Minimum for robust optimization
  
  const splits = timeSeriesSplits({
    start: dataset.start,
    end: dataset.end,
    trainLen,
    valLen,
    step: valLen
  });
  
  if (splits.length < minSplits) {
    throw new Error(`Insufficient data: need ${minSplits} splits, got ${splits.length}`);
  }
  
  const results = [];
  let bestParams = null;
  let bestScore = -Infinity;
  
  // Generate parameter combinations from bounds
  const paramCombos = generateParamCombinations(bounds, Math.min(budget, 50));
  
  for (let i = 0; i < Math.min(paramCombos.length, budget); i++) {
    const params = paramCombos[i];
    let totalTrainScore = 0;
    let totalValScore = 0;
    let validSplits = 0;
    
    for (const split of splits) {
      try {
        // Train on train period only (no data leakage)
        const trainScore = await evaluateParams(config, params, split.train, dataset);
        totalTrainScore += trainScore;
        
        // Validate on validation period  
        const valScore = await evaluateParams(config, params, split.validate, dataset);
        totalValScore += valScore;
        
        validSplits++;
      } catch (error) {
        console.warn(`Split evaluation failed: ${error.message}`);
      }
    }
    
    if (validSplits > 0) {
      const avgTrainScore = totalTrainScore / validSplits;
      const avgValScore = totalValScore / validSplits;
      
      results.push({
        params,
        trainScore: avgTrainScore,
        valScore: avgValScore,
        splits: validSplits
      });
      
      // Best by train score only (no leakage)
      if (avgTrainScore > bestScore) {
        bestScore = avgTrainScore;
        bestParams = params;
      }
    }
  }
  
  // Get out-of-sample metrics for best parameters
  const bestResult = results.find(r => JSON.stringify(r.params) === JSON.stringify(bestParams));
  
  return {
    bestParams,
    oosMetrics: {
      sharpe: bestResult?.valScore || 0,
      trainScore: bestScore,
      splits: bestResult?.splits || 0
    },
    splits: splits.length,
    iterations: results.length,
    message: `Walk-forward optimization completed: ${splits.length} time splits, ${results.length} parameter combinations tested`
  };
}

function generateParamCombinations(bounds, maxCombos) {
  const keys = Object.keys(bounds);
  const combinations = [];
  
  // Simple grid generation
  for (let i = 0; i < maxCombos; i++) {
    const combo = {};
    for (const key of keys) {
      const range = bounds[key];
      if (Array.isArray(range)) {
        combo[key] = range[Math.floor(Math.random() * range.length)];
      } else if (range.min !== undefined && range.max !== undefined) {
        combo[key] = Math.random() * (range.max - range.min) + range.min;
        if (range.type === 'int') combo[key] = Math.round(combo[key]);
      }
    }
    combinations.push(combo);
  }
  
  return combinations;
}

async function evaluateParams(config, params, period, dataset) {
  try {
    // Fetch market data for this period
    const candles = await fetchOHLC({
      source: dataset.source,
      symbol: dataset.symbol,
      interval: dataset.interval,
      startISO: new Date(`${period.start}T00:00:00Z`).toISOString(),
      endISO: new Date(`${period.end}T00:00:00Z`).toISOString()
    });
    
    if (candles.length < 30) {
      throw new Error('Insufficient data for evaluation');
    }
    
    // Import strategy dynamically
    const strategy = await import('../../strategies/ema_rsi.js');
    
    // Run backtest with these parameters
    const result = await runBacktest({
      candles,
      strategy,
      config: {
        startBalance: 10000,
        feeRate: 0.001,
        slippage: 0.0005,
        symbol: dataset.symbol,
        timeframe: dataset.interval,
        logSignals: false,
        verbose: false,
        strategyCfg: params
      }
    });
    
    // Primary metric: Sharpe ratio, with max drawdown penalty (robust field names)
    const sharpe = result.summary?.sharpeRatio || result.summary?.sharpe || 0;
    const maxDD = result.summary?.maxDrawdownPct || result.summary?.maxDrawdown || 1;
    
    // Composite score: penalize high drawdown strategies
    const score = sharpe - Math.max(0, maxDD - 0.2) * 3;
    
    return score;
    
  } catch (error) {
    console.warn(`Parameter evaluation failed: ${error.message}`);
    return -999; // Heavily penalize failed evaluations
  }
}