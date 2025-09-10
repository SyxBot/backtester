// Simple Moving Average
export default {
    name: 'sma',
    description: 'Simple Moving Average - arithmetic mean of prices over N periods',
    category: 'trend',
    
    inputs: ['close'],
    params: {
        period: {
            type: 'integer',
            default: 20,
            min: 1,
            max: 200,
            description: 'Number of periods for the SMA calculation'
        }
    },
    output: {
        type: 'series',
        description: 'SMA values for each period'
    },

    calculate(data, params = {}) {
        const { period = 20 } = params;
        const prices = Array.isArray(data) ? data : data.close;
        
        if (!prices || prices.length < period) {
            return [];
        }

        const result = new Array(prices.length).fill(NaN);

        for (let i = period - 1; i < prices.length; i++) {
            let sum = 0;
            for (let j = i - period + 1; j <= i; j++) {
                sum += prices[j];
            }
            result[i] = sum / period;
        }

        return result;
    }
};