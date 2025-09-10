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
            
            // Parameters - JSON editor
            parametersEditor: document.getElementById('parameters-editor'),
            
            // Parameters - User-friendly inputs
            paramFastEma: document.getElementById('param-fastEma'),
            paramSlowEma: document.getElementById('param-slowEma'),
            paramRsiLen: document.getElementById('param-rsiLen'),
            paramRsiLong: document.getElementById('param-rsiLong'),
            paramRsiShort: document.getElementById('param-rsiShort'),
            
            // Indicators
            indicatorPalette: document.querySelector('.indicator-palette'),
            addIndicatorBtn: document.getElementById('add-indicator-btn'),
            
            // Backtest Configuration
            startDate: document.getElementById('start-date'),
            endDate: document.getElementById('end-date'),
            exchange: document.getElementById('exchange'),
            symbol: document.getElementById('symbol'),
            interval: document.getElementById('interval'),
            symbolButtons: document.querySelector('.symbol-buttons'),
            
            // Risk Management
            positionSize: document.getElementById('position-size'),
            maxRisk: document.getElementById('max-risk'),
            stopLoss: document.getElementById('stop-loss'),
            takeProfit: document.getElementById('take-profit'),
            
            // Actions
            saveStrategyBtn: document.getElementById('save-strategy-btn'),
            importStrategyBtn: document.getElementById('import-strategy-btn'),
            importFile: document.getElementById('import-file'),
            runBacktestBtn: document.getElementById('run-backtest-btn'),
            optimizeBtn: document.getElementById('optimize-btn'),
            resetBtn: document.getElementById('reset-btn'),
            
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
        this.elements.importStrategyBtn.addEventListener('click', () => this.elements.importFile.click());
        this.elements.importFile.addEventListener('change', (e) => this.importStrategy(e));
        this.elements.runBacktestBtn.addEventListener('click', () => this.runBacktest());
        this.elements.optimizeBtn.addEventListener('click', () => this.optimize());
        this.elements.resetBtn.addEventListener('click', () => this.resetResults());
        
        // Modal
        this.elements.confirmSaveBtn.addEventListener('click', () => this.saveStrategy());
        this.elements.cancelSaveBtn.addEventListener('click', () => this.hideSaveModal());
        
        // Parameters validation and sync from JSON editor to inputs
        this.elements.parametersEditor.addEventListener('blur', () => {
            this.validateParameters();
            this.syncFromJsonEditor();
        });
        
        // Parameter input synchronization
        const paramInputs = [
            this.elements.paramFastEma,
            this.elements.paramSlowEma,
            this.elements.paramRsiLen,
            this.elements.paramRsiLong,
            this.elements.paramRsiShort
        ];
        
        paramInputs.forEach(input => {
            input.addEventListener('input', () => this.syncParametersFromInputs());
        });
        
        // Symbol preset buttons
        if (this.elements.symbolButtons) {
            this.elements.symbolButtons.addEventListener('click', (e) => this.handleSymbolPreset(e));
        }
    }

    async loadInitialData() {
        try {
            // Load templates
            this.templates = await API.getTemplates();
            this.renderTemplates();
            
            // Load indicators
            this.indicators = await API.getIndicators();
            
            // Auto-load first template to prevent empty parameters
            if (this.templates.length > 0) {
                this.selectedTemplate = this.templates[0];
                await this.loadSelectedTemplate();
            } else {
                // Fallback to default parameters if no templates
                this.loadDefaultParameters();
            }
            
            this.updateResults('System loaded successfully - ready to backtest!');
        } catch (error) {
            this.updateResults(`Error loading initial data: ${error.message}`);
            // Load default parameters as fallback
            this.loadDefaultParameters();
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
            const params = this.selectedTemplate.params;
            
            // Update both JSON editor and input fields
            this.elements.parametersEditor.value = JSON.stringify(params, null, 2);
            this.syncParametersToInputs(params);
            
            this.currentConfig = { 
                ...this.selectedTemplate,
                dataset: this.getDatasetConfig()
            };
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

    handleSymbolPreset(e) {
        if (e.target.classList.contains('symbol-preset')) {
            // Remove selection from all buttons
            document.querySelectorAll('.symbol-preset').forEach(btn => btn.classList.remove('selected'));
            
            // Add selection to clicked button  
            e.target.classList.add('selected');
            
            // Update symbol input
            const symbol = e.target.dataset.symbol;
            if (this.elements.symbol) {
                this.elements.symbol.value = symbol;
            }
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
        const editorValue = this.elements.parametersEditor.value.trim();
        
        // If empty, use default parameters
        if (!editorValue) {
            const defaultParams = this.getDefaultParameters();
            this.elements.parametersEditor.value = JSON.stringify(defaultParams, null, 2);
            this.currentConfig.params = defaultParams;
            return true;
        }
        
        try {
            const params = JSON.parse(editorValue);
            this.currentConfig.params = params;
            return true;
        } catch (error) {
            this.updateResults(`Invalid JSON parameters: ${error.message}. Please select a template or enter valid JSON.`);
            return false;
        }
    }

    getDefaultParameters() {
        return {
            fastEma: 12,
            slowEma: 26,
            rsiLen: 14,
            rsiLong: 40,
            rsiShort: 60
        };
    }

    // Load default parameters into both input fields and JSON editor
    loadDefaultParameters() {
        const params = this.getDefaultParameters();
        this.syncParametersToInputs(params);
        this.elements.parametersEditor.value = JSON.stringify(params, null, 2);
        this.currentConfig.params = params;
    }

    // Sync parameters from user-friendly inputs to JSON editor
    syncParametersFromInputs() {
        const params = {
            fastEma: parseInt(this.elements.paramFastEma.value) || 12,
            slowEma: parseInt(this.elements.paramSlowEma.value) || 26,
            rsiLen: parseInt(this.elements.paramRsiLen.value) || 14,
            rsiLong: parseInt(this.elements.paramRsiLong.value) || 40,
            rsiShort: parseInt(this.elements.paramRsiShort.value) || 60
        };
        
        this.elements.parametersEditor.value = JSON.stringify(params, null, 2);
        this.currentConfig.params = params;
    }

    // Sync parameters from JSON editor to user-friendly inputs
    syncParametersToInputs(params) {
        this.elements.paramFastEma.value = params.fastEma || 12;
        this.elements.paramSlowEma.value = params.slowEma || 26;
        this.elements.paramRsiLen.value = params.rsiLen || 14;
        this.elements.paramRsiLong.value = params.rsiLong || 40;
        this.elements.paramRsiShort.value = params.rsiShort || 60;
    }

    // Sync from JSON editor to input fields when JSON is manually edited
    syncFromJsonEditor() {
        try {
            const params = JSON.parse(this.elements.parametersEditor.value);
            this.syncParametersToInputs(params);
        } catch (error) {
            // Ignore JSON parsing errors during editing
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
            
            const params = JSON.parse(this.elements.parametersEditor.value);
            const config = this.compileStrategy({
                ...this.currentConfig,
                dataset: this.getDatasetConfig(),
                params
            });

            const result = await API.runBacktest(config);
            this.displayBacktestResults(result);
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
            
            const params = JSON.parse(this.elements.parametersEditor.value);
            const config = this.compileStrategy({
                ...this.currentConfig,
                dataset: this.getDatasetConfig(),
                params
            });

            // Get bounds from UI inputs
            const bounds = {
                fastEma: [parseInt(this.elements.fastEmaMin.value), parseInt(this.elements.fastEmaMax.value)],
                slowEma: [parseInt(this.elements.slowEmaMin.value), parseInt(this.elements.slowEmaMax.value)],
                rsiLen: [parseInt(this.elements.rsiLenMin.value), parseInt(this.elements.rsiLenMax.value)],
                rsiLong: [parseInt(this.elements.rsiLongMin.value), parseInt(this.elements.rsiLongMax.value)]
            };
            const budget = parseInt(this.elements.maxTrials.value) || 20;
            const data = { ...config, bounds, budget };
            const result = await API.optimize(data);
            this.displayOptimizeResults(result);
        } catch (error) {
            this.updateResults(`Optimization error: ${error.message}`);
        }
    }

    updateResults(message) {
        this.elements.resultsOutput.textContent = message;
        this.elements.resultsOutput.scrollTop = this.elements.resultsOutput.scrollHeight;
    }

    displayBacktestResults(result) {
        if (!result.ok) {
            this.updateResults(`Backtest failed: ${result.error}`);
            return;
        }

        const metrics = result.data || result.summary || {};
        const trades = result.trades || [];
        
        const winRate = (metrics.winRate || 0) * 100;
        const netPnl = metrics.netPnl || 0;
        const maxDD = (metrics.maxDrawdownPct || 0) * 100;
        const sharpe = metrics.sharpe || 0;

        const display = `✅ Backtest Completed (${result.runId})
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📊 Performance Metrics:
  • Total Trades: ${trades.length || 0}
  • Win Rate: ${winRate.toFixed(1)}%
  • Net P&L: $${netPnl.toFixed(2)}
  • Max Drawdown: ${maxDD.toFixed(2)}%
  • Sharpe Ratio: ${sharpe.toFixed(2)}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🎯 Results: ${netPnl > 0 ? 'Profitable' : 'Loss'} strategy`;

        this.updateResults(display);
    }

    displayOptimizeResults(result) {
        if (!result.ok) {
            this.updateResults(`Optimization failed: ${result.error}`);
            return;
        }

        const bestParams = result.bestParams || {};
        const metrics = result.data || {};
        
        const display = `🎯 Optimization Completed
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🔧 Best Parameters:
  • Fast EMA: ${bestParams.fastEma || 'N/A'}
  • Slow EMA: ${bestParams.slowEma || 'N/A'}
  • RSI Length: ${bestParams.rsiLen || 'N/A'}
  • RSI Long: ${bestParams.rsiLong || 'N/A'}
  • RSI Short: ${bestParams.rsiShort || 'N/A'}

📈 Performance:
  • Iterations: ${result.iterations || 0}
  • Best Score: ${metrics.sharpe?.toFixed(3) || 'N/A'}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
${result.message}`;

        this.updateResults(display);
        
        // Show optimization results table
        if (result.splits && result.splits.length > 0) {
            this.elements.optResultsDiv.style.display = 'block';
            this.elements.optResultsBody.innerHTML = '';
            
            // Show top 20 results
            const topResults = result.splits.slice(0, 20);
            topResults.forEach((split, i) => {
                const row = document.createElement('tr');
                const params = split.params || {};
                const metrics = split.oosMetrics || {};
                row.innerHTML = `
                    <td>${i + 1}</td>
                    <td>${params.fastEma || '-'}</td>
                    <td>${params.slowEma || '-'}</td>
                    <td>${params.rsiLen || '-'}</td>
                    <td>${params.rsiLong || '-'}</td>
                    <td>${(metrics.sharpe || 0).toFixed(3)}</td>
                    <td>${metrics.totalTrades || 0}</td>
                    <td>${(metrics.winRate || 0).toFixed(1)}%</td>
                `;
                this.elements.optResultsBody.appendChild(row);
            });
        }
    }

    getDatasetConfig() {
        return {
            source: this.elements.exchange?.value || 'kraken',
            symbol: this.elements.symbol.value || 'SOLUSD',
            interval: this.elements.interval.value || '60',
            start: this.elements.startDate.value || '2025-07-15',
            end: this.elements.endDate.value || '2025-09-01'
        };
    }

    getRiskManagementConfig() {
        return {
            position_size: parseFloat(this.elements.positionSize?.value || 100),
            max_risk: parseFloat(this.elements.maxRisk?.value || 2),
            stop_loss: parseFloat(this.elements.stopLoss?.value || 0),
            take_profit: parseFloat(this.elements.takeProfit?.value || 0)
        };
    }

    resetResults() {
        this.updateResults('Ready to build strategy...');
        this.currentConfig = {};
        
        // Clear template selection
        document.querySelectorAll('.template-item.selected').forEach(item => {
            item.classList.remove('selected');
        });
        this.selectedTemplate = null;
        
        // Clear indicator selection
        document.querySelectorAll('.indicator-item.selected').forEach(item => {
            item.classList.remove('selected');
        });
        this.selectedIndicators.clear();
        
        // Clear parameters
        this.elements.parametersEditor.value = '';
        
        this.updateResults('Results cleared. Ready to build strategy...');
    }

    async importStrategy(event) {
        const file = event.target.files[0];
        if (!file) return;

        try {
            const text = await file.text();
            let strategyData;

            if (file.name.endsWith('.json')) {
                strategyData = JSON.parse(text);
            } else if (file.name.endsWith('.yaml') || file.name.endsWith('.yml')) {
                this.updateResults('YAML import not fully supported yet. Converting to JSON format...');
                // Simple YAML to JSON conversion for basic cases
                strategyData = { name: file.name, params: {} };
            }

            if (strategyData.params) {
                this.elements.parametersEditor.value = JSON.stringify(strategyData.params, null, 2);
                this.currentConfig = { ...strategyData, dataset: this.getDatasetConfig() };
                this.updateResults(`Imported strategy: ${strategyData.name || file.name}`);
            } else {
                this.updateResults('Invalid strategy file format');
            }
        } catch (error) {
            this.updateResults(`Import error: ${error.message}`);
        }

        // Reset file input
        event.target.value = '';
    }

    // Compile strategy from UI format to backend expected format
    compileStrategy(strategyData) {
        const params = strategyData.params || {};
        const name = strategyData.name || this.selectedTemplate?.name || 'Custom Strategy';
        
        // Convert UI params to backend parameters format
        const parameters = {
            // EMA parameters
            fast_ema: params.fastEma || 12,
            slow_ema: params.slowEma || 26,
            
            // RSI parameters  
            rsi_period: params.rsiLen || 14,
            rsi_long_threshold: params.rsiLong || 40,
            rsi_short_threshold: params.rsiShort || 60,
            
            // Additional parameters
            ...params
        };

        // Generate signals based on strategy type (EMA/RSI default)
        const signals = {
            entry: {
                long: [
                    {
                        indicator: "ema_cross",
                        condition: "fast_above_slow",
                        params: {
                            fast: parameters.fast_ema,
                            slow: parameters.slow_ema
                        }
                    },
                    {
                        indicator: "rsi",
                        condition: "below_threshold",
                        params: {
                            period: parameters.rsi_period,
                            threshold: parameters.rsi_long_threshold
                        }
                    }
                ],
                short: [
                    {
                        indicator: "ema_cross", 
                        condition: "fast_below_slow",
                        params: {
                            fast: parameters.fast_ema,
                            slow: parameters.slow_ema
                        }
                    },
                    {
                        indicator: "rsi",
                        condition: "above_threshold", 
                        params: {
                            period: parameters.rsi_period,
                            threshold: parameters.rsi_short_threshold || 60
                        }
                    }
                ]
            },
            exit: {
                long: [
                    {
                        indicator: "ema_cross",
                        condition: "fast_below_slow"
                    }
                ],
                short: [
                    {
                        indicator: "ema_cross", 
                        condition: "fast_above_slow"
                    }
                ]
            }
        };

        return {
            name,
            parameters,
            signals,
            dataset: strategyData.dataset || this.getDatasetConfig(),
            engine: {
                balance: 10000,
                fee: 0.001,
                slip: 0.0005,
                ...this.getRiskManagementConfig()
            }
        };
    }
}

// Make StrategyBuilder available globally for dynamic loading
window.StrategyBuilder = StrategyBuilder;

// Only initialize if not already loaded (prevent double initialization)
if (!window.strategyBuilderLoaded) {
    // This will be called by index.html after dynamic loading
    console.log('StrategyBuilder class defined and ready for initialization');
}