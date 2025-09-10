// CLI wrapper for backtester.js
import { runBacktest } from './backtester.js';
import { readFileSync } from 'fs';
import { fetchOHLC } from '../data/sources.js';

async function main() {
  try {
    const args = process.argv.slice(2);
    const configIndex = args.indexOf('--config');
    
    if (configIndex === -1 || !args[configIndex + 1]) {
      throw new Error('Usage: node backtester_cli.js --config <config.json>');
    }
    
    const configPath = args[configIndex + 1];
    const config = JSON.parse(readFileSync(configPath, 'utf8'));
    
    // Extract configuration
    const { dataset, engine, strategy, parameters } = config;
    
    // Fetch market data
    const candles = await fetchOHLC({
      source: dataset.source,
      symbol: dataset.symbol,
      interval: dataset.interval,
      startISO: new Date(`${dataset.start}T00:00:00Z`).toISOString(),
      endISO: new Date(`${dataset.end}T00:00:00Z`).toISOString()
    });
    
    // Load strategy
    const strategyModule = await import('../strategies/ema_rsi.js');
    
    // Run backtest
    const result = await runBacktest({
      candles,
      strategy: strategyModule,
      config: {
        startBalance: engine.balance,
        feeRate: engine.fee,
        slippage: engine.slip,
        symbol: dataset.symbol,
        timeframe: dataset.interval,
        csvPath: `runs/backtest_${Date.now()}.csv`,
        logSignals: false,
        verbose: false,
        strategyCfg: parameters
      }
    });
    
    // Output JSON result
    console.log(JSON.stringify({
      status: 'success',
      run_id: `bt_${Date.now()}`,
      metrics: {
        total_trades: result.trades?.length || 0,
        win_rate: result.summary?.winRate || 0,
        net_pnl: result.summary?.finalEquity ? result.summary.finalEquity - engine.balance : 0,
        max_drawdown: result.summary?.maxDrawdownPct || 0
      },
      message: 'Backtest completed'
    }));
    
  } catch (error) {
    console.log(JSON.stringify({
      status: 'error',
      message: error.message
    }));
    process.exit(1);
  }
}

main().catch(console.error);