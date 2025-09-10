// Backtest Bridge - Interface between strategy configs and existing engine
import { fetchOHLC } from '../../data/sources.js';
import { runBacktest as engineBacktest } from '../../engine/backtester.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class BacktestRunner {
    constructor() {
        this.runsDir = path.resolve(__dirname, '../../runs');
        this.ensureRunsDir();
    }

    ensureRunsDir() {
        if (!fs.existsSync(this.runsDir)) {
            fs.mkdirSync(this.runsDir, { recursive: true });
        }
    }

    // Run backtest with strategy configuration
    async runBacktest(strategyConfig, options = {}) {
        try {
            // Generate run ID
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
            const runId = `${timestamp}_${strategyConfig.name || 'strategy'}`.replace(/[^a-zA-Z0-9_-]/g, '_');

            // Validate configuration
            const validationResult = this.validateConfig(strategyConfig);
            if (!validationResult.valid) {
                throw new Error(`Configuration validation failed: ${validationResult.errors.join(', ')}`);
            }

            // Extract dataset configuration
            const dataset = strategyConfig.dataset || this.getDefaultDataset();
            
            // Fetch market data
            console.log(`Fetching data: ${dataset.source} ${dataset.symbol} ${dataset.interval} from ${dataset.start} to ${dataset.end}`);
            const candles = await fetchOHLC({
                source: dataset.source,
                symbol: dataset.symbol,
                interval: dataset.interval,
                startISO: new Date(`${dataset.start}T00:00:00Z`).toISOString(),
                endISO: new Date(`${dataset.end}T00:00:00Z`).toISOString()
            });

            if (!candles || candles.length === 0) {
                throw new Error('No market data retrieved');
            }

            // Convert strategy config to engine format
            const engineConfig = this.convertToEngineConfig(strategyConfig);
            
            // Load strategy module (for now, use existing ema_rsi strategy)
            const strategy = await this.loadStrategy(strategyConfig);

            // Run backtest using existing engine
            const startTime = Date.now();
            const result = await engineBacktest({
                candles,
                strategy,
                config: {
                    ...engineConfig,
                    runId,
                    csvPath: path.join(this.runsDir, `${runId}_trades.csv`),
                    logSignals: options.logSignals || false,
                    verbose: options.verbose || false
                }
            });

            const endTime = Date.now();
            const duration = endTime - startTime;

            // Calculate additional metrics
            const metrics = this.calculateMetrics(result, candles);

            // Save run artifacts
            await this.saveRunArtifacts(runId, {
                config: strategyConfig,
                result,
                metrics,
                dataset,
                duration,
                timestamp: new Date().toISOString()
            });

            return {
                runId,
                success: true,
                metrics,
                summary: result.summary,
                trades: result.trades,
                duration,
                dataPoints: candles.length,
                artifacts: {
                    trades: `${runId}_trades.csv`,
                    metrics: `${runId}_metrics.json`,
                    config: `${runId}_config.json`
                }
            };

        } catch (error) {
            console.error('Backtest failed:', error);
            throw new Error(`Backtest execution failed: ${error.message}`);
        }
    }

    // Validate strategy configuration
    validateConfig(config) {
        const errors = [];

        if (!config.name) {
            errors.push('Strategy name is required');
        }

        if (!config.parameters) {
            errors.push('Strategy parameters are required');
        }

        if (!config.signals) {
            errors.push('Strategy signals are required');
        }

        // Validate dataset if provided
        if (config.dataset) {
            const { source, symbol, interval, start, end } = config.dataset;
            
            if (!source || !['binance', 'kraken'].includes(source)) {
                errors.push('Invalid or missing dataset source');
            }
            
            if (!symbol) {
                errors.push('Dataset symbol is required');
            }
            
            if (!interval) {
                errors.push('Dataset interval is required');
            }
            
            if (!start || !end) {
                errors.push('Dataset start and end dates are required');
            }
        }

        return {
            valid: errors.length === 0,
            errors
        };
    }

    // Convert strategy config to engine format
    convertToEngineConfig(strategyConfig) {
        const engine = strategyConfig.engine || {};
        const params = strategyConfig.parameters || {};

        return {
            startBalance: engine.balance || 10000,
            feeRate: engine.fee || 0.001,
            slippage: engine.slip || 0.0005,
            symbol: strategyConfig.dataset?.symbol || 'SOLUSD',
            timeframe: strategyConfig.dataset?.interval || '60',
            webhookUrl: engine.webhook || '',
            strategyCfg: this.extractStrategyParams(params)
        };
    }

    // Extract strategy parameters for engine
    extractStrategyParams(params) {
        const extracted = {};

        // Extract common indicator parameters
        if (params.indicators) {
            for (const [name, config] of Object.entries(params.indicators)) {
                if (config.type === 'ema') {
                    if (name.includes('fast')) {
                        extracted.fastEma = config.period || 12;
                    } else if (name.includes('slow')) {
                        extracted.slowEma = config.period || 26;
                    }
                } else if (config.type === 'rsi') {
                    extracted.rsiLen = config.period || 14;
                    extracted.rsiLong = params.rsi_long_threshold || 40;
                }
            }
        }

        // Fallback to direct parameters
        extracted.fastEma = extracted.fastEma || params.fast_ema || 12;
        extracted.slowEma = extracted.slowEma || params.slow_ema || 26;
        extracted.rsiLen = extracted.rsiLen || params.rsi_period || 14;
        extracted.rsiLong = extracted.rsiLong || params.rsi_long_threshold || 40;
        extracted.rsiShort = extracted.rsiShort || params.rsi_short_threshold || 60;

        return extracted;
    }

    // Load strategy module (placeholder for now)
    async loadStrategy(strategyConfig) {
        // For now, use the existing EMA/RSI strategy
        // In the future, this would dynamically load strategies based on config
        try {
            const strategy = await import('../../strategies/ema_rsi.js');
            return strategy;
        } catch (error) {
            throw new Error(`Failed to load strategy: ${error.message}`);
        }
    }

    // Get default dataset configuration
    getDefaultDataset() {
        return {
            source: 'kraken',
            symbol: 'SOLUSD',
            interval: '60',
            start: '2025-08-20',
            end: '2025-09-01'
        };
    }

    // Calculate additional metrics
    calculateMetrics(result, candles) {
        const trades = result.trades || [];
        const summary = result.summary || {};

        return {
            // Trading metrics
            totalTrades: trades.length,
            winRate: summary.winRate || 0,
            grossPnl: summary.grossPnl || 0,
            netPnl: summary.finalEquity ? summary.finalEquity - (summary.initialBalance || 10000) : 0,
            finalEquity: summary.finalEquity || 0,
            maxDrawdown: summary.maxDrawdownPct || 0,
            
            // Performance ratios
            sharpeRatio: this.calculateSharpeRatio(trades),
            profitFactor: this.calculateProfitFactor(trades),
            
            // Market exposure
            dataPoints: candles.length,
            timeInMarket: this.calculateTimeInMarket(trades, candles),
            
            // Risk metrics
            maxRisk: summary.maxDrawdownPct || 0,
            avgTradeReturn: trades.length > 0 ? (summary.grossPnl || 0) / trades.length : 0
        };
    }

    calculateSharpeRatio(trades) {
        if (!trades || trades.length < 2) return 0;
        
        const returns = [];
        for (let i = 0; i < trades.length - 1; i += 2) {
            if (trades[i].side === 'BUY' && trades[i + 1] && trades[i + 1].side === 'SELL') {
                const pnl = trades[i + 1].cashAfter - trades[i].cashBefore;
                const returnPct = pnl / trades[i].cashBefore;
                returns.push(returnPct);
            }
        }
        
        if (returns.length === 0) return 0;
        
        const mean = returns.reduce((sum, r) => sum + r, 0) / returns.length;
        const variance = returns.reduce((sum, r) => sum + Math.pow(r - mean, 2), 0) / returns.length;
        const stdDev = Math.sqrt(variance);
        
        return stdDev > 0 ? mean / stdDev : 0;
    }

    calculateProfitFactor(trades) {
        if (!trades || trades.length === 0) return 0;
        
        let grossProfit = 0;
        let grossLoss = 0;
        
        for (let i = 0; i < trades.length - 1; i += 2) {
            if (trades[i].side === 'BUY' && trades[i + 1] && trades[i + 1].side === 'SELL') {
                const pnl = trades[i + 1].cashAfter - trades[i].cashBefore;
                if (pnl > 0) {
                    grossProfit += pnl;
                } else {
                    grossLoss += Math.abs(pnl);
                }
            }
        }
        
        return grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? Infinity : 0;
    }

    calculateTimeInMarket(trades, candles) {
        if (!trades || trades.length === 0 || !candles || candles.length === 0) return 0;
        
        const totalTime = candles.length;
        let timeInPosition = 0;
        let inPosition = false;
        
        // Simplified calculation - assumes alternating buy/sell
        for (const trade of trades) {
            if (trade.side === 'BUY') {
                inPosition = true;
            } else if (trade.side === 'SELL') {
                inPosition = false;
                timeInPosition += 1; // Simplified increment
            }
        }
        
        return totalTime > 0 ? timeInPosition / totalTime : 0;
    }

    // Save run artifacts
    async saveRunArtifacts(runId, data) {
        try {
            // Save metrics
            const metricsPath = path.join(this.runsDir, `${runId}_metrics.json`);
            fs.writeFileSync(metricsPath, JSON.stringify({
                runId,
                timestamp: data.timestamp,
                metrics: data.metrics,
                summary: data.result.summary,
                duration: data.duration,
                dataPoints: data.dataPoints
            }, null, 2));

            // Save configuration
            const configPath = path.join(this.runsDir, `${runId}_config.json`);
            fs.writeFileSync(configPath, JSON.stringify(data.config, null, 2));

            console.log(`Artifacts saved for run ${runId}`);
        } catch (error) {
            console.warn(`Failed to save artifacts for run ${runId}:`, error.message);
        }
    }

    // Get run history
    async getRunHistory(limit = 10) {
        try {
            const files = fs.readdirSync(this.runsDir)
                .filter(f => f.endsWith('_metrics.json'))
                .sort()
                .reverse()
                .slice(0, limit);

            const history = [];
            for (const file of files) {
                try {
                    const content = fs.readFileSync(path.join(this.runsDir, file), 'utf8');
                    const data = JSON.parse(content);
                    history.push(data);
                } catch (error) {
                    console.warn(`Failed to load run metrics ${file}:`, error.message);
                }
            }

            return history;
        } catch (error) {
            console.warn('Failed to load run history:', error.message);
            return [];
        }
    }
}

// Export singleton instance
export default new BacktestRunner();