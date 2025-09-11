// === UI Helpers =============================================================
const $ = (sel)=>document.querySelector(sel);
const $$ = (sel)=>Array.from(document.querySelectorAll(sel));
const toastWrap = $('#toast-wrap');
const loader = $('#loader');
const statusText = $('#status-text');
function showToast(msg,type='ok',ms=2600){
  const el=document.createElement('div'); el.className=`toast ${type}`; el.textContent=msg;
  toastWrap.appendChild(el); setTimeout(()=>{el.remove();},ms);
}
function setLoading(on, label='Working…'){
  loader.hidden = !on; statusText.textContent = on ? label : 'Idle';
}
function clamp(n, [min,max]){ return Math.max(min, Math.min(max, n)); }
function getVal(id){const el=$(id); return el?.type==='number' ? Number(el.value) : el?.value;}
function setVal(id,v){const el=$(id); if(!el) return; el.value=v;}
function saveState(){
  const st = {
    dataset: $('#dataset-source').value, symbol: $('#symbol').value, interval: $('#interval').value,
    start: $('#start').value, end: $('#end').value, useCsv: $('#use-csv').checked,
    emaFast: Number($('#ema-fast').value), emaSlow: Number($('#ema-slow').value),
    rsiLen: Number($('#rsi-len').value), rsiLong: Number($('#rsi-long').value),
    bal: Number($('#balance').value), fee: Number($('#fee').value), sl: Number($('#slippage').value),
    n8n: $('#n8n-url').value,
  };
  localStorage.setItem('sb:last', JSON.stringify(st));
}
function loadState(){
  try{ const st = JSON.parse(localStorage.getItem('sb:last')||'null'); if(!st) return false;
    $('#dataset-source').value=st.dataset; setVal('#symbol',st.symbol); setVal('#interval',st.interval);
    setVal('#start',st.start); setVal('#end',st.end); $('#use-csv').checked=!!st.useCsv;
    setVal('#ema-fast',st.emaFast); setVal('#ema-slow',st.emaSlow); setVal('#rsi-len',st.rsiLen); setVal('#rsi-long',st.rsiLong);
    setVal('#balance',st.bal); setVal('#fee',st.fee); setVal('#slippage',st.sl); setVal('#n8n-url',st.n8n);
    $('#csv-file').disabled = !$('#use-csv').checked;
    return true;
  }catch{ return false; }
}
function applyPreset(name){
  const presets = {
    scalp:   { interval:'1m',  emaFast:8,  emaSlow:21, rsiLen:7,  rsiLong:28 },
    intraday:{ interval:'5m',  emaFast:12, emaSlow:26, rsiLen:14, rsiLong:30 },
    swing:   { interval:'1h',  emaFast:20, emaSlow:50, rsiLen:14, rsiLong:35 },
  };
  const p = presets[name]; if(!p) return;
  if(!$('#interval').value) setVal('#interval', p.interval);
  setVal('#ema-fast',p.emaFast); setVal('#ema-slow',p.emaSlow); setVal('#rsi-len',p.rsiLen); setVal('#rsi-long',p.rsiLong);
}

// Theme
(() => {
  const key='sb:theme'; const root=document.documentElement;
  const set=(t)=>{ if(t==='light') root.setAttribute('data-theme','light'); else root.removeAttribute('data-theme'); localStorage.setItem(key,t); };
  const init = localStorage.getItem(key)||'dark'; set(init);
  $('#theme-toggle')?.addEventListener('click', ()=> set(root.getAttribute('data-theme')==='light'?'dark':'light'));
})();

// === Wiring =================================================================
window.addEventListener('DOMContentLoaded', () => {
  // CSV toggle
  $('#use-csv').addEventListener('change', (e)=> { $('#csv-file').disabled = !e.target.checked; });
  // Presets
  $$('.preset-btn').forEach(b=> b.addEventListener('click', ()=> applyPreset(b.dataset.preset)));
  $('#load-last').addEventListener('click', ()=> loadState() ? showToast('Loaded last settings','ok') : showToast('No saved settings','warn'));
  // Save on blur
  $$('#config input, #config select').forEach(el => el.addEventListener('change', saveState));
  loadState();

  // Run Backtest
  $('#run-btn').addEventListener('click', async ()=>{
    // Basic validation
    const emaF = clamp(Number($('#ema-fast').value), [2,200]);
    const emaS = clamp(Number($('#ema-slow').value), [5,400]);
    if(emaF >= emaS){ showToast('Fast EMA must be < Slow EMA','err'); return; }
    if(!$('#symbol').value || !$('#interval').value){ showToast('Symbol & Interval required','err'); return; }
    setVal('#ema-fast',emaF); setVal('#ema-slow',emaS);
    saveState();
    setLoading(true,'Running backtest…');
    try{
      // Build config structure expected by backend
      const config = {
        strategy: 'ema_rsi',
        dataset: {
          source: $('#dataset-source').value,
          symbol: $('#symbol').value.trim(),
          interval: $('#interval').value.trim(),
          startISO: $('#start').value ? new Date($('#start').value).toISOString() : new Date(Date.now() - 30*24*60*60*1000).toISOString(),
          endISO: $('#end').value ? new Date($('#end').value).toISOString() : new Date().toISOString(),
          csv: $('#use-csv').checked ? await fileToText($('#csv-file').files?.[0]) : null
        },
        params: {
          fastEma: Number($('#ema-fast').value),
          slowEma: Number($('#ema-slow').value), 
          rsiLen: Number($('#rsi-len').value),
          rsiLong: Number($('#rsi-long').value)
        },
        engine: {
          startBalance: Number($('#balance').value),
          feeRate: Number($('#fee').value) / 10000, // Convert bps to decimal
          slippage: Number($('#slippage').value) / 10000, // Convert bps to decimal
          webhookUrl: $('#n8n-url').value || null
        }
      };
      const res = await fetch('/api/backtest', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(config)});
      if(!res.ok){ throw new Error(`Backtest failed: ${res.status}`); }
      const data = await res.json();
      // Display formatted results
      const metrics = data?.data || data?.summary || {};
      const trades = data?.trades || [];
      const summaryText = data?.summaryText || `✅ Backtest Complete\n📊 Trades: ${trades.length}\n💰 Net P&L: $${(metrics.netPnl||0).toFixed(2)}\n📈 Win Rate: ${((metrics.winRate||0)*100).toFixed(1)}%\n📉 Max DD: ${((metrics.maxDrawdownPct||0)*100).toFixed(2)}%`;
      
      $('#summary').textContent = summaryText;
      $('#trades').textContent = trades.length ? `${trades.length} trades` : '—';
      if(data?.data_source){ $('#data-badge').textContent = `Data: ${data.data_source}${data.fallback_index != null ? ` (fallback #${data.fallback_index})` : ''}`; }
      showToast('Backtest complete','ok');
    } catch (e){
      console.error(e); showToast(String(e.message || e),'err');
    } finally {
      setLoading(false);
    }
  });

  // Optimize button (kept as hook; actual route implemented in your Optimize patch)
  $('#opt-btn').addEventListener('click', ()=>{
    showToast('Optimize coming next patch (UI only wired)','warn');
  });
});

async function fileToText(file){
  if(!file) return null;
  const buf = await file.arrayBuffer();
  return new TextDecoder('utf-8').decode(buf);
}