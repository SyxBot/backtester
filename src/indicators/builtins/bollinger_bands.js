// Bollinger Bands
export default {
    name: 'bollinger_bands',
    description: 'Bollinger Bands - volatility bands placed above and below a moving average',
    category: 'volatility',
    
    inputs: ['close'],
    params: {
        period: {
            type: 'integer',
            default: 20,
            min: 2,
            max: 200,
            description: 'Number of periods for moving average'
        },
        std_dev: {
            type: 'number',
            default: 2.0,
            min: 0.1,
            max: 5.0,
            description: 'Standard deviation multiplier'
        }
    },
    output: {
        type: 'object',
        properties: {
            upper: 'Upper band (SMA + stddev * multiplier)',
            middle: 'Middle band (Simple Moving Average)',
            lower: 'Lower band (SMA - stddev * multiplier)'
        }
    },

    calculate(data, params = {}) {
        const { period = 20, std_dev = 2.0 } = params;
        const prices = Array.isArray(data) ? data : data.close;
        
        if (!prices || prices.length < period) {
            return { upper: [], middle: [], lower: [] };
        }

        const upper = new Array(prices.length).fill(NaN);
        const middle = new Array(prices.length).fill(NaN);
        const lower = new Array(prices.length).fill(NaN);

        for (let i = period - 1; i < prices.length; i++) {
            // Calculate SMA
            let sum = 0;
            for (let j = i - period + 1; j <= i; j++) {
                sum += prices[j];
            }
            const sma = sum / period;
            middle[i] = sma;

            // Calculate standard deviation
            let variance = 0;
            for (let j = i - period + 1; j <= i; j++) {
                variance += Math.pow(prices[j] - sma, 2);
            }
            const stdDev = Math.sqrt(variance / period);

            // Calculate bands
            upper[i] = sma + (std_dev * stdDev);
            lower[i] = sma - (std_dev * stdDev);
        }

        return { upper, middle, lower };
    }
};