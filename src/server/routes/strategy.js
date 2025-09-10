// Strategy Management API Routes
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import yaml from 'js-yaml';
import validator from '../validate.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = express.Router();

// Get user strategies directory
const getUserStrategiesDir = () => {
    return path.resolve(__dirname, '../../../strategies/user');
};

// Ensure user strategies directory exists
const ensureUserStrategiesDir = () => {
    const dir = getUserStrategiesDir();
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
    return dir;
};

// POST /api/strategy/validate - Validate strategy configuration
router.post('/validate', async (req, res) => {
    try {
        const { template, overrides, indicators } = req.body;

        if (!template) {
            return res.status(400).json({
                ok: false,
                errors: ['Template data is required'],
                warnings: []
            });
        }

        const result = await validator.validateAndMerge(
            template, 
            overrides || {}, 
            indicators || {}
        );

        res.json(result);

    } catch (error) {
        res.status(500).json({
            ok: false,
            errors: [`Validation failed: ${error.message}`],
            warnings: [],
            mergedConfig: null
        });
    }
});

// POST /api/strategy/save - Save strategy configuration
router.post('/save', async (req, res) => {
    try {
        const { name, config } = req.body;

        if (!name || !config) {
            return res.status(400).json({
                success: false,
                error: 'Name and config are required'
            });
        }

        // Sanitize filename
        const sanitizedName = name.replace(/[^a-zA-Z0-9_-]/g, '_');
        if (sanitizedName !== name) {
            return res.status(400).json({
                success: false,
                error: 'Strategy name contains invalid characters. Use only letters, numbers, underscores, and hyphens.'
            });
        }

        const userDir = ensureUserStrategiesDir();
        const filePath = path.join(userDir, `${sanitizedName}.json`);

        // Check if strategy already exists
        if (fs.existsSync(filePath)) {
            return res.status(409).json({
                success: false,
                error: 'Strategy with this name already exists',
                name: sanitizedName
            });
        }

        // Add metadata
        const strategyData = {
            ...config,
            metadata: {
                name: name,
                created: new Date().toISOString(),
                version: '1.0.0',
                id: sanitizedName
            }
        };

        // Save strategy
        fs.writeFileSync(filePath, JSON.stringify(strategyData, null, 2), 'utf8');

        res.json({
            success: true,
            message: 'Strategy saved successfully',
            name: name,
            id: sanitizedName,
            path: `user/${sanitizedName}.json`
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Failed to save strategy',
            message: error.message
        });
    }
});

// GET /api/strategy/list - List all saved strategies
router.get('/list', async (req, res) => {
    try {
        const userDir = getUserStrategiesDir();
        const strategies = [];

        if (fs.existsSync(userDir)) {
            const files = fs.readdirSync(userDir).filter(f => f.endsWith('.json'));
            
            for (const file of files) {
                try {
                    const filePath = path.join(userDir, file);
                    const content = fs.readFileSync(filePath, 'utf8');
                    const strategy = JSON.parse(content);
                    
                    strategies.push({
                        id: path.basename(file, '.json'),
                        name: strategy.metadata?.name || strategy.name || file,
                        description: strategy.description || '',
                        category: strategy.category || 'custom',
                        created: strategy.metadata?.created || '',
                        version: strategy.metadata?.version || '1.0.0',
                        path: `user/${file}`
                    });
                } catch (error) {
                    console.warn(`Failed to load strategy ${file}:`, error.message);
                }
            }
        }

        res.json({
            success: true,
            data: strategies,
            count: strategies.length
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Failed to list strategies',
            message: error.message
        });
    }
});

// GET /api/strategy/:name - Get specific strategy
router.get('/:name', async (req, res) => {
    try {
        const { name } = req.params;
        const userDir = getUserStrategiesDir();
        const filePath = path.join(userDir, `${name}.json`);

        if (!fs.existsSync(filePath)) {
            return res.status(404).json({
                success: false,
                error: 'Strategy not found',
                name: name
            });
        }

        const content = fs.readFileSync(filePath, 'utf8');
        const strategy = JSON.parse(content);

        res.json({
            success: true,
            data: strategy
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Failed to load strategy',
            message: error.message
        });
    }
});

// PUT /api/strategy/:name - Update existing strategy
router.put('/:name', async (req, res) => {
    try {
        const { name } = req.params;
        const { config } = req.body;

        if (!config) {
            return res.status(400).json({
                success: false,
                error: 'Config is required'
            });
        }

        const userDir = ensureUserStrategiesDir();
        const filePath = path.join(userDir, `${name}.json`);

        if (!fs.existsSync(filePath)) {
            return res.status(404).json({
                success: false,
                error: 'Strategy not found',
                name: name
            });
        }

        // Load existing strategy to preserve metadata
        const existingContent = fs.readFileSync(filePath, 'utf8');
        const existingStrategy = JSON.parse(existingContent);

        // Update strategy with new config
        const updatedStrategy = {
            ...config,
            metadata: {
                ...existingStrategy.metadata,
                modified: new Date().toISOString(),
                version: incrementVersion(existingStrategy.metadata?.version || '1.0.0')
            }
        };

        fs.writeFileSync(filePath, JSON.stringify(updatedStrategy, null, 2), 'utf8');

        res.json({
            success: true,
            message: 'Strategy updated successfully',
            name: name,
            version: updatedStrategy.metadata.version
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Failed to update strategy',
            message: error.message
        });
    }
});

// DELETE /api/strategy/:name - Delete strategy
router.delete('/:name', async (req, res) => {
    try {
        const { name } = req.params;
        const userDir = getUserStrategiesDir();
        const filePath = path.join(userDir, `${name}.json`);

        if (!fs.existsSync(filePath)) {
            return res.status(404).json({
                success: false,
                error: 'Strategy not found',
                name: name
            });
        }

        fs.unlinkSync(filePath);

        res.json({
            success: true,
            message: 'Strategy deleted successfully',
            name: name
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Failed to delete strategy',
            message: error.message
        });
    }
});

// Helper function to increment version
function incrementVersion(version) {
    const parts = version.split('.').map(Number);
    parts[2] = (parts[2] || 0) + 1;
    return parts.join('.');
}

export default router;