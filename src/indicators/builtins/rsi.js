// Relative Strength Index
export default {
    name: 'rsi',
    description: 'Relative Strength Index - momentum oscillator measuring speed and change of price movements',
    category: 'momentum',
    
    inputs: ['close'],
    params: {
        period: {
            type: 'integer',
            default: 14,
            min: 2,
            max: 100,
            description: 'Number of periods for RSI calculation'
        }
    },
    output: {
        type: 'series',
        range: [0, 100],
        description: 'RSI values (0-100)'
    },

    calculate(data, params = {}) {
        const { period = 14 } = params;
        const prices = Array.isArray(data) ? data : data.close;
        
        if (!prices || prices.length < period + 1) {
            return [];
        }

        const result = new Array(prices.length).fill(NaN);
        let gains = 0, losses = 0;

        // Calculate initial average gain and loss
        for (let i = 1; i <= period; i++) {
            const change = prices[i] - prices[i - 1];
            if (change > 0) {
                gains += change;
            } else {
                losses += Math.abs(change);
            }
        }

        let avgGain = gains / period;
        let avgLoss = losses / period;
        
        // Calculate first RSI value
        let rs = avgLoss === 0 ? Infinity : avgGain / avgLoss;
        result[period] = 100 - (100 / (1 + rs));

        // Calculate remaining RSI values using smoothing
        for (let i = period + 1; i < prices.length; i++) {
            const change = prices[i] - prices[i - 1];
            const gain = change > 0 ? change : 0;
            const loss = change < 0 ? Math.abs(change) : 0;
            
            avgGain = (avgGain * (period - 1) + gain) / period;
            avgLoss = (avgLoss * (period - 1) + loss) / period;
            
            rs = avgLoss === 0 ? Infinity : avgGain / Math.max(avgLoss, 1e-12);
            result[i] = 100 - (100 / (1 + rs));
        }

        return result;
    }
};