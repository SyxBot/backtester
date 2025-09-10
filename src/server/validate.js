// Strategy Validation System
import yaml from 'js-yaml';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import registry from '../indicators/registry.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class StrategyValidator {
    constructor() {
        this.schema = this.loadSchema();
    }

    loadSchema() {
        try {
            const schemaPath = path.resolve(__dirname, '../../strategies/schema.yaml');
            const content = fs.readFileSync(schemaPath, 'utf8');
            return yaml.load(content);
        } catch (error) {
            console.warn('Failed to load schema:', error.message);
            return null;
        }
    }

    // Validate and merge template + overrides + indicators
    async validateAndMerge(templateData, overrides = {}, indicatorOverrides = {}) {
        const errors = [];
        const warnings = [];

        try {
            // Start with template as base
            const mergedConfig = JSON.parse(JSON.stringify(templateData));

            // Apply parameter overrides
            if (overrides.parameters) {
                mergedConfig.parameters = {
                    ...mergedConfig.parameters,
                    ...overrides.parameters
                };
            }

            // Apply indicator overrides
            if (indicatorOverrides && Object.keys(indicatorOverrides).length > 0) {
                if (!mergedConfig.parameters.indicators) {
                    mergedConfig.parameters.indicators = {};
                }
                
                for (const [name, config] of Object.entries(indicatorOverrides)) {
                    mergedConfig.parameters.indicators[name] = {
                        ...mergedConfig.parameters.indicators[name],
                        ...config
                    };
                }
            }

            // Validate basic structure
            const structureErrors = this.validateStructure(mergedConfig);
            errors.push(...structureErrors);

            // Validate indicators exist and are properly configured
            const indicatorErrors = await this.validateIndicators(mergedConfig);
            errors.push(...indicatorErrors.errors);
            warnings.push(...indicatorErrors.warnings);

            // Validate parameter bounds
            const paramErrors = this.validateParameters(mergedConfig);
            errors.push(...paramErrors);

            // Validate signal logic
            const signalErrors = this.validateSignals(mergedConfig);
            errors.push(...signalErrors);

            return {
                ok: errors.length === 0,
                errors,
                warnings,
                mergedConfig: errors.length === 0 ? mergedConfig : null
            };

        } catch (error) {
            return {
                ok: false,
                errors: [`Validation failed: ${error.message}`],
                warnings: [],
                mergedConfig: null
            };
        }
    }

    validateStructure(config) {
        const errors = [];

        // Check required fields
        const required = ['name', 'category', 'parameters', 'signals'];
        for (const field of required) {
            if (!(field in config)) {
                errors.push(`Missing required field: ${field}`);
            }
        }

        // Validate category
        if (config.category && !['scalping', 'intraday', 'swing'].includes(config.category)) {
            errors.push(`Invalid category: ${config.category}. Must be scalping, intraday, or swing`);
        }

        // Validate signals structure
        if (config.signals) {
            if (!config.signals.entry) {
                errors.push('Missing signals.entry configuration');
            } else {
                if (!config.signals.entry.long && !config.signals.entry.short) {
                    errors.push('Must define at least one entry condition (long or short)');
                }
            }

            if (!config.signals.exit) {
                errors.push('Missing signals.exit configuration');
            }
        }

        return errors;
    }

    async validateIndicators(config) {
        const errors = [];
        const warnings = [];

        if (!config.parameters || !config.parameters.indicators) {
            warnings.push('No indicators defined in strategy');
            return { errors, warnings };
        }

        const indicators = config.parameters.indicators;
        
        for (const [name, indicatorConfig] of Object.entries(indicators)) {
            // Check if indicator exists in registry
            const indicator = registry.get(indicatorConfig.type);
            
            if (!indicator) {
                errors.push(`Unknown indicator type: ${indicatorConfig.type} for ${name}`);
                continue;
            }

            // Validate indicator parameters
            if (indicator.params) {
                for (const [paramName, paramDef] of Object.entries(indicator.params)) {
                    const value = indicatorConfig[paramName];
                    
                    if (value !== undefined) {
                        // Check type
                        if (paramDef.type === 'integer' && !Number.isInteger(value)) {
                            errors.push(`${name}.${paramName} must be an integer`);
                        }
                        
                        if (paramDef.type === 'number' && typeof value !== 'number') {
                            errors.push(`${name}.${paramName} must be a number`);
                        }

                        // Check bounds
                        if (typeof value === 'number') {
                            if (paramDef.min !== undefined && value < paramDef.min) {
                                errors.push(`${name}.${paramName} (${value}) below minimum (${paramDef.min})`);
                            }
                            if (paramDef.max !== undefined && value > paramDef.max) {
                                errors.push(`${name}.${paramName} (${value}) above maximum (${paramDef.max})`);
                            }
                        }
                    }
                }
            }

            // Check if indicator inputs are compatible
            if (indicator.inputs) {
                const requiredInputs = indicator.inputs;
                const availableInputs = ['open', 'high', 'low', 'close', 'volume'];
                
                for (const input of requiredInputs) {
                    if (!availableInputs.includes(input)) {
                        warnings.push(`Indicator ${name} requires ${input} data which may not be available`);
                    }
                }
            }
        }

        return { errors, warnings };
    }

    validateParameters(config) {
        const errors = [];

        if (!config.parameters) {
            return errors;
        }

        const params = config.parameters;

        // Validate risk management parameters
        if (params.risk_fraction !== undefined) {
            if (typeof params.risk_fraction !== 'number' || params.risk_fraction <= 0 || params.risk_fraction > 1) {
                errors.push('risk_fraction must be between 0 and 1');
            }
        }

        if (params.stop_loss_pct !== undefined) {
            if (typeof params.stop_loss_pct !== 'number' || params.stop_loss_pct <= 0 || params.stop_loss_pct > 0.5) {
                errors.push('stop_loss_pct must be between 0 and 0.5');
            }
        }

        if (params.take_profit_pct !== undefined) {
            if (typeof params.take_profit_pct !== 'number' || params.take_profit_pct <= 0) {
                errors.push('take_profit_pct must be positive');
            }
        }

        if (params.max_positions !== undefined) {
            if (!Number.isInteger(params.max_positions) || params.max_positions < 1 || params.max_positions > 10) {
                errors.push('max_positions must be an integer between 1 and 10');
            }
        }

        return errors;
    }

    validateSignals(config) {
        const errors = [];

        if (!config.signals) {
            return errors;
        }

        const { entry, exit } = config.signals;

        // Validate entry signals
        if (entry) {
            if (entry.long) {
                const longErrors = this.validateSignalConditions(entry.long, 'entry.long');
                errors.push(...longErrors);
            }
            
            if (entry.short) {
                const shortErrors = this.validateSignalConditions(entry.short, 'entry.short');
                errors.push(...shortErrors);
            }
        }

        // Validate exit signals
        if (exit && exit.conditions) {
            const exitErrors = this.validateSignalConditions(exit.conditions, 'exit.conditions');
            errors.push(...exitErrors);
        }

        return errors;
    }

    validateSignalConditions(conditions, context) {
        const errors = [];

        if (!Array.isArray(conditions)) {
            errors.push(`${context} must be an array of conditions`);
            return errors;
        }

        const validOperators = ['>', '<', '>=', '<=', '==', '!=', 'crosses_above', 'crosses_below'];

        for (let i = 0; i < conditions.length; i++) {
            const condition = conditions[i];
            
            if (!condition.indicator) {
                errors.push(`${context}[${i}]: missing indicator field`);
            }
            
            if (!condition.operator) {
                errors.push(`${context}[${i}]: missing operator field`);
            } else if (!validOperators.includes(condition.operator)) {
                errors.push(`${context}[${i}]: invalid operator ${condition.operator}. Must be one of: ${validOperators.join(', ')}`);
            }
            
            if (condition.value === undefined) {
                errors.push(`${context}[${i}]: missing value field`);
            }
        }

        return errors;
    }

    // Validate complete strategy configuration for backtesting
    validateForBacktest(config) {
        const errors = [];

        // Check required fields for backtesting
        if (!config.dataset) {
            errors.push('Missing dataset configuration');
        } else {
            const { source, symbol, interval, start, end } = config.dataset;
            
            if (!source || !['binance', 'kraken'].includes(source)) {
                errors.push('Dataset source must be binance or kraken');
            }
            
            if (!symbol) {
                errors.push('Dataset symbol is required');
            }
            
            if (!interval) {
                errors.push('Dataset interval is required');
            }
            
            if (!start || !end) {
                errors.push('Dataset start and end dates are required');
            }
        }

        if (!config.engine) {
            errors.push('Missing engine configuration');
        } else {
            const { balance, fee, slip } = config.engine;
            
            if (typeof balance !== 'number' || balance <= 0) {
                errors.push('Engine balance must be a positive number');
            }
            
            if (fee !== undefined && (typeof fee !== 'number' || fee < 0)) {
                errors.push('Engine fee must be a non-negative number');
            }
            
            if (slip !== undefined && (typeof slip !== 'number' || slip < 0)) {
                errors.push('Engine slippage must be a non-negative number');
            }
        }

        return errors;
    }
}

// Export singleton instance
export default new StrategyValidator();