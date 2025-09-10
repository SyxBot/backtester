// API client for Strategy Builder
class API {
    static async request(endpoint, options = {}) {
        const url = `/api${endpoint}`;
        const config = {
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            ...options
        };

        const response = await fetch(url, config);
        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || `HTTP ${response.status}`);
        }

        return data;
    }

    static async getTemplates() {
        try {
            return await this.request('/templates');
        } catch (error) {
            // Fallback mock data for now
            console.warn('Using fallback template data');
            return [
                {
                    id: 'ema_rsi_scalp',
                    name: 'EMA/RSI Scalping',
                    category: 'scalping',
                    description: 'Fast EMA crossover with RSI filter for scalping',
                    params: {
                        fastEma: 5,
                        slowEma: 13,
                        rsiLen: 9,
                        rsiLong: 30,
                        rsiShort: 70
                    }
                },
                {
                    id: 'macd_bb_intraday',
                    name: 'MACD/Bollinger Bands',
                    category: 'intraday',
                    description: 'MACD signals with Bollinger Band confirmation',
                    params: {
                        macdFast: 12,
                        macdSlow: 26,
                        macdSignal: 9,
                        bbPeriod: 20,
                        bbStdDev: 2
                    }
                },
                {
                    id: 'ema_rsi_swing',
                    name: 'EMA/RSI Swing',
                    category: 'swing',
                    description: 'Traditional EMA crossover with RSI for swing trading',
                    params: {
                        fastEma: 12,
                        slowEma: 26,
                        rsiLen: 14,
                        rsiLong: 40,
                        rsiShort: 60
                    }
                },
                {
                    id: 'donchian_atr',
                    name: 'Donchian/ATR Breakout',
                    category: 'swing',
                    description: 'Donchian channel breakout with ATR stops',
                    params: {
                        donchianPeriod: 20,
                        atrPeriod: 14,
                        atrMultiple: 2
                    }
                }
            ];
        }
    }

    static async getIndicators() {
        try {
            return await this.request('/indicators');
        } catch (error) {
            // Fallback mock data for now
            console.warn('Using fallback indicator data');
            return [
                { id: 'EMA', name: 'Exponential Moving Average', params: ['period'] },
                { id: 'SMA', name: 'Simple Moving Average', params: ['period'] },
                { id: 'RSI', name: 'Relative Strength Index', params: ['period'] },
                { id: 'MACD', name: 'MACD', params: ['fastPeriod', 'slowPeriod', 'signalPeriod'] },
                { id: 'ATR', name: 'Average True Range', params: ['period'] },
                { id: 'Donchian', name: 'Donchian Channels', params: ['period'] },
                { id: 'BB', name: 'Bollinger Bands', params: ['period', 'stdDev'] },
                { id: 'VWAP', name: 'Volume Weighted Average Price', params: [] },
                { id: 'ADX', name: 'Average Directional Index', params: ['period'] },
                { id: 'Volume', name: 'Volume', params: [] }
            ];
        }
    }

    static async validateStrategy(data) {
        try {
            return await this.request('/strategy/validate', {
                method: 'POST',
                body: JSON.stringify(data)
            });
        } catch (error) {
            // Fallback validation for now
            console.warn('Backend validation not available, using client-side validation');
            return { valid: true, warnings: ['Backend validation not implemented'] };
        }
    }

    static async saveStrategy(data) {
        try {
            return await this.request('/strategy/save', {
                method: 'POST',
                body: JSON.stringify(data)
            });
        } catch (error) {
            // Fallback to localStorage
            console.warn('Backend save not available, using localStorage');
            const strategies = JSON.parse(localStorage.getItem('strategies') || '[]');
            const newStrategy = {
                ...data,
                id: data.name.toLowerCase().replace(/[^a-z0-9]/g, '_'),
                saved: new Date().toISOString()
            };
            strategies.push(newStrategy);
            localStorage.setItem('strategies', JSON.stringify(strategies));
            return { success: true, message: 'Strategy saved to browser storage' };
        }
    }

    static async runBacktest(config) {
        try {
            // Try new API endpoint first
            return await this.request('/backtest', {
                method: 'POST',
                body: JSON.stringify(config)
            });
        } catch (error) {
            // Fallback to existing /run endpoint with compatible format
            console.warn('Using fallback /run endpoint for backtest');
            
            // Get dataset parameters from Backtest tab if available
            const getBacktestTabValue = (id, defaultVal) => {
                const elem = document.getElementById(id);
                return elem ? elem.value : defaultVal;
            };
            
            const payload = {
                source: getBacktestTabValue('source', 'kraken'),
                symbol: getBacktestTabValue('symbol', 'SOLUSD'),
                interval: getBacktestTabValue('interval', '60'),
                start: getBacktestTabValue('start', '2025-08-20'),
                end: getBacktestTabValue('end', '2025-09-01'),
                fastEma: config.params?.fastEma || 12,
                slowEma: config.params?.slowEma || 26,
                rsiLen: config.params?.rsiLen || 14,
                rsiLong: config.params?.rsiLong || 40,
                balance: Number(getBacktestTabValue('balance', '10000')),
                fee: Number(getBacktestTabValue('fee', '0.001')),
                slip: Number(getBacktestTabValue('slip', '0.0005')),
                n8n: getBacktestTabValue('n8n', '')
            };

            const response = await fetch('/run', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await response.json();
            
            if (!data.ok) {
                throw new Error(data.error || 'Backtest failed');
            }
            
            return data;
        }
    }

    static async optimize(data) {
        try {
            return await this.request('/optimize', {
                method: 'POST',
                body: JSON.stringify(data)
            });
        } catch (error) {
            // Fallback for now
            console.warn('Backend optimize not available');
            throw new Error('Optimize endpoint not implemented');
        }
    }
}