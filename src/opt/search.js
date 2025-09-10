// Simple Parameter Optimizer
// Implements random/grid search for strategy parameter optimization

import backtestRunner from '../backtester/run.js';

class ParameterOptimizer {
    constructor() {
        this.maxIterations = 50;
        this.methods = ['random', 'grid'];
    }

    // Simple optimize method for bounds/budget format
    async optimize(config, bounds, budget = 20) {
        try {
            // Import walk-forward optimizer
            const { walkForwardOptimize } = await import('./walk_forward.js');
            
            // Use walk-forward optimization with anti-overfitting
            return await walkForwardOptimize(config, bounds, budget);
            
        } catch (error) {
            console.error('Optimization failed:', error);
            return {
                bestParams: null,
                oosMetrics: null,
                splits: 0,
                error: error.message
            };
        }
    }

    // Legacy optimization entry point  
    async optimizeLegacy(config, trainPeriod, testPeriod, options = {}) {
        try {
            const {
                method = 'random',
                iterations = this.maxIterations,
                paramRanges = {},
                objective = 'sharpe_ratio'
            } = options;

            console.log(`Starting ${method} optimization with ${iterations} iterations`);
            console.log(`Train period: ${trainPeriod.start} to ${trainPeriod.end}`);
            console.log(`Test period: ${testPeriod.start} to ${testPeriod.end}`);

            // Validate inputs
            if (!this.methods.includes(method)) {
                throw new Error(`Invalid optimization method: ${method}. Use: ${this.methods.join(', ')}`);
            }

            if (iterations > this.maxIterations) {
                throw new Error(`Maximum iterations exceeded. Limit: ${this.maxIterations}`);
            }

            // Generate parameter combinations
            const paramCombinations = this.generateParameterCombinations(
                config, 
                paramRanges, 
                method, 
                iterations
            );

            console.log(`Generated ${paramCombinations.length} parameter combinations`);

            // Run optimization
            const results = [];
            let bestResult = null;
            let bestObjective = -Infinity;

            for (let i = 0; i < paramCombinations.length; i++) {
                const params = paramCombinations[i];
                
                try {
                    console.log(`Testing combination ${i + 1}/${paramCombinations.length}`);
                    
                    // Test on training data
                    const trainConfig = this.createStrategyConfig(config, params, trainPeriod);
                    const trainResult = await backtestRunner.runBacktest(trainConfig, { 
                        logSignals: false, 
                        verbose: false 
                    });

                    if (!trainResult.success) {
                        console.warn(`Training failed for combination ${i + 1}`);
                        continue;
                    }

                    // Calculate objective value
                    const objectiveValue = this.calculateObjective(trainResult.metrics, objective);
                    
                    // Track best result
                    if (objectiveValue > bestObjective) {
                        bestObjective = objectiveValue;
                        bestResult = {
                            parameters: params,
                            trainMetrics: trainResult.metrics,
                            trainRunId: trainResult.runId,
                            objective: objectiveValue
                        };
                    }

                    results.push({
                        iteration: i + 1,
                        parameters: params,
                        trainMetrics: trainResult.metrics,
                        objective: objectiveValue,
                        runId: trainResult.runId
                    });

                } catch (error) {
                    console.warn(`Error testing combination ${i + 1}:`, error.message);
                    continue;
                }
            }

            if (!bestResult) {
                throw new Error('No successful optimization runs completed');
            }

            // Test best parameters on out-of-sample data
            console.log('Testing best parameters on out-of-sample data...');
            const testConfig = this.createStrategyConfig(config, bestResult.parameters, testPeriod);
            const testResult = await backtestRunner.runBacktest(testConfig, { 
                logSignals: false, 
                verbose: false 
            });

            const optimizationResult = {
                success: true,
                method,
                iterations: paramCombinations.length,
                objective,
                bestParams: bestResult.parameters,
                trainMetrics: bestResult.trainMetrics,
                oosMetrics: testResult.success ? testResult.metrics : null,
                trainRunId: bestResult.trainRunId,
                testRunId: testResult.success ? testResult.runId : null,
                summary: {
                    trainObjective: bestResult.objective,
                    oosObjective: testResult.success ? 
                        this.calculateObjective(testResult.metrics, objective) : null,
                    improvement: this.calculateImprovement(config, bestResult.parameters),
                    robustness: testResult.success ? 
                        this.calculateRobustness(bestResult.trainMetrics, testResult.metrics) : null
                },
                allResults: results.slice(0, 10) // Return top 10 results
            };

            console.log(`Optimization completed. Best ${objective}: ${bestResult.objective.toFixed(4)}`);
            return optimizationResult;

        } catch (error) {
            console.error('Optimization failed:', error);
            return {
                success: false,
                error: error.message,
                method,
                iterations: 0
            };
        }
    }

    // Generate parameter combinations based on method
    generateParameterCombinations(config, paramRanges, method, iterations) {
        const baseParams = this.extractOptimizableParams(config);
        const ranges = { ...this.getDefaultRanges(), ...paramRanges };
        
        if (method === 'random') {
            return this.generateRandomCombinations(baseParams, ranges, iterations);
        } else if (method === 'grid') {
            return this.generateGridCombinations(baseParams, ranges, iterations);
        }
        
        throw new Error(`Unsupported optimization method: ${method}`);
    }

    // Extract parameters that can be optimized
    extractOptimizableParams(config) {
        const params = {};
        
        // Extract from indicators
        if (config.parameters?.indicators) {
            for (const [name, indicatorConfig] of Object.entries(config.parameters.indicators)) {
                if (indicatorConfig.type === 'ema') {
                    params[`${name}_period`] = indicatorConfig.period || 14;
                } else if (indicatorConfig.type === 'rsi') {
                    params[`${name}_period`] = indicatorConfig.period || 14;
                } else if (indicatorConfig.type === 'macd') {
                    params[`${name}_fast`] = indicatorConfig.fast_period || 12;
                    params[`${name}_slow`] = indicatorConfig.slow_period || 26;
                    params[`${name}_signal`] = indicatorConfig.signal_period || 9;
                }
            }
        }

        // Extract risk management parameters
        if (config.parameters) {
            if (config.parameters.risk_fraction) {
                params.risk_fraction = config.parameters.risk_fraction;
            }
            if (config.parameters.stop_loss_pct) {
                params.stop_loss_pct = config.parameters.stop_loss_pct;
            }
            if (config.parameters.take_profit_pct) {
                params.take_profit_pct = config.parameters.take_profit_pct;
            }
        }

        return params;
    }

    // Get default parameter ranges
    getDefaultRanges() {
        return {
            // EMA periods
            ema_fast_period: { min: 5, max: 20, type: 'integer' },
            ema_slow_period: { min: 15, max: 50, type: 'integer' },
            
            // RSI parameters
            rsi_period: { min: 7, max: 21, type: 'integer' },
            
            // MACD parameters
            macd_fast: { min: 8, max: 16, type: 'integer' },
            macd_slow: { min: 20, max: 35, type: 'integer' },
            macd_signal: { min: 7, max: 12, type: 'integer' },
            
            // Risk management
            risk_fraction: { min: 0.01, max: 0.05, type: 'float' },
            stop_loss_pct: { min: 0.005, max: 0.03, type: 'float' },
            take_profit_pct: { min: 0.01, max: 0.08, type: 'float' }
        };
    }

    // Generate random parameter combinations
    generateRandomCombinations(baseParams, ranges, iterations) {
        const combinations = [];
        
        for (let i = 0; i < iterations; i++) {
            const params = { ...baseParams };
            
            for (const [paramName, range] of Object.entries(ranges)) {
                if (paramName in params) {
                    if (range.type === 'integer') {
                        params[paramName] = Math.floor(Math.random() * (range.max - range.min + 1)) + range.min;
                    } else {
                        params[paramName] = Math.random() * (range.max - range.min) + range.min;
                    }
                }
            }
            
            combinations.push(params);
        }
        
        return combinations;
    }

    // Generate grid search combinations
    generateGridCombinations(baseParams, ranges, maxIterations) {
        const paramNames = Object.keys(baseParams);
        const paramValues = {};
        
        // Calculate grid points per parameter
        const pointsPerParam = Math.max(2, Math.floor(Math.pow(maxIterations, 1 / paramNames.length)));
        
        for (const paramName of paramNames) {
            const range = ranges[paramName];
            if (!range) continue;
            
            const values = [];
            if (range.type === 'integer') {
                const step = Math.max(1, Math.floor((range.max - range.min) / (pointsPerParam - 1)));
                for (let i = 0; i < pointsPerParam; i++) {
                    values.push(Math.min(range.max, range.min + i * step));
                }
            } else {
                const step = (range.max - range.min) / (pointsPerParam - 1);
                for (let i = 0; i < pointsPerParam; i++) {
                    values.push(range.min + i * step);
                }
            }
            paramValues[paramName] = values;
        }
        
        // Generate all combinations
        const combinations = [];
        this.generateCartesianProduct(paramValues, baseParams, combinations);
        
        // Limit to maxIterations
        return combinations.slice(0, maxIterations);
    }

    // Helper for grid search cartesian product
    generateCartesianProduct(paramValues, baseParams, combinations, current = {}, index = 0) {
        const paramNames = Object.keys(paramValues);
        
        if (index === paramNames.length) {
            combinations.push({ ...baseParams, ...current });
            return;
        }
        
        const paramName = paramNames[index];
        const values = paramValues[paramName];
        
        for (const value of values) {
            current[paramName] = value;
            this.generateCartesianProduct(paramValues, baseParams, combinations, current, index + 1);
        }
    }

    // Create strategy configuration with optimized parameters
    createStrategyConfig(baseConfig, params, period) {
        const config = JSON.parse(JSON.stringify(baseConfig));
        
        // Update dataset period
        config.dataset = {
            ...config.dataset,
            start: period.start,
            end: period.end
        };
        
        // Update parameters
        if (!config.parameters) config.parameters = {};
        if (!config.parameters.indicators) config.parameters.indicators = {};
        
        // Apply optimized parameters
        for (const [paramName, value] of Object.entries(params)) {
            if (paramName.includes('_period')) {
                const indicatorName = paramName.replace('_period', '');
                if (config.parameters.indicators[indicatorName]) {
                    config.parameters.indicators[indicatorName].period = value;
                }
            } else if (paramName.includes('_fast')) {
                const indicatorName = paramName.replace('_fast', '');
                if (config.parameters.indicators[indicatorName]) {
                    config.parameters.indicators[indicatorName].fast_period = value;
                }
            } else if (paramName.includes('_slow')) {
                const indicatorName = paramName.replace('_slow', '');
                if (config.parameters.indicators[indicatorName]) {
                    config.parameters.indicators[indicatorName].slow_period = value;
                }
            } else if (paramName.includes('_signal')) {
                const indicatorName = paramName.replace('_signal', '');
                if (config.parameters.indicators[indicatorName]) {
                    config.parameters.indicators[indicatorName].signal_period = value;
                }
            } else {
                // Direct parameter
                config.parameters[paramName] = value;
            }
        }
        
        return config;
    }

    // Calculate objective function value
    calculateObjective(metrics, objective) {
        switch (objective) {
            case 'sharpe_ratio':
                return metrics.sharpeRatio || 0;
            case 'profit_factor':
                return metrics.profitFactor || 0;
            case 'net_pnl':
                return metrics.netPnl || 0;
            case 'win_rate':
                return metrics.winRate || 0;
            case 'calmar_ratio':
                return metrics.maxDrawdown > 0 ? (metrics.netPnl || 0) / metrics.maxDrawdown : 0;
            default:
                return metrics.sharpeRatio || 0;
        }
    }

    // Calculate improvement over base parameters
    calculateImprovement(baseConfig, optimizedParams) {
        // Simple improvement metric based on parameter changes
        let changes = 0;
        const baseParams = this.extractOptimizableParams(baseConfig);
        
        for (const [key, value] of Object.entries(optimizedParams)) {
            if (baseParams[key] !== value) {
                changes++;
            }
        }
        
        return changes / Object.keys(baseParams).length;
    }

    // Calculate robustness (how well in-sample performance translates to out-of-sample)
    calculateRobustness(trainMetrics, testMetrics) {
        const trainPnl = trainMetrics.netPnl || 0;
        const testPnl = testMetrics.netPnl || 0;
        
        if (trainPnl === 0) return 0;
        
        // Robustness score: how close test performance is to train performance
        const ratio = testPnl / trainPnl;
        return Math.max(0, Math.min(1, ratio)); // Clamp between 0 and 1
    }
}

// Export singleton instance
export default new ParameterOptimizer();