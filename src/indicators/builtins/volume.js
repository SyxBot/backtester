// Volume Indicators
export default {
    name: 'volume',
    description: 'Volume analysis indicators including moving averages and relative volume',
    category: 'volume',
    
    inputs: ['volume'],
    params: {
        sma_period: {
            type: 'integer',
            default: 20,
            min: 1,
            max: 200,
            description: 'Period for volume SMA'
        },
        relative_period: {
            type: 'integer',
            default: 50,
            min: 1,
            max: 500,
            description: 'Period for relative volume calculation'
        }
    },
    output: {
        type: 'object',
        properties: {
            volume: 'Raw volume',
            sma: 'Volume simple moving average',
            relative: 'Relative volume (current vs average)',
            spike: 'Volume spike detection (boolean)'
        }
    },

    calculate(data, params = {}) {
        const { sma_period = 20, relative_period = 50 } = params;
        const volume = Array.isArray(data) ? data : data.volume;
        
        if (!volume || volume.length < Math.max(sma_period, relative_period)) {
            return { volume: [], sma: [], relative: [], spike: [] };
        }

        const result = {
            volume: [...volume],
            sma: new Array(volume.length).fill(NaN),
            relative: new Array(volume.length).fill(NaN),
            spike: new Array(volume.length).fill(false)
        };

        // Calculate Volume SMA
        for (let i = sma_period - 1; i < volume.length; i++) {
            let sum = 0;
            for (let j = i - sma_period + 1; j <= i; j++) {
                sum += volume[j];
            }
            result.sma[i] = sum / sma_period;
        }

        // Calculate Relative Volume
        for (let i = relative_period - 1; i < volume.length; i++) {
            let sum = 0;
            for (let j = i - relative_period + 1; j <= i; j++) {
                sum += volume[j];
            }
            const avgVolume = sum / relative_period;
            result.relative[i] = avgVolume > 0 ? volume[i] / avgVolume : 0;
        }

        // Detect Volume Spikes (volume > 2x recent average)
        for (let i = sma_period - 1; i < volume.length; i++) {
            if (!isNaN(result.sma[i])) {
                result.spike[i] = volume[i] > (result.sma[i] * 2);
            }
        }

        return result;
    }
};