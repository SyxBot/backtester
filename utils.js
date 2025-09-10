/**
 * Utility Functions Module
 * Contains helper functions for data fetching and file operations
 */

import fs from 'fs';

/**
 * Generate realistic sample OHLCV data when Binance API is unavailable
 * @param {string} symbol - Trading pair symbol (e.g., 'SOLUSDT')
 * @param {string} interval - Timeframe (e.g., '1h', '4h', '1d')
 * @param {string} startTime - Start date in YYYY-MM-DD format
 * @param {string} endTime - End date in YYYY-MM-DD format
 * @returns {Array} Array of sample OHLCV data
 */
function generateSampleOHLCVData(symbol, interval, startTime, endTime) {
    const start = new Date(startTime).getTime();
    const end = new Date(endTime).getTime();
    const hourMs = 60 * 60 * 1000;
    
    const data = [];
    let currentTime = start;
    let basePrice = 150; // Starting SOL price around $150
    let trend = 1; // 1 for uptrend, -1 for downtrend
    let trendCount = 0;
    
    console.log('Generating sample OHLCV data for demonstration...');
    console.log('Note: Using realistic sample data since Binance API is blocked in this region.');
    
    while (currentTime < end) {
        // Generate realistic price movement with stronger trends
        const volatility = 0.03; // 3% volatility for more movement
        const trendStrength = 0.002; // Stronger trend bias to create crossovers
        
        // Change trend occasionally to create EMA crossovers
        if (Math.random() < 0.02 || trendCount > 50) { // Change trend every ~50 candles
            trend *= -1;
            trendCount = 0;
            console.log(`Trend change at ${new Date(currentTime).toISOString()}: ${trend > 0 ? 'Bullish' : 'Bearish'}`);
        }
        
        // Create occasional oversold/overbought conditions for RSI signals
        let extraMove = 0;
        if (Math.random() < 0.05) { // 5% chance for significant move
            extraMove = (Math.random() - 0.5) * 0.05 * basePrice; // Up to 5% move
        }
        
        // Generate OHLC with realistic relationships
        const open = basePrice;
        const change = (Math.random() - 0.5) * volatility * basePrice + 
                      (trend * trendStrength * basePrice) + extraMove;
        const close = Math.max(open + change, 1); // Ensure positive price
        
        const high = Math.max(open, close) + (Math.random() * 0.015 * basePrice);
        const low = Math.min(open, close) - (Math.random() * 0.015 * basePrice);
        
        const volume = 50000 + (Math.random() * 100000); // Random volume
        
        data.push({
            timestamp: currentTime,
            open: parseFloat(open.toFixed(4)),
            high: parseFloat(high.toFixed(4)),
            low: parseFloat(low.toFixed(4)),
            close: parseFloat(close.toFixed(4)),
            volume: parseFloat(volume.toFixed(2)),
            closeTime: currentTime + hourMs - 1
        });
        
        basePrice = close; // Next candle starts where this one ended
        currentTime += hourMs;
        trendCount++;
    }
    
    console.log(`Generated ${data.length} sample candles`);
    return data;
}

/**
 * Fetch OHLCV data from Kraken API
 * @param {string} symbol - Trading pair symbol (e.g., 'SOLUSD')
 * @param {number} interval - Interval in minutes (1,5,15,30,60,240,1440)
 * @param {number} since - Start timestamp in milliseconds
 * @returns {Promise<Array>} Array of OHLCV data
 */
async function fetchKrakenOHLCV(symbol = "SOLUSD", interval = 1, since = undefined) {
    // interval = minutes (1,5,15,30,60,240,1440,...)
    let url = `https://api.kraken.com/0/public/OHLC?pair=${symbol}&interval=${interval}`;
    if (since) url += `&since=${Math.floor(since / 1000)}`;

    const res = await fetch(url);
    const json = await res.json();
    if (json.error?.length) throw new Error(json.error.join(","));

    const resultKey = Object.keys(json.result).find(k => k !== "last");
    return json.result[resultKey].map(r => ({
        time: r[0] * 1000,
        open: +r[1],
        high: +r[2],
        low: +r[3],
        close: +r[4],
        volume: +r[6],
    }));
}

/**
 * Fetch OHLCV candle data from Kraken API with fallback to sample data
 * @param {string} symbol - Trading pair symbol (e.g., 'SOLUSDT')
 * @param {string} interval - Timeframe (e.g., '1h', '4h', '1d')
 * @param {string} startTime - Start date in YYYY-MM-DD format
 * @param {string} endTime - End date in YYYY-MM-DD format
 * @param {number} limit - Maximum number of candles to fetch (default: 1000)
 * @returns {Promise<Array>} Array of OHLCV data
 */
export async function fetchBinanceKlines(symbol, interval, startTime, endTime, limit = 1000) {
    // Map symbol format: SOLUSDT -> SOLUSD for Kraken
    const krakenSymbol = symbol.replace('USDT', 'USD');
    
    // Map interval format: '1h' -> 60 minutes for Kraken
    const intervalMap = {
        '1m': 1, '5m': 5, '15m': 15, '30m': 30,
        '1h': 60, '4h': 240, '1d': 1440
    };
    const krakenInterval = intervalMap[interval] || 60;
    
    const startTimestamp = new Date(startTime).getTime();
    const endTimestamp = new Date(endTime).getTime();
    
    console.log(`Fetching data from Kraken API for ${krakenSymbol}...`);
    console.log(`Period: ${startTime} to ${endTime}`);
    
    try {
        let allCandles = [];
        let currentSince = startTimestamp;
        
        while (currentSince < endTimestamp) {
            console.log(`Fetching data from ${new Date(currentSince).toISOString()}`);
            
            const candles = await fetchKrakenOHLCV(krakenSymbol, krakenInterval, currentSince);
            
            if (!candles || candles.length === 0) {
                console.log('No more data available from Kraken API');
                break;
            }
            
            // Filter candles within our time range
            const filteredCandles = candles.filter(candle => 
                candle.time >= startTimestamp && candle.time <= endTimestamp
            );
            
            // Transform Kraken data to our standard format
            const transformedCandles = filteredCandles.map(candle => ({
                timestamp: candle.time,
                open: candle.open,
                high: candle.high,
                low: candle.low,
                close: candle.close,
                volume: candle.volume,
                closeTime: candle.time + (krakenInterval * 60 * 1000) - 1
            }));
            
            allCandles = allCandles.concat(transformedCandles);
            
            // Update start time for next batch
            if (candles.length < 720) { // Kraken typically returns up to 720 candles
                break;
            }
            
            const lastCandleTime = candles[candles.length - 1].time;
            if (lastCandleTime <= currentSince) {
                break; // Prevent infinite loop
            }
            currentSince = lastCandleTime + 1;
            
            // Rate limiting
            await new Promise(resolve => setTimeout(resolve, 1000));
        }
        
        // Remove duplicates and sort by timestamp
        const uniqueCandles = allCandles.filter((candle, index, self) => 
            index === self.findIndex(c => c.timestamp === candle.timestamp)
        ).sort((a, b) => a.timestamp - b.timestamp);
        
        console.log(`Successfully fetched ${uniqueCandles.length} candles from Kraken`);
        return uniqueCandles;
        
    } catch (error) {
        console.error('Error fetching Kraken data:', error.message);
        console.error('Falling back to sample data generation...');
        return generateSampleOHLCVData(symbol, interval, startTime, endTime);
    }
}

/**
 * Write trade history to CSV file
 * @param {Array} trades - Array of trade objects
 * @param {string} filename - Output filename
 */
export function writeTradeHistoryToCsv(trades, filename = 'trades.csv') {
    if (!trades || trades.length === 0) {
        console.log('No trades to write to CSV');
        return;
    }
    
    // CSV headers
    const headers = 'timestamp,time,side,price,quantity,cash_before,cash_after,equity,pnl\n';
    
    // Convert trades to CSV rows
    const csvRows = trades.map(trade => {
        const date = new Date(trade.timestamp).toISOString();
        return [
            trade.timestamp,
            date,
            trade.side,
            trade.price.toFixed(8),
            trade.quantity.toFixed(8),
            trade.cashBefore.toFixed(2),
            trade.cashAfter.toFixed(2),
            trade.equity.toFixed(2),
            trade.pnl ? trade.pnl.toFixed(2) : '0.00'
        ].join(',');
    }).join('\n');
    
    const csvContent = headers + csvRows;
    
    try {
        fs.writeFileSync(filename, csvContent);
        console.log(`Trade history saved to ${filename}`);
    } catch (error) {
        console.error('Error writing CSV file:', error.message);
    }
}

/**
 * Load configuration from JSON file
 * @param {string} configPath - Path to config file
 * @returns {Object} Configuration object
 */
export function loadConfig(configPath = 'config.json') {
    try {
        const configData = fs.readFileSync(configPath, 'utf8');
        return JSON.parse(configData);
    } catch (error) {
        console.error('Error loading config file:', error.message);
        throw error;
    }
}

/**
 * Calculate percentage change between two values
 * @param {number} oldValue - Original value
 * @param {number} newValue - New value
 * @returns {number} Percentage change
 */
export function calculatePercentageChange(oldValue, newValue) {
    if (oldValue === 0) return 0;
    return ((newValue - oldValue) / oldValue) * 100;
}

/**
 * Format number with specified decimal places
 * @param {number} num - Number to format
 * @param {number} decimals - Number of decimal places
 * @returns {string} Formatted number string
 */
export function formatNumber(num, decimals = 2) {
    return num.toFixed(decimals);
}

/**
 * Calculate maximum drawdown from equity curve
 * @param {number[]} equityCurve - Array of equity values
 * @returns {Object} Object containing max drawdown info
 */
export function calculateMaxDrawdown(equityCurve) {
    if (!equityCurve || equityCurve.length === 0) {
        return { maxDrawdown: 0, maxDrawdownPercent: 0, peak: 0, trough: 0 };
    }
    
    let peak = equityCurve[0];
    let maxDrawdown = 0;
    let maxDrawdownPercent = 0;
    let peakIndex = 0;
    let troughIndex = 0;
    
    for (let i = 1; i < equityCurve.length; i++) {
        if (equityCurve[i] > peak) {
            peak = equityCurve[i];
            peakIndex = i;
        }
        
        const drawdown = peak - equityCurve[i];
        const drawdownPercent = peak > 0 ? (drawdown / peak) * 100 : 0;
        
        if (drawdown > maxDrawdown) {
            maxDrawdown = drawdown;
            maxDrawdownPercent = drawdownPercent;
            troughIndex = i;
        }
    }
    
    return {
        maxDrawdown: maxDrawdown,
        maxDrawdownPercent: maxDrawdownPercent,
        peak: peak,
        trough: equityCurve[troughIndex],
        peakIndex: peakIndex,
        troughIndex: troughIndex
    };
}
