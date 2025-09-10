"""Minimal AI command registry for strategy operations."""

import json
import os
from typing import Dict, Any, Optional
from ..bridge.node_bridge import bridge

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
        return bridge.run_backtest(strategy_id, params or {})
    
    def grid_search(self, strategy_id: str, param_grid: Dict, max_runs: int = 10) -> Dict[str, Any]:
        """Run parameter optimization via grid search."""
        return bridge.grid_search(strategy_id, param_grid, max_runs)
    
    def export_last_results(self) -> Dict[str, Any]:
        """Export the last run results."""
        if not self.last_results:
            return {'status': 'error', 'message': 'No results to export'}
        
        # Check for actual artifacts in runs directory
        runs_dir = 'runs'
        if os.path.exists(runs_dir):
            files = [f for f in os.listdir(runs_dir) if f.endswith('.csv') or f.endswith('.json')]
            if files:
                latest_file = max([os.path.join(runs_dir, f) for f in files], key=os.path.getctime)
                return {
                    'status': 'success',
                    'data': self.last_results,
                    'artifact_path': latest_file,
                    'message': f'Results available at: {latest_file}'
                }
        
        return {
            'status': 'success',
            'data': self.last_results,
            'message': 'Last results exported (no artifacts found)'
        }

# Global registry instance
registry = CommandRegistry()