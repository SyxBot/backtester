"""AI command runner for executing strategy tasks."""

import asyncio
import json
from typing import Dict, Any
from .registry import registry

class TaskRunner:
    """Async task runner for AI commands."""
    
    def __init__(self):
        self.running_tasks = {}
    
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
        return registry.execute(command, **kwargs)

# Global runner instance  
runner = TaskRunner()