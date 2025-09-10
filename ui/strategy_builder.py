"""
⚠️  DEPRECATED: This Tkinter GUI is deprecated as of September 2025
    
Use the web interface instead: `bash scripts/run_backtest.sh --ui`
Navigate to http://localhost:5000 and use the Strategy Builder tab.

The web interface provides the same functionality with a better user experience.
This file is kept for legacy compatibility but will be removed in future versions.
"""

import tkinter as tk
from tkinter import filedialog, messagebox, ttk
import shutil
from pathlib import Path
import sys
import os
import json

# Add core to path
sys.path.append(os.path.join(os.path.dirname(__file__), '..'))

from core.loader import safe_load_strategy
from core.strategies.base import BaseStrategy
from core.agent.runner import runner

class StrategyBuilder:
    def __init__(self):
        self.root = tk.Tk()
        self.root.title("Strategy Builder")
        self.root.geometry("600x400")
        
        self.loaded_strategies = {}
        self.setup_ui()
    
    def setup_ui(self):
        # Strategy selection frame
        strategy_frame = ttk.LabelFrame(self.root, text="Strategy Selection")
        strategy_frame.pack(fill="x", padx=10, pady=5)
        
        self.strategy_var = tk.StringVar()
        self.strategy_dropdown = ttk.Combobox(strategy_frame, textvariable=self.strategy_var)
        self.strategy_dropdown.pack(side="left", fill="x", expand=True, padx=5, pady=5)
        
        # Import button
        import_btn = ttk.Button(strategy_frame, text="Import Strategy (.py)", 
                               command=self.import_strategy)
        import_btn.pack(side="right", padx=5, pady=5)
        
        # AI Command section
        ai_frame = ttk.LabelFrame(self.root, text="AI Commands")
        ai_frame.pack(fill="both", expand=True, padx=10, pady=5)
        
        # Command buttons
        cmd_frame = ttk.Frame(ai_frame)
        cmd_frame.pack(fill="x", padx=5, pady=5)
        
        ttk.Button(cmd_frame, text="Run Backtest", 
                  command=self.run_backtest_cmd).pack(side="left", padx=2)
        ttk.Button(cmd_frame, text="Grid Search", 
                  command=self.grid_search_cmd).pack(side="left", padx=2)
        ttk.Button(cmd_frame, text="Export Results", 
                  command=self.export_results_cmd).pack(side="left", padx=2)
        
        # Results console
        console_frame = ttk.Frame(ai_frame)
        console_frame.pack(fill="both", expand=True, padx=5, pady=5)
        
        ttk.Label(console_frame, text="Command Results:").pack(anchor="w")
        self.console_text = tk.Text(console_frame, height=10, width=70)
        console_scroll = ttk.Scrollbar(console_frame, orient="vertical", command=self.console_text.yview)
        self.console_text.configure(yscrollcommand=console_scroll.set)
        self.console_text.pack(side="left", fill="both", expand=True)
        console_scroll.pack(side="right", fill="y")
        
        # Status label
        self.status_label = ttk.Label(self.root, text="Ready")
        self.status_label.pack(fill="x", padx=10, pady=5)
    
    def import_strategy(self):
        """Import a Python strategy file."""
        file_path = filedialog.askopenfilename(
            title="Select Strategy File",
            filetypes=[("Python files", "*.py")],
            initialdir="core/strategies/user"
        )
        
        if not file_path:
            return
        
        try:
            # Copy to user directory if not already there
            user_dir = Path("core/strategies/user")
            user_dir.mkdir(parents=True, exist_ok=True)
            
            source_path = Path(file_path)
            target_path = user_dir / source_path.name
            
            if source_path != target_path:
                shutil.copy2(source_path, target_path)
                file_path = target_path
            
            # Load strategies from file
            strategies = safe_load_strategy(file_path)
            
            if not strategies:
                messagebox.showwarning("Import Warning", "No BaseStrategy subclasses found in file")
                return
            
            # Add to loaded strategies
            for strategy_class in strategies:
                self.loaded_strategies[strategy_class.__name__] = strategy_class
            
            # Update dropdown
            self.refresh_strategy_dropdown()
            
            # Success message
            strategy_names = [s.__name__ for s in strategies]
            self.status_label.config(text=f"Imported: {', '.join(strategy_names)}")
            messagebox.showinfo("Import Success", f"Imported {len(strategies)} strategies")
            
        except Exception as e:
            error_msg = f"Import failed: {str(e)}"
            self.status_label.config(text=error_msg)
            messagebox.showerror("Import Error", error_msg)
    
    def refresh_strategy_dropdown(self):
        """Update strategy dropdown with loaded strategies."""
        strategies = list(self.loaded_strategies.keys())
        self.strategy_dropdown['values'] = strategies
        if strategies and not self.strategy_var.get():
            self.strategy_var.set(strategies[0])
    
    def log_result(self, result):
        """Log command result to console."""
        formatted = json.dumps(result, indent=2)
        self.console_text.insert(tk.END, f"\n{formatted}\n" + "="*50 + "\n")
        self.console_text.see(tk.END)
    
    def run_backtest_cmd(self):
        """Run backtest command via AI registry."""
        strategy_id = self.strategy_var.get() or "default_strategy"
        params = {"fast_ema": 12, "slow_ema": 26, "rsi_period": 14}
        
        self.status_label.config(text="Running backtest...")
        result = runner.run_command_sync("run_backtest", strategy_id=strategy_id, params=params)
        self.log_result(result)
        self.status_label.config(text=f"Backtest: {result.get('status', 'unknown')}")
    
    def grid_search_cmd(self):
        """Run grid search optimization via AI registry.""" 
        strategy_id = self.strategy_var.get() or "default_strategy"
        param_grid = {
            "fast_ema": [8, 12, 16],
            "slow_ema": [21, 26, 31],
            "rsi_period": [10, 14, 18]
        }
        
        self.status_label.config(text="Running grid search...")
        result = runner.run_command_sync("grid_search", strategy_id=strategy_id, 
                                        param_grid=param_grid, max_runs=9)
        self.log_result(result)
        self.status_label.config(text=f"Grid search: {result.get('status', 'unknown')}")
    
    def export_results_cmd(self):
        """Export last results via AI registry."""
        self.status_label.config(text="Exporting results...")
        result = runner.run_command_sync("export_last_results")
        self.log_result(result)
        self.status_label.config(text=f"Export: {result.get('status', 'unknown')}")
    
    def run(self):
        self.root.mainloop()

if __name__ == "__main__":
    app = StrategyBuilder()
    app.run()