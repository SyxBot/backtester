// Volume Weighted Average Price
export default {
    name: 'vwap',
    description: 'Volume Weighted Average Price - average price weighted by volume',
    category: 'volume',
    
    inputs: ['high', 'low', 'close', 'volume'],
    params: {
        period: {
            type: 'integer',
            default: 0,
            min: 0,
            max: 1000,
            description: 'Period for VWAP calculation (0 = cumulative from start)'
        }
    },
    output: {
        type: 'series',
        description: 'VWAP values'
    },

    calculate(data, params = {}) {
        const { period = 0 } = params;
        
        if (!data.high || !data.low || !data.close || !data.volume) {
            throw new Error('VWAP requires high, low, close, and volume data');
        }

        const { high, low, close, volume } = data;
        const result = new Array(close.length).fill(NaN);

        if (period === 0) {
            // Cumulative VWAP from start
            let cumulativePV = 0;  // Price * Volume
            let cumulativeVolume = 0;

            for (let i = 0; i < close.length; i++) {
                const typicalPrice = (high[i] + low[i] + close[i]) / 3;
                cumulativePV += typicalPrice * volume[i];
                cumulativeVolume += volume[i];
                
                if (cumulativeVolume > 0) {
                    result[i] = cumulativePV / cumulativeVolume;
                }
            }
        } else {
            // Rolling VWAP over specified period
            for (let i = period - 1; i < close.length; i++) {
                let periodPV = 0;
                let periodVolume = 0;

                for (let j = i - period + 1; j <= i; j++) {
                    const typicalPrice = (high[j] + low[j] + close[j]) / 3;
                    periodPV += typicalPrice * volume[j];
                    periodVolume += volume[j];
                }

                if (periodVolume > 0) {
                    result[i] = periodPV / periodVolume;
                }
            }
        }

        return result;
    }
};