// MACD (Moving Average Convergence Divergence)
export default {
    name: 'macd',
    description: 'MACD - trend-following momentum indicator showing relationship between two moving averages',
    category: 'momentum',
    
    inputs: ['close'],
    params: {
        fast_period: {
            type: 'integer',
            default: 12,
            min: 1,
            max: 100,
            description: 'Fast EMA period'
        },
        slow_period: {
            type: 'integer',
            default: 26,
            min: 1,
            max: 200,
            description: 'Slow EMA period'
        },
        signal_period: {
            type: 'integer',
            default: 9,
            min: 1,
            max: 50,
            description: 'Signal line EMA period'
        }
    },
    output: {
        type: 'object',
        properties: {
            macd: 'MACD line (fast EMA - slow EMA)',
            signal: 'Signal line (EMA of MACD)',
            histogram: 'MACD histogram (MACD - Signal)'
        }
    },

    calculate(data, params = {}) {
        const { fast_period = 12, slow_period = 26, signal_period = 9 } = params;
        const prices = Array.isArray(data) ? data : data.close;
        
        if (!prices || prices.length < slow_period) {
            return { macd: [], signal: [], histogram: [] };
        }

        // Calculate EMAs
        const fastEMA = this.calculateEMA(prices, fast_period);
        const slowEMA = this.calculateEMA(prices, slow_period);
        
        // Calculate MACD line
        const macdLine = new Array(prices.length).fill(NaN);
        for (let i = slow_period - 1; i < prices.length; i++) {
            if (!isNaN(fastEMA[i]) && !isNaN(slowEMA[i])) {
                macdLine[i] = fastEMA[i] - slowEMA[i];
            }
        }

        // Calculate signal line (EMA of MACD)
        const signalLine = this.calculateEMA(macdLine, signal_period);
        
        // Calculate histogram
        const histogram = new Array(prices.length).fill(NaN);
        for (let i = 0; i < prices.length; i++) {
            if (!isNaN(macdLine[i]) && !isNaN(signalLine[i])) {
                histogram[i] = macdLine[i] - signalLine[i];
            }
        }

        return {
            macd: macdLine,
            signal: signalLine,
            histogram: histogram
        };
    },

    calculateEMA(prices, period) {
        const result = new Array(prices.length).fill(NaN);
        const k = 2 / (period + 1);
        
        // Find first valid price
        let firstValidIndex = -1;
        for (let i = 0; i < prices.length; i++) {
            if (!isNaN(prices[i])) {
                firstValidIndex = i;
                break;
            }
        }
        
        if (firstValidIndex === -1 || firstValidIndex + period > prices.length) {
            return result;
        }

        // Calculate initial SMA
        let sum = 0;
        let count = 0;
        for (let i = firstValidIndex; i < firstValidIndex + period; i++) {
            if (!isNaN(prices[i])) {
                sum += prices[i];
                count++;
            }
        }
        
        if (count === 0) return result;
        
        let ema = sum / count;
        result[firstValidIndex + period - 1] = ema;

        // Calculate EMA
        for (let i = firstValidIndex + period; i < prices.length; i++) {
            if (!isNaN(prices[i])) {
                ema = prices[i] * k + ema * (1 - k);
                result[i] = ema;
            }
        }

        return result;
    }
};