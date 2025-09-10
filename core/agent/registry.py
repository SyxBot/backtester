"""Minimal AI command registry for strategy operations."""

import json
from typing import Dict, Any, Optional
from ..backtester import run_backtest
from ..optimizer import grid_search

class CommandRegistry:
    """Registry for AI-callable strategy commands."""
    
    def __init__(self):
        self.last_results = None
        self.commands = {
            'run_backtest': self.run_backtest,
            'grid_search': self.grid_search, 
            'export_last_results': self.export_last_results
        }
    
    def execute(self, command: str, **kwargs) -> Dict[str, Any]:
        """Execute a registered command."""
        if command not in self.commands:
            return {'status': 'error', 'message': f'Unknown command: {command}'}
        
        try:
            result = self.commands[command](**kwargs)
            if command in ['run_backtest', 'grid_search']:
                self.last_results = result
            return result
        except Exception as e:
            return {'status': 'error', 'message': str(e)}
    
    def run_backtest(self, strategy_id: str, params: Optional[Dict] = None) -> Dict[str, Any]:
        """Run backtest for strategy with given parameters."""
        return run_backtest(strategy_id, params or {})
    
    def grid_search(self, strategy_id: str, param_grid: Dict, max_runs: int = 10) -> Dict[str, Any]:
        """Run parameter optimization via grid search."""
        return grid_search(strategy_id, param_grid, max_runs)
    
    def export_last_results(self) -> Dict[str, Any]:
        """Export the last run results."""
        if not self.last_results:
            return {'status': 'error', 'message': 'No results to export'}
        
        return {
            'status': 'success',
            'data': self.last_results,
            'exported_at': json.dumps({'timestamp': 'now'})
        }

# Global registry instance
registry = CommandRegistry()