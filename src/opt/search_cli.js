// CLI wrapper for optimization search
import { walkForwardOptimize } from './walk_forward.js';

async function main() {
  try {
    const args = process.argv.slice(2);
    const gridIndex = args.indexOf('--grid');
    const maxIndex = args.indexOf('--max');
    
    if (gridIndex === -1) {
      throw new Error('Usage: node search_cli.js --grid <config.json> --max <number>');
    }
    
    const configPath = args[gridIndex + 1];
    const maxRuns = maxIndex !== -1 ? parseInt(args[maxIndex + 1]) || 10 : 10;
    
    const { readFileSync } = await import('fs');
    const config = JSON.parse(readFileSync(configPath, 'utf8'));
    
    // Extract configuration
    const { strategy, param_grid, dataset } = config;
    
    // Convert param_grid to bounds format
    const bounds = {};
    for (const [key, values] of Object.entries(param_grid)) {
      if (Array.isArray(values)) {
        bounds[key] = values;
      } else {
        bounds[key] = [values];
      }
    }
    
    // Run walk-forward optimization
    const result = await walkForwardOptimize(
      { name: strategy },
      {
        start: dataset.start,
        end: dataset.end,
        trainLen: 21, // 3 weeks
        valLen: 7,   // 1 week
        step: 7,     // 1 week step
        minSplits: 3
      },
      bounds,
      Math.min(maxRuns, 50)
    );
    
    // Output JSON result
    console.log(JSON.stringify({
      status: 'success',
      run_id: `opt_${Date.now()}`,
      iterations: result.splits,
      best_params: result.bestParams,
      best_score: result.trainScore,
      val_score: result.valScore,
      message: `Grid search completed: ${result.splits} combinations tested`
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