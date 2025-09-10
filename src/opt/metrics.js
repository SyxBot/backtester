// Performance metrics calculations
export function calculateSharpe(returns, riskFreeRate = 0) {
  if (!returns || returns.length < 2) return 0;
  
  const mean = returns.reduce((sum, r) => sum + r, 0) / returns.length;
  const variance = returns.reduce((sum, r) => sum + Math.pow(r - mean, 2), 0) / returns.length;
  const stdDev = Math.sqrt(variance);
  
  return stdDev > 0 ? (mean - riskFreeRate) / stdDev : 0;
}

export function calculateMaxDrawdown(equity) {
  if (!equity || equity.length === 0) return 0;
  
  let maxDD = 0;
  let peak = equity[0];
  
  for (const value of equity) {
    if (value > peak) {
      peak = value;
    } else {
      const drawdown = (peak - value) / peak;
      maxDD = Math.max(maxDD, drawdown);
    }
  }
  
  return maxDD;
}

export function calculateWinRate(trades) {
  if (!trades || trades.length === 0) return 0;
  
  let wins = 0;
  for (let i = 0; i < trades.length - 1; i += 2) {
    if (trades[i].side === 'BUY' && trades[i + 1] && trades[i + 1].side === 'SELL') {
      const pnl = trades[i + 1].cashAfter - trades[i].cashBefore;
      if (pnl > 0) wins++;
    }
  }
  
  return trades.length > 0 ? wins / (trades.length / 2) : 0;
}