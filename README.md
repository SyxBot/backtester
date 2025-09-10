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

## Template Library & Indicators Registry

The system now includes a comprehensive template library and indicators registry for advanced strategy development:

### Strategy Templates

Pre-built strategy templates organized by trading style:

- **Scalping Templates** (`strategies/templates/scalping/`)
  - EMA/RSI Scalping: Fast 5/13 EMA crossover with RSI oversold/overbought levels
  
- **Intraday Templates** (`strategies/templates/intraday/`)
  - MACD/Bollinger Bands: MACD signal confirmation with Bollinger Bands squeeze
  
- **Swing Templates** (`strategies/templates/swing/`)
  - EMA/RSI Swing: Classic 12/26 EMA crossover with RSI momentum
  - Donchian/ATR Breakout: Channel breakout with ATR-based position sizing

Each template includes:
- Parametric configuration (entries, exits, stops, take-profit, risk management)
- Indicator configurations with bounds validation
- Signal logic definitions
- Timeframe recommendations

### Indicators Registry

Built-in technical indicators with full metadata:

- **Trend Indicators**: EMA, SMA, Donchian Channels, ADX
- **Momentum Indicators**: RSI, MACD
- **Volatility Indicators**: ATR, Bollinger Bands
- **Volume Indicators**: Volume analysis, VWAP

**Custom Indicator Import**: Upload JavaScript indicators with automatic validation and safety checks.

## API Endpoints

### Templates API
```bash
# Get all templates grouped by category
GET /api/templates

# Get templates for specific category
GET /api/templates/{category}

# Get specific template
GET /api/templates/{category}/{id}
```

### Indicators API  
```bash
# Get all indicators (built-in + custom)
GET /api/indicators

# Get specific indicator details
GET /api/indicators/{name}

# Import custom indicator
POST /api/indicators/import
Content-Type: multipart/form-data
Body: indicator file (.js)

# Calculate indicator values
POST /api/indicators/{name}/calculate
Body: {"data": {...}, "params": {...}}
```

### Strategy Management API
```bash
# Validate strategy configuration
POST /api/strategy/validate
Body: {"template": {...}, "overrides": {...}, "indicators": {...}}

# Save strategy configuration
POST /api/strategy/save
Body: {"name": "strategy_name", "config": {...}}

# List saved strategies
GET /api/strategy/list

# Get specific strategy
GET /api/strategy/{name}

# Update strategy
PUT /api/strategy/{name}
Body: {"config": {...}}

# Delete strategy
DELETE /api/strategy/{name}
```

### Enhanced Backtesting API
```bash
# Run enhanced backtest with strategy config
POST /api/backtest
Body: {"config": {...}}

# Run parameter optimization
POST /api/optimize
Body: {
  "config": {...},
  "train": {"start": "2025-08-20", "end": "2025-08-28"},
  "test": {"start": "2025-08-28", "end": "2025-09-01"},
  "options": {
    "method": "random|grid",
    "iterations": 20,
    "objective": "sharpe_ratio|profit_factor|net_pnl"
  }
}

# Get backtest run history
GET /api/runs?limit=10
```

## Strategy Configuration Schema

Strategies follow a standardized YAML schema defined in `strategies/schema.yaml`:

```yaml
name: "Strategy Name"
category: "scalping|intraday|swing"
description: "Strategy description"
timeframes: ["1m", "5m", "1h"]

parameters:
  risk_fraction: 0.02
  stop_loss_pct: 0.015
  take_profit_pct: 0.03
  max_positions: 2
  
  indicators:
    ema_fast:
      type: ema
      period: 12
      source: close
    rsi:
      type: rsi
      period: 14

signals:
  entry:
    long:
      - indicator: ema_fast
        operator: ">"
        value: ema_slow
      - indicator: rsi
        operator: "<="
        value: 40
  exit:
    conditions:
      - indicator: ema_fast
        operator: "crosses_below"
        value: ema_slow
    stop_loss: true
    take_profit: true
```

## Optimization Features

**Parameter Optimization**: Automatically tune strategy parameters using:
- **Random Search**: Efficient exploration of parameter space
- **Grid Search**: Systematic parameter combinations
- **Train/Test Split**: Validate on out-of-sample data
- **Multiple Objectives**: Optimize for Sharpe ratio, profit factor, net PnL, win rate

**Run Management**: All backtests and optimizations are tracked with:
- Unique run IDs and timestamps
- Performance metrics and artifacts
- Configuration snapshots
- Trade history exports

## File Structure

```
strategies/
├── templates/           # Strategy templates
│   ├── scalping/       # Fast timeframe strategies
│   ├── intraday/       # Medium timeframe strategies
│   └── swing/          # Long timeframe strategies
├── schema.yaml         # Template validation schema
└── user/              # User-saved strategies

src/
├── indicators/
│   ├── registry.js     # Indicator management system
│   ├── builtins/       # Built-in indicator library
│   └── custom/         # User-imported indicators
├── server/routes/      # API route handlers
├── backtester/run.js   # Enhanced backtest engine
└── opt/search.js       # Parameter optimizer

runs/                   # Backtest artifacts and history
```

## Web Strategy Builder

The primary interface is the web-based Strategy Builder accessible via:
```bash
bash scripts/run_backtest.sh --ui
# Navigate to http://localhost:5000 and use the Strategy Builder tab
```

**Features:**
- Template-based strategy creation with EMA/RSI, MACD/BB, and Donchian/ATR strategies
- Real-time parameter editing with JSON validation
- One-click backtesting with formatted results display
- Parameter optimization with customizable bounds
- Strategy import/export functionality

**Legacy CLI Access (deprecated):**
```bash
# Direct CLI access to optimizers  
node src/opt/search_cli.js --grid config.json --max 20
node engine/backtester_cli.js --config config.json
```