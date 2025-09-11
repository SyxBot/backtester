// Risk management utilities for backtesting
export class RiskManager {
    constructor(config = {}) {
        this.atrPeriod = config.atr_period || 14;
        this.atrMult = config.atr_mult || 2;
        this.trailingStop = config.trailing_stop || 0;
        this.dailyHalt = config.daily_halt || 5;
        this.maxExposure = config.max_exposure || 100;
        this.stopLoss = config.stop_loss || 0;
        this.takeProfit = config.take_profit || 0;
        
        // State tracking
        this.entryPrice = 0;
        this.stopPrice = 0;
        this.trailingStopPrice = 0;
        this.dailyStartBalance = 0;
        this.dailyPnL = 0;
        this.currentDate = null;
    }
    
    calculateATR(candles, index) {
        if (index < this.atrPeriod) return 0;
        
        const trueRanges = [];
        for (let j = Math.max(1, index - this.atrPeriod + 1); j <= index; j++) {
            const tr1 = candles[j].high - candles[j].low;
            const tr2 = Math.abs(candles[j].high - candles[j-1].close);
            const tr3 = Math.abs(candles[j].low - candles[j-1].close);
            trueRanges.push(Math.max(tr1, tr2, tr3));
        }
        
        return trueRanges.reduce((a, b) => a + b, 0) / trueRanges.length;
    }
    
    checkDailyReset(bar, currentEquity) {
        const barDate = new Date(bar.ts).toDateString();
        if (this.currentDate !== barDate) {
            this.currentDate = barDate;
            this.dailyStartBalance = currentEquity;
            this.dailyPnL = 0;
        }
        this.dailyPnL = currentEquity - this.dailyStartBalance;
    }
    
    shouldHaltDaily() {
        return this.dailyHalt > 0 && 
               this.dailyPnL < -(this.dailyStartBalance * this.dailyHalt / 100);
    }
    
    shouldExit(bar, atr) {
        let exitReason = null;
        
        // ATR-based stop
        if (this.atrMult > 0 && this.stopPrice > 0 && bar.close <= this.stopPrice) {
            exitReason = "atr_stop";
        }
        
        // Trailing stop
        if (this.trailingStop > 0 && this.trailingStopPrice > 0 && bar.close <= this.trailingStopPrice) {
            exitReason = "trailing_stop";
        }
        
        // Fixed percentage stop loss
        if (this.stopLoss > 0 && this.entryPrice > 0 && bar.close <= this.entryPrice * (1 - this.stopLoss / 100)) {
            exitReason = "fixed_stop";
        }
        
        // Take profit
        if (this.takeProfit > 0 && this.entryPrice > 0 && bar.close >= this.entryPrice * (1 + this.takeProfit / 100)) {
            exitReason = "take_profit";
        }
        
        return exitReason;
    }
    
    updateTrailingStop(currentPrice) {
        if (this.trailingStop > 0 && this.entryPrice > 0) {
            const trailingLevel = currentPrice * (1 - this.trailingStop / 100);
            if (trailingLevel > this.trailingStopPrice) {
                this.trailingStopPrice = trailingLevel;
            }
        }
    }
    
    onEntry(entryPrice, atr) {
        this.entryPrice = entryPrice;
        
        // Set initial stops
        if (this.atrMult > 0 && atr > 0) {
            this.stopPrice = entryPrice - (atr * this.atrMult);
        }
        if (this.trailingStop > 0) {
            this.trailingStopPrice = entryPrice * (1 - this.trailingStop / 100);
        }
    }
    
    onExit() {
        this.entryPrice = 0;
        this.stopPrice = 0;
        this.trailingStopPrice = 0;
    }
    
    canEnter(cash, feeRate) {
        const positionValue = (cash - cash * feeRate) * (this.maxExposure / 100);
        return positionValue > 0;
    }
}