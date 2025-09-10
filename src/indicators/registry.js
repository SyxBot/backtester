// Indicators Registry
// Manages built-in and custom indicators with metadata and safe loading

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class IndicatorRegistry {
    constructor() {
        this.indicators = new Map();
        this.loadBuiltins();
        this.loadCustom();
    }

    // Load built-in indicators
    async loadBuiltins() {
        const builtinsDir = path.join(__dirname, 'builtins');
        try {
            const files = fs.readdirSync(builtinsDir).filter(f => f.endsWith('.js'));
            
            for (const file of files) {
                try {
                    const module = await import(path.join(builtinsDir, file));
                    const indicator = module.default || module;
                    
                    if (this.validateIndicator(indicator)) {
                        this.indicators.set(indicator.name, {
                            ...indicator,
                            type: 'builtin',
                            path: path.join(builtinsDir, file)
                        });
                    }
                } catch (error) {
                    console.warn(`Failed to load builtin indicator ${file}:`, error.message);
                }
            }
        } catch (error) {
            console.warn('Failed to load builtin indicators:', error.message);
        }
    }

    // Load custom indicators from custom directory
    async loadCustom() {
        const customDir = path.join(__dirname, 'custom');
        try {
            if (!fs.existsSync(customDir)) {
                fs.mkdirSync(customDir, { recursive: true });
                return;
            }

            const files = fs.readdirSync(customDir).filter(f => f.endsWith('.js'));
            
            for (const file of files) {
                try {
                    const module = await import(path.join(customDir, file));
                    const indicator = module.default || module;
                    
                    if (this.validateIndicator(indicator)) {
                        this.indicators.set(indicator.name, {
                            ...indicator,
                            type: 'custom',
                            path: path.join(customDir, file),
                            filename: file
                        });
                    }
                } catch (error) {
                    console.warn(`Failed to load custom indicator ${file}:`, error.message);
                }
            }
        } catch (error) {
            console.warn('Failed to load custom indicators:', error.message);
        }
    }

    // Validate indicator structure
    validateIndicator(indicator) {
        if (!indicator || typeof indicator !== 'object') {
            return false;
        }

        const required = ['name', 'inputs', 'params', 'output', 'calculate'];
        for (const field of required) {
            if (!(field in indicator)) {
                console.warn(`Indicator missing required field: ${field}`);
                return false;
            }
        }

        if (typeof indicator.calculate !== 'function') {
            console.warn('Indicator calculate must be a function');
            return false;
        }

        return true;
    }

    // Get all indicators grouped by type
    getAll() {
        const result = {
            builtin: [],
            custom: []
        };

        for (const [name, indicator] of this.indicators) {
            const info = {
                name: indicator.name,
                description: indicator.description || '',
                inputs: indicator.inputs,
                params: indicator.params,
                output: indicator.output,
                category: indicator.category || 'technical'
            };

            if (indicator.type === 'builtin') {
                result.builtin.push(info);
            } else {
                result.custom.push({
                    ...info,
                    filename: indicator.filename
                });
            }
        }

        return result;
    }

    // Get specific indicator
    get(name) {
        return this.indicators.get(name);
    }

    // Import a custom indicator
    async importIndicator(filename, content) {
        const customDir = path.join(__dirname, 'custom');
        
        // Ensure custom directory exists
        if (!fs.existsSync(customDir)) {
            fs.mkdirSync(customDir, { recursive: true });
        }

        // Validate filename (security check)
        if (!filename.endsWith('.js') || filename.includes('/') || filename.includes('\\')) {
            throw new Error('Invalid filename. Must be a .js file without path separators');
        }

        // Basic content validation
        if (!content.includes('calculate') || !content.includes('export')) {
            throw new Error('Indicator must export a calculate function');
        }

        // Write file safely
        const filePath = path.join(customDir, filename);
        fs.writeFileSync(filePath, content, 'utf8');

        try {
            // Try to load and validate the indicator
            // Use timestamp to avoid module caching
            const moduleUrl = `${filePath}?t=${Date.now()}`;
            const module = await import(moduleUrl);
            const indicator = module.default || module;

            if (!this.validateIndicator(indicator)) {
                // Remove invalid file
                fs.unlinkSync(filePath);
                throw new Error('Indicator failed validation');
            }

            // Add to registry
            this.indicators.set(indicator.name, {
                ...indicator,
                type: 'custom',
                path: filePath,
                filename: filename
            });

            return {
                success: true,
                name: indicator.name,
                message: 'Indicator imported successfully'
            };

        } catch (error) {
            // Clean up on error
            if (fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
            }
            throw new Error(`Failed to import indicator: ${error.message}`);
        }
    }

    // Remove custom indicator
    removeIndicator(name) {
        const indicator = this.indicators.get(name);
        
        if (!indicator) {
            throw new Error('Indicator not found');
        }

        if (indicator.type === 'builtin') {
            throw new Error('Cannot remove built-in indicators');
        }

        // Remove file
        if (fs.existsSync(indicator.path)) {
            fs.unlinkSync(indicator.path);
        }

        // Remove from registry
        this.indicators.delete(name);

        return { success: true, message: 'Indicator removed successfully' };
    }

    // Calculate indicator values
    calculate(name, data, params = {}) {
        const indicator = this.indicators.get(name);
        
        if (!indicator) {
            throw new Error(`Indicator not found: ${name}`);
        }

        try {
            return indicator.calculate(data, params);
        } catch (error) {
            throw new Error(`Error calculating ${name}: ${error.message}`);
        }
    }
}

// Singleton instance
const registry = new IndicatorRegistry();

export default registry;