# Cryptocurrency Backtesting System

## Overview

This is a cryptocurrency backtesting system that implements an EMA/RSI trading strategy using real market data from Binance. The system fetches historical OHLCV (Open, High, Low, Close, Volume) data, calculates technical indicators, executes trading signals, and provides comprehensive performance analytics. It's designed for testing trading strategies before deploying them in live markets.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Core Components

**Modular Architecture**: The system is built with a clean separation of concerns across multiple modules:

- `backtest_min.js`: Main backtesting engine and strategy execution
- `indicators.js`: Technical indicator calculations (EMA, RSI)
- `utils.js`: Data fetching, file operations, and utility functions
- `log_integration.js`: Webhook integration and external logging
- `config.json`: Configuration management for strategy parameters

**Strategy Implementation**: Uses a dual-indicator approach combining Exponential Moving Averages (EMA) for trend identification and Relative Strength Index (RSI) for momentum analysis. The system supports configurable parameters for both indicators.

**Data Management**: Fetches real market data from Binance's public API with automatic pagination handling for large date ranges. The system transforms raw API responses into standardized OHLCV format for consistent processing.

**Performance Tracking**: Maintains detailed trade history with equity curves, profit/loss calculations, drawdown analysis, and win/loss ratios. Results can be exported to CSV format for further analysis.

**Error Handling**: Implements robust error handling for API failures, data validation, and network issues to ensure reliable backtesting execution.

### Configuration System

**JSON-based Configuration**: All strategy parameters, market settings, and system preferences are managed through a centralized JSON configuration file. This includes trading pair selection, timeframes, indicator parameters, and risk management settings.

**Flexible Parameter Tuning**: Supports easy modification of EMA periods, RSI thresholds, fee rates, slippage assumptions, and initial capital without code changes.

## External Dependencies

**Binance API**: Integrates with Binance's public REST API for fetching historical market data. No authentication required for historical data access.

**Webhook Integration**: Optional webhook functionality for real-time notifications and external system integration. Supports POST requests with JSON payloads for trade alerts and performance updates.

**File System**: Uses Node.js file system operations for CSV export functionality and configuration file management.

**Network Requests**: Relies on the Fetch API for HTTP requests to external services including market data retrieval and webhook notifications.