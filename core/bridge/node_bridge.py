"""
⚠️  DEPRECATED: This Python-to-Node.js bridge is deprecated as of September 2025

Use the web interface API directly instead: http://localhost:5000/api/backtest and /api/optimize
The web Strategy Builder now calls Node.js endpoints directly without Python intermediaries.

This bridge system is kept for legacy compatibility but will be removed in future versions.
"""

import json
import subprocess
import tempfile
import os
from pathlib import Path
from typing import Dict, Any, Optional

class NodeBridge:
    """Bridge to execute Node.js scripts with JSON communication."""
    
    def __init__(self):
        self.project_root = Path(__file__).parents[2]  # Go up from core/bridge to root
    
    def run_backtest(self, strategy_id: str, params: Dict[str, Any]) -> Dict[str, Any]:
        """Run backtest via Node.js backtester."""
        try:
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
            
            return self._execute_node_script(
                'engine/backtester_cli.js',
                ['--config'],
                config
            )
        except Exception as e:
            return {'status': 'error', 'message': f'Backtest failed: {str(e)}'}
    
    def grid_search(self, strategy_id: str, param_grid: Dict, max_runs: int = 10) -> Dict[str, Any]:
        """Run grid search via Node.js optimizer."""
        try:
            config = {
                'strategy': strategy_id,
                'param_grid': param_grid,
                'dataset': {
                    'source': 'kraken',
                    'symbol': 'SOLUSD',
                    'interval': '60',
                    'start': '2025-08-20',
                    'end': '2025-09-01'
                }
            }
            
            return self._execute_node_script(
                'src/opt/search_cli.js',
                ['--grid', '--max', str(max_runs)],
                config
            )
        except Exception as e:
            return {'status': 'error', 'message': f'Grid search failed: {str(e)}'}
    
    def _execute_node_script(self, script_path: str, args: list, config: Optional[Dict] = None) -> Dict[str, Any]:
        """Execute a Node.js script with config and capture JSON output."""
        script_full_path = self.project_root / script_path
        
        if not script_full_path.exists():
            return {'status': 'error', 'message': f'Script not found: {script_path}'}
        
        config_file = None
        try:
            # Write config to temp file if provided
            if config:
                with tempfile.NamedTemporaryFile(mode='w', suffix='.json', delete=False) as f:
                    json.dump(config, f, indent=2)
                    config_file = f.name
                
                # Replace --config with actual file path
                if '--config' in args:
                    args.append(config_file)
                elif '--grid' in args:
                    args.append(config_file)
            
            # Execute Node.js script
            cmd = ['node', str(script_full_path)] + args
            result = subprocess.run(
                cmd,
                capture_output=True,
                text=True,
                timeout=60,
                cwd=str(self.project_root)
            )
            
            # Clean up temp file
            if config_file and os.path.exists(config_file):
                os.unlink(config_file)
            
            if result.returncode != 0:
                return {
                    'status': 'error',
                    'message': f'Script execution failed: {result.stderr}',
                    'stdout': result.stdout
                }
            
            # Parse JSON output
            try:
                output = json.loads(result.stdout)
                output['status'] = output.get('status', 'success')
                return output
            except json.JSONDecodeError:
                return {
                    'status': 'success',
                    'message': 'Script completed',
                    'raw_output': result.stdout.strip()
                }
                
        except subprocess.TimeoutExpired:
            if config_file and os.path.exists(config_file):
                os.unlink(config_file)
            return {'status': 'error', 'message': 'Script execution timed out'}
        except Exception as e:
            if config_file and os.path.exists(config_file):
                os.unlink(config_file)
            return {'status': 'error', 'message': f'Execution error: {str(e)}'}

# Global bridge instance
bridge = NodeBridge()