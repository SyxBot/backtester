// main.js — entrypoint: read config.json, load data & strategy, run engine
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { fetchOHLC } from "./data/sources.js";
import { runBacktest } from "./engine/backtester.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function parseArgs() {
  const out = {};
  const a = process.argv.slice(2);
  for (let i = 0; i < a.length; i++) {
    const k = a[i].startsWith("--") ? a[i].slice(2) : null;
    if (!k) continue;
    const v = a[i + 1] && !a[i + 1].startsWith("--") ? a[++i] : true;
    out[k] = v;
  }
  return out;
}

const args = parseArgs();
const configPath = path.resolve(__dirname, args.config || "config.json");
if (!fs.existsSync(configPath)) {
  console.error(`Config file not found: ${configPath}`);
  process.exit(1);
}
const cfg = JSON.parse(fs.readFileSync(configPath, "utf8"));

// Pull top-level config
const {
  source = "kraken",
  symbol = source === "binance" ? "SOLUSDT" : "SOLUSD",
  interval = source === "binance" ? "1h" : 60,
  start = "2025-08-20",
  end = "2025-09-01",
  strategy = "ema_rsi",
  strategyParams = {},
  engine = {}
} = cfg;

// Resolve and import the strategy module dynamically
const strategyPath = path.resolve(__dirname, "strategies", `${strategy}.js`);
if (!fs.existsSync(strategyPath)) {
  console.error(`Strategy file not found: ${strategyPath}`);
  process.exit(1);
}
const strat = await import(`./strategies/${strategy}.js`);

// Compose engine config passed to core
const engineConfig = {
  startBalance: Number(engine.balance ?? 10000),
  feeRate: Number(engine.fee ?? 0),
  slippage: Number(engine.slip ?? 0),
  symbol,
  timeframe: String(interval),
  csvPath: engine.csv || "trades.csv",
  webhookUrl: engine.n8n || "",
  webhookUser: engine.n8nUser || "",
  webhookPass: engine.n8nPass || "",
  logSignals: Boolean(engine.logSignals ?? true),
  // strategy params are passed through as part of config.strategyCfg
  strategyCfg: strategyParams
};

// Build ISO times
const START_ISO = new Date(`${start}T00:00:00Z`).toISOString();
const END_ISO   = new Date(`${end}T00:00:00Z`).toISOString();

// Fetch candles via adapter
console.log(`Source: ${source} | Symbol: ${symbol} | Interval: ${interval}`);
console.log(`Range : ${start} → ${end}`);
console.log(`Strategy: ${strategy} (params: ${JSON.stringify(strategyParams)})`);

const candles = await fetchOHLC({
  source,
  symbol,
  interval,
  startISO: START_ISO,
  endISO: END_ISO
});

await runBacktest({ candles, strategy: strat, config: engineConfig });
