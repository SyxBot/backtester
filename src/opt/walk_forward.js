// Walk-forward time-series optimization
export function timeSeriesSplits({start, end, trainLen, valLen, step}) {
  const startDate = new Date(start);
  const endDate = new Date(end);
  const totalDays = Math.floor((endDate - startDate) / (1000 * 60 * 60 * 24));
  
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
  
  return splits;
}

export async function walkForwardOptimize(strategyConfig, dataRef, bounds, budget = 20) {
  // Conservative defaults per SB-14
  const trainLen = Math.max(dataRef.trainLen || 21, 21); // 3 weeks minimum
  const valLen = Math.max(dataRef.valLen || 7, 7); // 1 week minimum
  const minSplits = Math.max(dataRef.minSplits || 3, 3);
  
  const splits = timeSeriesSplits({
    start: dataRef.start,
    end: dataRef.end,
    trainLen,
    valLen,
    step: dataRef.step || valLen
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
    
    for (const split of splits.slice(0, minSplits)) {
      try {
        // Train on train period only
        const trainScore = await evaluateParams(strategyConfig, params, split.train);
        totalTrainScore += trainScore;
        
        // Validate on validation period
        const valScore = await evaluateParams(strategyConfig, params, split.validate);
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
  
  return {
    bestParams,
    trainScore: bestScore,
    valScore: results.find(r => r.params === bestParams)?.valScore || 0,
    splits: results.length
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

async function evaluateParams(strategyConfig, params, period) {
  // Stub evaluation - returns mock Sharpe ratio
  const hash = JSON.stringify(params) + period.start + period.end;
  const mockScore = (hash.split('').reduce((a, b) => a + b.charCodeAt(0), 0) % 200 - 100) / 100;
  return mockScore; // Returns value between -1 and 1
}