// Exponential Moving Average
export default {
    name: 'ema',
    description: 'Exponential Moving Average - gives more weight to recent prices',
    category: 'trend',
    
    inputs: ['close'],
    params: {
        period: {
            type: 'integer',
            default: 14,
            min: 1,
            max: 200,
            description: 'Number of periods for the EMA calculation'
        }
    },
    output: {
        type: 'series',
        description: 'EMA values for each period'
    },

    calculate(data, params = {}) {
        const { period = 14 } = params;
        const prices = Array.isArray(data) ? data : data.close;
        
        if (!prices || prices.length < period) {
            return [];
        }

        const result = new Array(prices.length).fill(NaN);
        const k = 2 / (period + 1);

        // Calculate simple average for first value
        let sum = 0;
        for (let i = 0; i < period; i++) {
            sum += prices[i];
        }
        let ema = sum / period;
        result[period - 1] = ema;

        // Calculate EMA for remaining values
        for (let i = period; i < prices.length; i++) {
            ema = prices[i] * k + ema * (1 - k);
            result[i] = ema;
        }

        return result;
    }
};