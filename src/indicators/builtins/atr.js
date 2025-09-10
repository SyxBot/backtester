// Average True Range
export default {
    name: 'atr',
    description: 'Average True Range - measures market volatility by averaging true ranges over specified period',
    category: 'volatility',
    
    inputs: ['high', 'low', 'close'],
    params: {
        period: {
            type: 'integer',
            default: 14,
            min: 1,
            max: 100,
            description: 'Number of periods for ATR calculation'
        }
    },
    output: {
        type: 'series',
        description: 'ATR values indicating volatility'
    },

    calculate(data, params = {}) {
        const { period = 14 } = params;
        
        if (!data.high || !data.low || !data.close) {
            throw new Error('ATR requires high, low, and close prices');
        }

        const { high, low, close } = data;
        
        if (high.length < period + 1) {
            return [];
        }

        const result = new Array(high.length).fill(NaN);
        const trueRanges = [];

        // Calculate True Range for each period
        for (let i = 1; i < high.length; i++) {
            const tr1 = high[i] - low[i];  // High - Low
            const tr2 = Math.abs(high[i] - close[i - 1]);  // |High - Previous Close|
            const tr3 = Math.abs(low[i] - close[i - 1]);   // |Low - Previous Close|
            
            trueRanges[i] = Math.max(tr1, tr2, tr3);
        }

        // Calculate initial ATR (simple average of first 'period' true ranges)
        if (trueRanges.length >= period) {
            let sum = 0;
            for (let i = 1; i <= period; i++) {
                sum += trueRanges[i];
            }
            let atr = sum / period;
            result[period] = atr;

            // Calculate smoothed ATR for remaining periods
            for (let i = period + 1; i < high.length; i++) {
                atr = (atr * (period - 1) + trueRanges[i]) / period;
                result[i] = atr;
            }
        }

        return result;
    }
};