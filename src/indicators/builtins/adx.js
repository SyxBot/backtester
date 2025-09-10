// Average Directional Index
export default {
    name: 'adx',
    description: 'Average Directional Index - measures trend strength without regard to direction',
    category: 'trend',
    
    inputs: ['high', 'low', 'close'],
    params: {
        period: {
            type: 'integer',
            default: 14,
            min: 2,
            max: 100,
            description: 'Number of periods for ADX calculation'
        }
    },
    output: {
        type: 'object',
        properties: {
            adx: 'ADX line (trend strength)',
            di_plus: '+DI line (positive directional indicator)',
            di_minus: '-DI line (negative directional indicator)'
        }
    },

    calculate(data, params = {}) {
        const { period = 14 } = params;
        
        if (!data.high || !data.low || !data.close) {
            throw new Error('ADX requires high, low, and close prices');
        }

        const { high, low, close } = data;
        
        if (high.length < period * 2) {
            return { adx: [], di_plus: [], di_minus: [] };
        }

        const adx = new Array(high.length).fill(NaN);
        const diPlus = new Array(high.length).fill(NaN);
        const diMinus = new Array(high.length).fill(NaN);

        // Calculate True Range and Directional Movements
        const tr = [];
        const dmPlus = [];
        const dmMinus = [];

        for (let i = 1; i < high.length; i++) {
            // True Range
            const tr1 = high[i] - low[i];
            const tr2 = Math.abs(high[i] - close[i - 1]);
            const tr3 = Math.abs(low[i] - close[i - 1]);
            tr[i] = Math.max(tr1, tr2, tr3);

            // Directional Movements
            const upMove = high[i] - high[i - 1];
            const downMove = low[i - 1] - low[i];

            dmPlus[i] = (upMove > downMove && upMove > 0) ? upMove : 0;
            dmMinus[i] = (downMove > upMove && downMove > 0) ? downMove : 0;
        }

        // Calculate smoothed TR, +DM, -DM
        if (tr.length >= period + 1) {
            let smoothedTR = 0;
            let smoothedDMPlus = 0;
            let smoothedDMMinus = 0;

            // Initial smoothed values (sum of first period)
            for (let i = 1; i <= period; i++) {
                smoothedTR += tr[i];
                smoothedDMPlus += dmPlus[i];
                smoothedDMMinus += dmMinus[i];
            }

            // Calculate DI values and continue smoothing
            for (let i = period; i < high.length; i++) {
                if (i > period) {
                    smoothedTR = smoothedTR - (smoothedTR / period) + tr[i];
                    smoothedDMPlus = smoothedDMPlus - (smoothedDMPlus / period) + dmPlus[i];
                    smoothedDMMinus = smoothedDMMinus - (smoothedDMMinus / period) + dmMinus[i];
                }

                const diP = smoothedTR > 0 ? (smoothedDMPlus / smoothedTR) * 100 : 0;
                const diM = smoothedTR > 0 ? (smoothedDMMinus / smoothedTR) * 100 : 0;

                diPlus[i] = diP;
                diMinus[i] = diM;
            }
        }

        // Calculate ADX
        const dx = [];
        for (let i = period; i < high.length; i++) {
            if (!isNaN(diPlus[i]) && !isNaN(diMinus[i])) {
                const diSum = diPlus[i] + diMinus[i];
                if (diSum > 0) {
                    dx[i] = Math.abs(diPlus[i] - diMinus[i]) / diSum * 100;
                } else {
                    dx[i] = 0;
                }
            }
        }

        // Smooth DX to get ADX
        if (dx.length >= period) {
            let adxSum = 0;
            let validDxCount = 0;
            
            // Find first valid ADX starting point
            for (let i = period; i < period * 2 && i < dx.length; i++) {
                if (!isNaN(dx[i])) {
                    adxSum += dx[i];
                    validDxCount++;
                }
            }

            if (validDxCount > 0) {
                let smoothedADX = adxSum / validDxCount;
                adx[period * 2 - 1] = smoothedADX;

                // Continue smoothing ADX
                for (let i = period * 2; i < high.length; i++) {
                    if (!isNaN(dx[i])) {
                        smoothedADX = (smoothedADX * (period - 1) + dx[i]) / period;
                        adx[i] = smoothedADX;
                    }
                }
            }
        }

        return { adx, di_plus: diPlus, di_minus: diMinus };
    }
};