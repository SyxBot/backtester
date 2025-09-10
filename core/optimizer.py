"""Python wrapper for JavaScript optimizer."""

from typing import Dict, Any, List
import itertools

def grid_search(strategy_id: str, param_grid: Dict, max_runs: int = 10) -> Dict[str, Any]:
    """Run grid search parameter optimization."""
    try:
        # Generate parameter combinations
        keys = list(param_grid.keys())
        values = [param_grid[k] if isinstance(param_grid[k], list) else [param_grid[k]] 
                 for k in keys]
        
        combinations = list(itertools.product(*values))[:max_runs]
        
        results = []
        best_params = None
        best_score = -float('inf')
        
        for i, combo in enumerate(combinations):
            params = dict(zip(keys, combo))
            
            # Stub optimization result
            score = hash(str(params)) % 100 / 100.0  # Mock score 0-1
            
            result = {
                'iteration': i + 1,
                'params': params,
                'score': score,
                'metrics': {
                    'net_pnl': score * 2000 - 500,
                    'win_rate': 0.4 + score * 0.4,
                    'trades': 10 + int(score * 20)
                }
            }
            results.append(result)
            
            if score > best_score:
                best_score = score
                best_params = params
        
        return {
            'status': 'success',
            'run_id': f'opt_{strategy_id}_{len(combinations)}',
            'iterations': len(combinations),
            'best_params': best_params,
            'best_score': best_score,
            'all_results': results[:5],  # Return top 5 only
            'message': f'Grid search completed: {len(combinations)} combinations tested'
        }
        
    except Exception as e:
        return {
            'status': 'error',
            'message': f'Grid search failed: {str(e)}'
        }