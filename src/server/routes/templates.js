// Templates API Routes
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import yaml from 'js-yaml';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = express.Router();

// Get templates directory path
const getTemplatesDir = () => {
    return path.resolve(__dirname, '../../../strategies/templates');
};

// GET /api/templates - Get all templates grouped by category
router.get('/', async (req, res) => {
    try {
        const templatesDir = getTemplatesDir();
        const result = {
            scalping: [],
            intraday: [],
            swing: []
        };

        const categories = ['scalping', 'intraday', 'swing'];
        
        for (const category of categories) {
            const categoryDir = path.join(templatesDir, category);
            
            if (fs.existsSync(categoryDir)) {
                const files = fs.readdirSync(categoryDir).filter(f => f.endsWith('.yaml') || f.endsWith('.yml'));
                
                for (const file of files) {
                    try {
                        const filePath = path.join(categoryDir, file);
                        const content = fs.readFileSync(filePath, 'utf8');
                        const template = yaml.load(content);
                        
                        result[category].push({
                            id: path.basename(file, path.extname(file)),
                            filename: file,
                            path: `${category}/${file}`,
                            name: template.name || file,
                            description: template.description || '',
                            category: template.category || category,
                            timeframes: template.timeframes || [],
                            parameters: template.parameters || {},
                            signals: template.signals || {}
                        });
                    } catch (error) {
                        console.warn(`Failed to load template ${file}:`, error.message);
                    }
                }
            }
        }

        const totalCount = result.scalping.length + result.intraday.length + result.swing.length;

        res.json({
            success: true,
            data: result,
            count: {
                scalping: result.scalping.length,
                intraday: result.intraday.length,
                swing: result.swing.length,
                total: totalCount
            }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Failed to load templates',
            message: error.message
        });
    }
});

// GET /api/templates/:category - Get templates for specific category
router.get('/:category', async (req, res) => {
    try {
        const { category } = req.params;
        
        if (!['scalping', 'intraday', 'swing'].includes(category)) {
            return res.status(400).json({
                success: false,
                error: 'Invalid category',
                message: 'Category must be one of: scalping, intraday, swing'
            });
        }

        const templatesDir = getTemplatesDir();
        const categoryDir = path.join(templatesDir, category);
        const templates = [];

        if (fs.existsSync(categoryDir)) {
            const files = fs.readdirSync(categoryDir).filter(f => f.endsWith('.yaml') || f.endsWith('.yml'));
            
            for (const file of files) {
                try {
                    const filePath = path.join(categoryDir, file);
                    const content = fs.readFileSync(filePath, 'utf8');
                    const template = yaml.load(content);
                    
                    templates.push({
                        id: path.basename(file, path.extname(file)),
                        filename: file,
                        path: `${category}/${file}`,
                        name: template.name || file,
                        description: template.description || '',
                        category: template.category || category,
                        timeframes: template.timeframes || [],
                        parameters: template.parameters || {},
                        signals: template.signals || {}
                    });
                } catch (error) {
                    console.warn(`Failed to load template ${file}:`, error.message);
                }
            }
        }

        res.json({
            success: true,
            data: templates,
            category: category,
            count: templates.length
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Failed to load category templates',
            message: error.message
        });
    }
});

// GET /api/templates/:category/:id - Get specific template
router.get('/:category/:id', async (req, res) => {
    try {
        const { category, id } = req.params;
        
        if (!['scalping', 'intraday', 'swing'].includes(category)) {
            return res.status(400).json({
                success: false,
                error: 'Invalid category',
                message: 'Category must be one of: scalping, intraday, swing'
            });
        }

        const templatesDir = getTemplatesDir();
        const templatePath = path.join(templatesDir, category, `${id}.yaml`);
        
        if (!fs.existsSync(templatePath)) {
            // Try .yml extension as fallback
            const altPath = path.join(templatesDir, category, `${id}.yml`);
            if (!fs.existsSync(altPath)) {
                return res.status(404).json({
                    success: false,
                    error: 'Template not found',
                    category: category,
                    id: id
                });
            }
            templatePath = altPath;
        }

        const content = fs.readFileSync(templatePath, 'utf8');
        const template = yaml.load(content);

        res.json({
            success: true,
            data: {
                id: id,
                category: category,
                path: `${category}/${id}.yaml`,
                ...template
            }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Failed to load template',
            message: error.message
        });
    }
});

export default router;