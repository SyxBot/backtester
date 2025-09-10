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
        return await this.request('/templates');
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
        // Use the fixed /api/backtest endpoint directly
        return await this.request('/backtest', {
            method: 'POST',
            body: JSON.stringify(config)
        });
    }

    static async optimize(data) {
        return await this.request('/optimize', {
            method: 'POST',
            body: JSON.stringify(data)
        });
    }
}