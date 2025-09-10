"""AI command runner for executing strategy tasks."""

import asyncio
import json
import threading
import time
from typing import Dict, Any
from concurrent.futures import ThreadPoolExecutor
from .registry import registry

class TaskRunner:
    """Async task runner for AI commands."""
    
    def __init__(self):
        self.running_tasks = {}
        self.executor = ThreadPoolExecutor(max_workers=2)
        self.session_calls = 0
        self.last_call_time = 0
        self.max_calls = 10
        self.cooldown_seconds = 5
    
    async def run_command(self, command: str, **kwargs) -> Dict[str, Any]:
        """Run command asynchronously."""
        task_id = f"{command}_{len(self.running_tasks)}"
        
        try:
            # Execute command synchronously for now (can be made async later)
            result = registry.execute(command, **kwargs)
            result['task_id'] = task_id
            return result
        except Exception as e:
            return {
                'status': 'error',
                'message': str(e),
                'task_id': task_id
            }
    
    def run_command_sync(self, command: str, **kwargs) -> Dict[str, Any]:
        """Run command synchronously for UI integration."""
        # Rate limiting (SB-15)
        if self._is_rate_limited():
            return {
                'status': 'error',
                'message': 'Rate limited: too many calls per session'
            }
        
        self._update_rate_limit()
        return registry.execute(command, **kwargs)
    
    def _is_rate_limited(self) -> bool:
        """Check if rate limited."""
        current_time = time.time()
        if current_time - self.last_call_time < self.cooldown_seconds:
            return True
        if self.session_calls >= self.max_calls:
            return True
        return False
    
    def _update_rate_limit(self):
        """Update rate limiting counters."""
        self.session_calls += 1
        self.last_call_time = time.time()

# Global runner instance  
runner = TaskRunner()