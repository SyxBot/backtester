// strategies/ema_rsi.js — EMA crossover + RSI filter, with internal defaults

// Simple EMA/RSI helpers
function ema(series, length) {
  const out = new Array(series.length).fill(NaN);
  if (length <= 1 || series.length < length) return out;
  const k = 2 / (length + 1);
  let sum = 0;
  for (let i = 0; i < length; i++) sum += series[i];
  let prev = sum / length;
  out[length - 1] = prev;
  for (let i = length; i < series.length; i++) {
    prev = series[i] * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}

function rsi(series, length) {
  const n = series.length;
  const out = new Array(n).fill(NaN);
  if (n < length + 1) return out;
  let g = 0, l = 0;
  for (let i = 1; i <= length; i++) {
    const ch = series[i] - series[i-1];
    g += Math.max(0, ch);
    l += Math.max(0, -ch);
  }
  let avgG = g / length, avgL = l / length;
  out[length] = 100 - 100 / (1 + (avgL === 0 ? Infinity : avgG / avgL));
  for (let i = length + 1; i < n; i++) {
    const ch = series[i] - series[i-1];
    const G = Math.max(0, ch), L = Math.max(0, -ch);
    avgG = (avgG * (length - 1) + G) / length;
    avgL = (avgL * (length - 1) + L) / length;
    const rs = avgL === 0 ? Infinity : avgG / Math.max(1e-12, avgL);
    out[i] = 100 - 100 / (1 + rs);
  }
  return out;
}

// Defaults live here (can be overridden via config.strategyParams)
const defaults = {
  fastEma: 12,
  slowEma: 26,
  rsiLen: 14,
  rsiLong: 40,
  rsiShort: 60
};

let params = { ...defaults };
let close = [], emaFast = [], emaSlow = [], rsiArr = [];

export async function init(overrides = {}) {
  params = { ...defaults, ...overrides };
}

export function indicators(ctx) {
  if (emaFast.length !== ctx.candles.length) {
    close = ctx.candles.map(b => b.close);
    emaFast = ema(close, params.fastEma);
    emaSlow = ema(close, params.slowEma);
    rsiArr  = rsi(close, params.rsiLen);
  }
  const i = ctx.i;
  return {
    fastEma: emaFast[i],
    slowEma: emaSlow[i],
    rsi: rsiArr[i]
  };
}

export function onBar(ctx) {
  const i = ctx.i;
  const ind = indicators(ctx);
  const ready = Number.isFinite(ind.fastEma) && Number.isFinite(ind.slowEma) && Number.isFinite(ind.rsi);
  if (!ready) return { signal: "HOLD" };

  // Long entry: Fast EMA above Slow EMA + RSI oversold  
  if (ctx.state.pos === 0 && ind.fastEma > ind.slowEma && ind.rsi <= params.rsiLong) {
    return { signal: "BUY" };
  }
  
  // Short entry: Fast EMA below Slow EMA + RSI overbought
  if (ctx.state.pos === 0 && ind.fastEma < ind.slowEma && ind.rsi >= params.rsiShort) {
    return { signal: "SELL" };
  }
  
  // Exit long position: Fast EMA crosses below Slow EMA
  if (ctx.state.pos > 0 && ind.fastEma < ind.slowEma) {
    return { signal: "SELL" };
  }
  
  // Exit short position: Fast EMA crosses above Slow EMA  
  if (ctx.state.pos < 0 && ind.fastEma > ind.slowEma) {
    return { signal: "BUY" };
  }
  
  return { signal: "HOLD" };
}