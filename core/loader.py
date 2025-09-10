"""Safe strategy loader for user-defined Python strategies."""

import os
import sys
import importlib.util
from pathlib import Path
from .strategies.base import BaseStrategy

def safe_load_strategy(file_path):
    """Safely load a strategy from a Python file."""
    file_path = Path(file_path)
    
    # Security: Only allow loading from user directory
    user_dir = Path("core/strategies/user").resolve()
    if not file_path.resolve().is_relative_to(user_dir):
        raise ValueError("Strategy files must be in core/strategies/user/")
    
    if not file_path.exists():
        raise FileNotFoundError(f"Strategy file not found: {file_path}")
    
    if not file_path.suffix == '.py':
        raise ValueError("Strategy file must have .py extension")
    
    # Load module
    spec = importlib.util.spec_from_file_location(file_path.stem, file_path)
    if spec is None or spec.loader is None:
        raise ImportError(f"Could not load spec for {file_path}")
    
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    
    # Find BaseStrategy subclasses
    strategies = []
    for name in dir(module):
        obj = getattr(module, name)
        if (isinstance(obj, type) and 
            issubclass(obj, BaseStrategy) and 
            obj is not BaseStrategy):
            strategies.append(obj)
    
    return strategies