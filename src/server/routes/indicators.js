// Indicators API Routes
import express from 'express';
import multer from 'multer';
import path from 'path';
import registry from '../../indicators/registry.js';

const router = express.Router();

// Configure multer for file uploads (memory storage for validation)
const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 1024 * 1024, // 1MB limit
        files: 1
    },
    fileFilter: (req, file, cb) => {
        if (file.mimetype === 'application/javascript' || 
            file.mimetype === 'text/javascript' ||
            file.originalname.endsWith('.js')) {
            cb(null, true);
        } else {
            cb(new Error('Only JavaScript files are allowed'), false);
        }
    }
});

// GET /api/indicators - Get all indicators (built-in + custom)
router.get('/', async (req, res) => {
    try {
        const indicators = registry.getAll();
        res.json({
            success: true,
            data: indicators,
            count: {
                builtin: indicators.builtin.length,
                custom: indicators.custom.length,
                total: indicators.builtin.length + indicators.custom.length
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Failed to retrieve indicators',
            message: error.message
        });
    }
});

// GET /api/indicators/:name - Get specific indicator details
router.get('/:name', async (req, res) => {
    try {
        const indicator = registry.get(req.params.name);
        
        if (!indicator) {
            return res.status(404).json({
                success: false,
                error: 'Indicator not found',
                name: req.params.name
            });
        }

        res.json({
            success: true,
            data: {
                name: indicator.name,
                description: indicator.description,
                category: indicator.category,
                inputs: indicator.inputs,
                params: indicator.params,
                output: indicator.output,
                type: indicator.type
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Failed to retrieve indicator',
            message: error.message
        });
    }
});

// POST /api/indicators/import - Import custom indicator
router.post('/import', upload.single('indicator'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                error: 'No file uploaded',
                message: 'Please upload a JavaScript file containing the indicator'
            });
        }

        const filename = req.file.originalname;
        const content = req.file.buffer.toString('utf8');

        // Basic security validation
        if (content.includes('require(') && !content.includes('import')) {
            return res.status(400).json({
                success: false,
                error: 'Invalid indicator format',
                message: 'Indicator must use ES6 import/export syntax'
            });
        }

        // Check for potentially dangerous functions
        const dangerousPatterns = [
            /eval\s*\(/,
            /Function\s*\(/,
            /process\./,
            /require\s*\(/,
            /fs\./,
            /child_process/,
            /__dirname/,
            /__filename/
        ];

        for (const pattern of dangerousPatterns) {
            if (pattern.test(content)) {
                return res.status(400).json({
                    success: false,
                    error: 'Security violation',
                    message: 'Indicator contains prohibited functions or patterns'
                });
            }
        }

        const result = await registry.importIndicator(filename, content);
        
        res.json({
            success: true,
            message: result.message,
            data: {
                name: result.name,
                filename: filename
            }
        });

    } catch (error) {
        res.status(400).json({
            success: false,
            error: 'Failed to import indicator',
            message: error.message
        });
    }
});

// DELETE /api/indicators/:name - Remove custom indicator
router.delete('/:name', async (req, res) => {
    try {
        const result = registry.removeIndicator(req.params.name);
        
        res.json({
            success: true,
            message: result.message,
            name: req.params.name
        });

    } catch (error) {
        res.status(400).json({
            success: false,
            error: 'Failed to remove indicator',
            message: error.message,
            name: req.params.name
        });
    }
});

// POST /api/indicators/:name/calculate - Calculate indicator values
router.post('/:name/calculate', async (req, res) => {
    try {
        const { name } = req.params;
        const { data, params = {} } = req.body;

        if (!data) {
            return res.status(400).json({
                success: false,
                error: 'Missing data',
                message: 'Please provide price data for calculation'
            });
        }

        const result = registry.calculate(name, data, params);
        
        res.json({
            success: true,
            data: result,
            indicator: name,
            params: params
        });

    } catch (error) {
        res.status(400).json({
            success: false,
            error: 'Calculation failed',
            message: error.message,
            indicator: req.params.name
        });
    }
});

export default router;