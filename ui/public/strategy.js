// Strategy Builder JavaScript
class StrategyBuilder {
    constructor() {
        this.selectedTemplate = null;
        this.selectedIndicators = new Set();
        this.currentConfig = {};
        this.templates = [];
        this.indicators = [];
        
        this.initializeElements();
        this.attachEventListeners();
        this.loadInitialData();
    }

    initializeElements() {
        this.elements = {
            // Template elements
            scalpingTemplates: document.getElementById('scalping-templates'),
            intradayTemplates: document.getElementById('intraday-templates'),
            swingTemplates: document.getElementById('swing-templates'),
            loadTemplateBtn: document.getElementById('load-template-btn'),
            
            // Parameters
            parametersEditor: document.getElementById('parameters-editor'),
            
            // Indicators
            indicatorPalette: document.querySelector('.indicator-palette'),
            addIndicatorBtn: document.getElementById('add-indicator-btn'),
            
            // Actions
            saveStrategyBtn: document.getElementById('save-strategy-btn'),
            runBacktestBtn: document.getElementById('run-backtest-btn'),
            optimizeBtn: document.getElementById('optimize-btn'),
            
            // Results
            resultsOutput: document.getElementById('results-output'),
            
            // Modal
            saveModal: document.getElementById('save-modal'),
            strategyNameInput: document.getElementById('strategy-name-input'),
            confirmSaveBtn: document.getElementById('confirm-save-btn'),
            cancelSaveBtn: document.getElementById('cancel-save-btn')
        };
    }

    attachEventListeners() {
        // Template loading
        this.elements.loadTemplateBtn.addEventListener('click', () => this.loadSelectedTemplate());
        
        // Indicator selection
        this.elements.indicatorPalette.addEventListener('click', (e) => this.toggleIndicator(e));
        this.elements.addIndicatorBtn.addEventListener('click', () => this.addSelectedIndicators());
        
        // Actions
        this.elements.saveStrategyBtn.addEventListener('click', () => this.showSaveModal());
        this.elements.runBacktestBtn.addEventListener('click', () => this.runBacktest());
        this.elements.optimizeBtn.addEventListener('click', () => this.optimize());
        
        // Modal
        this.elements.confirmSaveBtn.addEventListener('click', () => this.saveStrategy());
        this.elements.cancelSaveBtn.addEventListener('click', () => this.hideSaveModal());
        
        // Parameters validation
        this.elements.parametersEditor.addEventListener('blur', () => this.validateParameters());
    }

    async loadInitialData() {
        try {
            // Load templates
            this.templates = await API.getTemplates();
            this.renderTemplates();
            
            // Load indicators
            this.indicators = await API.getIndicators();
            
            this.updateResults('Ready to build strategy...');
        } catch (error) {
            this.updateResults(`Error loading initial data: ${error.message}`);
        }
    }

    renderTemplates() {
        const groups = {
            scalping: this.elements.scalpingTemplates,
            intraday: this.elements.intradayTemplates,
            swing: this.elements.swingTemplates
        };

        // Clear existing templates
        Object.values(groups).forEach(group => group.innerHTML = '');

        // Group templates by category
        const grouped = this.templates.reduce((acc, template) => {
            const category = template.category || 'swing';
            if (!acc[category]) acc[category] = [];
            acc[category].push(template);
            return acc;
        }, {});

        // Render each group
        Object.entries(grouped).forEach(([category, templates]) => {
            const container = groups[category];
            if (container) {
                templates.forEach(template => {
                    const item = document.createElement('div');
                    item.className = 'template-item';
                    item.textContent = template.name;
                    item.dataset.templateId = template.id;
                    item.addEventListener('click', () => this.selectTemplate(template, item));
                    container.appendChild(item);
                });
            }
        });
    }

    selectTemplate(template, element) {
        // Clear previous selection
        document.querySelectorAll('.template-item.selected').forEach(item => {
            item.classList.remove('selected');
        });
        
        // Select new template
        element.classList.add('selected');
        this.selectedTemplate = template;
        
        this.updateResults(`Selected template: ${template.name}`);
    }

    async loadSelectedTemplate() {
        if (!this.selectedTemplate) {
            this.updateResults('No template selected');
            return;
        }

        try {
            this.elements.parametersEditor.value = JSON.stringify(this.selectedTemplate.params, null, 2);
            this.currentConfig = { ...this.selectedTemplate };
            this.updateResults(`Loaded template: ${this.selectedTemplate.name}`);
        } catch (error) {
            this.updateResults(`Error loading template: ${error.message}`);
        }
    }

    toggleIndicator(event) {
        if (!event.target.classList.contains('indicator-item')) return;
        
        const indicator = event.target.dataset.indicator;
        const isSelected = event.target.classList.contains('selected');
        
        if (isSelected) {
            event.target.classList.remove('selected');
            this.selectedIndicators.delete(indicator);
        } else {
            event.target.classList.add('selected');
            this.selectedIndicators.add(indicator);
        }
    }

    addSelectedIndicators() {
        if (this.selectedIndicators.size === 0) {
            this.updateResults('No indicators selected');
            return;
        }

        const indicatorList = Array.from(this.selectedIndicators).join(', ');
        this.updateResults(`Added indicators: ${indicatorList}`);
        
        // Clear selection
        document.querySelectorAll('.indicator-item.selected').forEach(item => {
            item.classList.remove('selected');
        });
        this.selectedIndicators.clear();
    }

    validateParameters() {
        try {
            const params = JSON.parse(this.elements.parametersEditor.value);
            this.currentConfig.params = params;
            return true;
        } catch (error) {
            this.updateResults(`Invalid JSON parameters: ${error.message}`);
            return false;
        }
    }

    showSaveModal() {
        this.elements.saveModal.style.display = 'block';
        this.elements.strategyNameInput.focus();
    }

    hideSaveModal() {
        this.elements.saveModal.style.display = 'none';
        this.elements.strategyNameInput.value = '';
    }

    async saveStrategy() {
        const name = this.elements.strategyNameInput.value.trim();
        if (!name) {
            alert('Please enter a strategy name');
            return;
        }

        if (!this.validateParameters()) {
            return;
        }

        try {
            const config = {
                name,
                ...this.currentConfig,
                params: JSON.parse(this.elements.parametersEditor.value)
            };

            await API.saveStrategy(config);
            this.updateResults(`Strategy saved: ${name}`);
            this.hideSaveModal();
        } catch (error) {
            this.updateResults(`Error saving strategy: ${error.message}`);
        }
    }

    async runBacktest() {
        if (!this.validateParameters()) {
            return;
        }

        try {
            this.updateResults('Running backtest...');
            
            const config = {
                ...this.currentConfig,
                params: JSON.parse(this.elements.parametersEditor.value)
            };

            const result = await API.runBacktest(config);
            this.updateResults(`Backtest complete:\n${JSON.stringify(result, null, 2)}`);
        } catch (error) {
            this.updateResults(`Backtest error: ${error.message}`);
        }
    }

    async optimize() {
        if (!this.validateParameters()) {
            return;
        }

        try {
            this.updateResults('Running optimization...');
            
            const config = {
                ...this.currentConfig,
                params: JSON.parse(this.elements.parametersEditor.value)
            };

            // Split data for train/test (example: 70%/30%)
            const train = { start: '2025-08-20', end: '2025-08-28' };
            const test = { start: '2025-08-28', end: '2025-09-01' };

            const result = await API.optimize({ config, train, test });
            this.updateResults(`Optimization complete:\n${JSON.stringify(result, null, 2)}`);
        } catch (error) {
            this.updateResults(`Optimization error: ${error.message}`);
        }
    }

    updateResults(message) {
        this.elements.resultsOutput.textContent = message;
        this.elements.resultsOutput.scrollTop = this.elements.resultsOutput.scrollHeight;
    }
}

// Make StrategyBuilder available globally for dynamic loading
window.StrategyBuilder = StrategyBuilder;

// Only initialize if not already loaded (prevent double initialization)
if (!window.strategyBuilderLoaded) {
    // This will be called by index.html after dynamic loading
    console.log('StrategyBuilder class defined and ready for initialization');
}