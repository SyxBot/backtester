"""Strategy Builder UI with Python import support."""

import tkinter as tk
from tkinter import filedialog, messagebox, ttk
import shutil
from pathlib import Path
import sys
import os

# Add core to path
sys.path.append(os.path.join(os.path.dirname(__file__), '..'))

from core.loader import safe_load_strategy
from core.strategies.base import BaseStrategy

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
    
    def run(self):
        self.root.mainloop()

if __name__ == "__main__":
    app = StrategyBuilder()
    app.run()