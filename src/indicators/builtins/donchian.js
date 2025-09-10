// Donchian Channels
export default {
    name: 'donchian_channels',
    description: 'Donchian Channels - tracks highest high and lowest low over N periods',
    category: 'trend',
    
    inputs: ['high', 'low', 'close'],
    params: {
        period: {
            type: 'integer',
            default: 20,
            min: 1,
            max: 200,
            description: 'Number of periods for channel calculation'
        }
    },
    output: {
        type: 'object',
        properties: {
            upper: 'Upper channel (highest high)',
            lower: 'Lower channel (lowest low)',
            middle: 'Middle channel (average of upper and lower)'
        }
    },

    calculate(data, params = {}) {
        const { period = 20 } = params;
        
        if (!data.high || !data.low) {
            throw new Error('Donchian Channels require high and low prices');
        }

        const { high, low } = data;
        
        if (high.length < period) {
            return { upper: [], lower: [], middle: [] };
        }

        const upper = new Array(high.length).fill(NaN);
        const lower = new Array(low.length).fill(NaN);
        const middle = new Array(high.length).fill(NaN);

        for (let i = period - 1; i < high.length; i++) {
            let maxHigh = -Infinity;
            let minLow = Infinity;

            // Find highest high and lowest low in the period
            for (let j = i - period + 1; j <= i; j++) {
                maxHigh = Math.max(maxHigh, high[j]);
                minLow = Math.min(minLow, low[j]);
            }

            upper[i] = maxHigh;
            lower[i] = minLow;
            middle[i] = (maxHigh + minLow) / 2;
        }

        return { upper, lower, middle };
    }
};