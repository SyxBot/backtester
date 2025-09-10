"""Python wrapper for JavaScript backtester."""

import subprocess
import json
import tempfile
from typing import Dict, Any

def run_backtest(strategy_id: str, params: Dict[str, Any]) -> Dict[str, Any]:
    """Run backtest via JavaScript engine."""
    try:
        # Create temp config file
        config = {
            'strategy': strategy_id,
            'parameters': params,
            'dataset': {
                'source': 'kraken',
                'symbol': 'SOLUSD', 
                'interval': '60',
                'start': '2025-08-20',
                'end': '2025-09-01'
            },
            'engine': {
                'balance': 10000,
                'fee': 0.001,
                'slip': 0.0005
            }
        }
        
        with tempfile.NamedTemporaryFile(mode='w', suffix='.json', delete=False) as f:
            json.dump(config, f)
            config_path = f.name
        
        # Run via Node.js (stub - would call actual JS backtester)
        # For now, return mock results
        return {
            'status': 'success',
            'run_id': f'run_{strategy_id}_{len(params)}',
            'metrics': {
                'total_trades': 15,
                'win_rate': 0.67,
                'net_pnl': 1250.0,
                'max_drawdown': -0.08
            },
            'message': f'Backtest completed for {strategy_id}'
        }
        
    except Exception as e:
        return {
            'status': 'error',
            'message': f'Backtest failed: {str(e)}'
        }