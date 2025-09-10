/**
 * Logging Integration Module
 * Contains functions for webhook integration and external logging
 */

/**
 * Post data to webhook URL
 * @param {string} url - Webhook URL
 * @param {Object} payload - Data to send
 * @param {Object} options - Additional options
 * @returns {Promise<boolean>} Success status
 */
export async function postToWebhook(url, payload, options = {}) {
    if (!url || url === 'https://webhook.site/your-webhook-id') {
        console.log('Webhook URL not configured, skipping webhook post');
        return false;
    }
    
    const defaultOptions = {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'User-Agent': 'Crypto-Backtester/1.0'
        },
        body: JSON.stringify(payload)
    };
    
    const requestOptions = { ...defaultOptions, ...options };
    
    try {
        console.log('Posting to webhook:', url);
        const response = await fetch(url, requestOptions);
        
        if (!response.ok) {
            console.log(`Note: Webhook unavailable (${response.status} ${response.statusText})`);
            return false;
        }
        
        console.log('Webhook post successful');
        return true;
        
    } catch (error) {
        console.log('Note: Webhook server not available, continuing without logging');
        return false;
    }
}

/**
 * Log backtest results to webhook
 * @param {string} webhookUrl - Webhook URL
 * @param {Object} results - Backtest results
 * @param {Object} config - Configuration used
 */
export async function logBacktestResults(webhookUrl, results, config) {
    const payload = {
        timestamp: new Date().toISOString(),
        type: 'backtest_results',
        config: {
            symbol: config.symbol,
            interval: config.interval,
            strategy: 'EMA_RSI',
            period: `${config.start} to ${config.end}`
        },
        results: {
            totalTrades: results.totalTrades,
            winningTrades: results.winningTrades,
            losingTrades: results.losingTrades,
            winRate: results.winRate,
            grossPnL: results.grossPnL,
            finalEquity: results.finalEquity,
            totalReturn: results.totalReturn,
            maxDrawdown: results.maxDrawdown,
            maxDrawdownPercent: results.maxDrawdownPercent
        },
        performance: {
            sharpeRatio: results.sharpeRatio || 0,
            profitFactor: results.profitFactor || 0,
            avgWin: results.avgWin || 0,
            avgLoss: results.avgLoss || 0
        }
    };
    
    await postToWebhook(webhookUrl, payload);
}

/**
 * Log trade execution to webhook
 * @param {string} webhookUrl - Webhook URL
 * @param {Object} trade - Trade details
 */
export async function logTradeExecution(webhookUrl, trade) {
    if (!webhookUrl || webhookUrl === 'https://webhook.site/your-webhook-id') {
        return;
    }
    
    const payload = {
        timestamp: new Date().toISOString(),
        type: 'trade_execution',
        trade: {
            time: new Date(trade.timestamp).toISOString(),
            side: trade.side,
            price: trade.price,
            quantity: trade.quantity,
            equity: trade.equity,
            pnl: trade.pnl || 0
        }
    };
    
    await postToWebhook(webhookUrl, payload);
}

/**
 * Log system events to webhook
 * @param {string} webhookUrl - Webhook URL
 * @param {string} event - Event type
 * @param {Object} data - Event data
 */
export async function logSystemEvent(webhookUrl, event, data = {}) {
    if (!webhookUrl || webhookUrl === 'https://webhook.site/your-webhook-id') {
        return;
    }
    
    const payload = {
        timestamp: new Date().toISOString(),
        type: 'system_event',
        event: event,
        data: data
    };
    
    await postToWebhook(webhookUrl, payload);
}
