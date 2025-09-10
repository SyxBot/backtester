# SolanaBacktester

A cryptocurrency backtesting system that implements an EMA/RSI trading strategy using real market data from Binance and Kraken.

## Quickstart

1. **Restore project structure**: Run the restoration script to extract and organize files from the ZIP:
   ```bash
   bash scripts/restore_structure.sh
   ```

2. **Install dependencies**: Install the required Node.js packages:
   ```bash
   npm install
   ```

3. **Configure environment** (optional): Copy `.env.example` to `.env` and customize if needed:
   ```bash
   cp .env.example .env
   ```

4. **Run the application**: Start the backtesting system:
   ```bash
   bash scripts/run_backtest.sh
   ```

For the web UI interface, use:
```bash
bash scripts/run_backtest.sh --ui
```

## Strategy Builder

The web interface now includes a Strategy Builder tab with the following features:

- **Template Picker**: Choose from pre-built strategy templates grouped by Scalping, Intraday, and Swing trading styles
- **Parameter Editor**: Modify strategy parameters using a JSON editor  
- **Indicator Palette**: Add technical indicators (EMA, SMA, RSI, MACD, ATR, Donchian, BB, VWAP, ADX, Volume)
- **Save/Load**: Save custom strategies for reuse
- **Backtesting**: Run backtests directly from the builder
- **Optimization**: Optimize strategy parameters across train/test data splits

Access the Strategy Builder by navigating to the "Strategy Builder" tab in the web UI.