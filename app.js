import { ASSETS, getApiKey, setApiKey, clearApiKey, fetchCandles, verifyApiKey, getScheduleInfo, intervalSeconds, higherTF } from './api/twelvedata.js?v=2.0.1';
import { predictNextCandle } from './engine/predictor.js?v=2.0.1';
import { recordPrediction, evaluatePair, getPairStats, resetStats } from './engine/stats.js?v=2.0.1';
import { renderChart } from './ui/chart.js?v=2.0.1';
import { renderExplanation, renderStatsUI } from './ui/components.js?v=2.0.1';

const APP_VERSION = '2.0.1';
let symbol = 'EUR/USD', tf = '1min', autoMode = false, waitingClose = false, lastBucket = null;
let scanSec = 60, apiVisible = false, deferredInstall = null;

const el = {
  dot: document.getElementById('conn-dot'),
  connText: document.getElementById('conn-text'),
  symSelect: document.getElementById('symbol-select'),
  tfSelect: document.getElementById('tf-select'),
  btnAnalyze: document.getElementById('btn-analyze'),
  btnAuto: document.getElementById('btn-auto'),
  sigCard: document.getElementById('signal-card'),
  sigMain: document.getElementById('signal-main'),
  sigSub: document.getElementById('signal-sub'),
  timerMain: document.getElementById('timer-main'),
  timerBar: document.getElementById('timer-bar'),
  timerSub: document.getElementById('timer-sub'),
  canvas: document.getElementById('chart-canvas'),
  lastUpdate: document.getElementById('last-update'),
  errBox: document.getElementById('error-box'),
  explainBox: document.getElementById('explain-box'),
  statsPair: document.getElementById('stats-pair'),
  statsWin: document.getElementById('stats-window'),
  scanTimer: document.getElementById('scan-timer'),
  scanList: document.getElementById('scan-list'),
  search: document.getElementById('symbol-search'),
  apiInput: document.getElementById('api-input'),
  apiStatus: document.getElementById('api-status'),
  apiPreview: document.getElementById('api-saved-preview'),
  pwaStatus: document.getElementById('pwa-status'),
  btnInstall: document.getElementById('btn-install')
};

function showError(msg) {
  if (!msg) { el.errBox.classList.add('hidden'); return; }
  el.errBox.textContent = msg;
  el.errBox.classList.remove('hidden');
}

window.addEventListener('error', (e) => showError(`JS_ERROR: ${e.message}`));
window.addEventListener('unhandledrejection', (e) => showError(`PROMISE_ERROR: ${e.reason?.message || e.reason || 'Error'}`));

// Navegación por pestañas
document.querySelectorAll('.tab').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b === btn));
    document.querySelectorAll('.panel').forEach((p) => p.classList.toggle('active', p.id === `tab-${btn.dataset.tab}`));
  });
});

function initSelect() {
  el.symSelect.innerHTML = ASSETS.map((a) => `<option value="${a.symbol}">${a.name} (${a.market})</option>`).join('');
  el.symSelect.value = symbol;
  syncMeta();
}

function syncMeta() {
  const item = ASSETS.find((a) => a.symbol === symbol) || ASSETS[0];
  const info = getScheduleInfo(item);
  document.getElementById('badge-market').textContent = item.market;
  const st = document.getElementById('badge-status');
  st.textContent = info.status;
  st.className = `badge ${info.isOpen ? 'open' : 'closed'}`;
  document.getElementById('badge-otc').textContent = info.otc;
  document.getElementById('badge-next').textContent = `Próx.: ${info.nextOpen}`;
  el.statsPair.textContent = `${symbol} • ${tf}`;
}

function mask(k) {
  if (!k) return '(ninguna)';
  if (k.length <= 8) return '••••••••';
  return `${k.slice(0, 4)}••••${k.slice(-4)}`;
}

function syncApiUI() {
  const k = getApiKey();
  el.dot.classList.toggle('ok', Boolean(k));
  el.connText.textContent = k ? 'Twelve Data listo' : 'Desconectado';
  el.apiInput.classList.toggle('masked', !apiVisible);
  el.apiPreview.textContent = apiVisible ? `Clave guardada: ${k || '(ninguna)'}` : `Clave guardada: ${mask(k)}`;
  document.getElementById('btn-api-toggle').textContent = apiVisible ? 'Ocultar API' : 'Ver API';
}

function syncStats() {
  renderStatsUI(getPairStats(symbol, tf, el.statsWin.value));
}

async function testConnection() {
  if (!getApiKey()) {
    el.apiStatus.textContent = 'Estado: No hay clave guardada.';
    showError('Guarda tu API Key en la pestaña API & PWA.');
    return;
  }
  el.apiStatus.textContent = 'Estado: Conectando...';
  showError('');
  try {
    const check = await verifyApiKey(symbol);
    const data = await fetchCandles(symbol, tf, 45, 0);
    renderChart(el.canvas, data.candles);
    el.lastUpdate.textContent = `Última act.: ${new Date(data.fetchedAt).toLocaleTimeString()}`;
    el.apiStatus.textContent = `Estado: Conectado ✓ (${symbol} ${check.price ?? ''} • ${data.candles.length} velas)`;
    el.connText.textContent = 'Conectado';
  } catch (err) {
    el.apiStatus.textContent = `Estado: Error — ${err.message}`;
    el.connText.textContent = 'Error API';
    showError(err.message);
  }
}

async function runCycle(pair, interval, bucketId) {
  showError('');
  const latency = Number(document.getElementById('latency-select').value || 0);
  const mode = document.getElementById('mode-select').value;
  if (latency > 0) await new Promise((r) => setTimeout(r, latency));
  try {
    const primary = await fetchCandles(pair, interval, 150, 5000);
    if (primary.candles.length >= 2) evaluatePair(pair, interval, primary.candles[primary.candles.length - 1]);
    let htfCandles = null;
    const htf = higherTF(interval);
    if (htf) { try { htfCandles = (await fetchCandles(pair, htf, 60, 30000)).candles; } catch {} }
    const pred = predictNextCandle({ candles: primary.candles, htfCandles, mode });
    lastBucket = bucketId;
    recordPrediction({ symbol: pair, interval, ...pred });
    if (pair === symbol && interval === tf) {
      renderChart(el.canvas, primary.candles);
      el.lastUpdate.textContent = `Última act.: ${new Date(primary.fetchedAt).toLocaleTimeString()}`;
      el.sigMain.textContent = pred.decision;
      el.sigSub.textContent = `Fuerza: ${pred.strength}% (Score ${pred.score})`;
      el.sigCard.className = `signal-card ${pred.decision === 'COMPRAR' ? 'buy' : pred.decision === 'VENDER' ? 'sell' : 'wait'}`;
      renderExplanation(el.explainBox, pred);
      syncStats();
    }
  } catch (err) {
    showError(err.message);
  }
}

async function runRadar() {
  if (!getApiKey()) return;
  const rows = [];
  for (const item of ASSETS.slice(0, 3)) {
    try {
      const d = await fetchCandles(item.symbol, tf, 60, 45000);
      rows.push({ item, pred: predictNextCandle({ candles: d.candles, mode: 'combinado' }) });
    } catch {}
  }
  rows.sort((a, b) => Math.abs(b.pred.score) - Math.abs(a.pred.score));
  if (!rows.length) { el.scanList.innerHTML = `<div class="empty">Sin datos en este ciclo.</div>`; return; }
  el.scanList.innerHTML = rows.map(({ item, pred }) => `
    <div class="row-item click" data-sym="${item.symbol}">
      <div><strong>${item.name}</strong><br /><small class="conn-text">${item.market} • ${pred.regime}</small></div>
      <div style="text-align:right"><strong>${pred.decision}</strong><br /><small style="color:var(--cyan)">Score ${pred.score}</small></div>
    </div>
  `).join('');
  el.scanList.querySelectorAll('.row-item').forEach((node) => {
    node.addEventListener('click', () => {
      symbol = node.dataset.sym;
      el.symSelect.value = symbol;
      waitingClose = false;
      syncMeta(); syncStats();
      document.querySelector('.tab[data-tab="terminal"]').click();
    });
  });
}

setInterval(() => {
  const sec = intervalSeconds(tf);
  const now = Math.floor(Date.now() / 1000);
  const elapsed = now % sec;
  const rem = sec - elapsed;
  const bucket = Math.floor(now / sec);
  el.timerMain.textContent = `${String(Math.floor(rem / 60)).padStart(2, '0')}:${String(rem % 60).padStart(2, '0')}`;
  const pct = Math.round((elapsed / sec) * 100);
  el.timerBar.style.width = `${pct}%`;
  el.timerSub.textContent = `${pct}% transcurrido`;

  if ((waitingClose || autoMode) && elapsed === 0 && lastBucket !== `${symbol}_${tf}_${bucket}`) {
    waitingClose = false;
    runCycle(symbol, tf, `${symbol}_${tf}_${bucket}`);
  }
  scanSec -= 1;
  if (scanSec <= 0) { scanSec = 60; runRadar(); }
  el.scanTimer.textContent = `Refresco: ${scanSec}s`;
}, 1000);

el.symSelect.addEventListener('change', (e) => { symbol = e.target.value; waitingClose = false; syncMeta(); syncStats(); });
el.tfSelect.addEventListener('change', (e) => { tf = e.target.value; waitingClose = false; syncMeta(); syncStats(); });
el.statsWin.addEventListener('change', syncStats);

el.btnAnalyze.addEventListener('click', () => {
  if (!getApiKey()) { showError('Guarda tu API Key en la pestaña API & PWA.'); return; }
  waitingClose = true;
  el.sigMain.textContent = 'ESPERANDO';
  el.sigSub.textContent = 'Sincronizando al cierre real de la vela...';
  el.sigCard.className = 'signal-card wait';
});

el.btnAuto.addEventListener('click', () => {
  if (!getApiKey()) { showError('Guarda tu API Key en la pestaña API & PWA.'); return; }
  autoMode = !autoMode;
  el.btnAuto.classList.toggle('on', autoMode);
  el.btnAuto.setAttribute('aria-pressed', String(autoMode));
  el.btnAuto.textContent = autoMode ? 'AUTO: ON' : 'AUTO: OFF';
  el.btnAnalyze.disabled = autoMode;
});

document.getElementById('btn-api-toggle').addEventListener('click', () => {
  apiVisible = !apiVisible;
  if (apiVisible && !el.apiInput.value && getApiKey()) el.apiInput.value = getApiKey();
  syncApiUI();
});
document.getElementById('btn-api-save').addEventListener('click', async () => {
  const k = (el.apiInput.value || getApiKey()).trim();
  if (!k) { showError('Escribe o pega tu API Key.'); return; }
  setApiKey(k); apiVisible = false; el.apiInput.value = '';
  syncApiUI(); await testConnection();
});
document.getElementById('btn-api-test').addEventListener('click', testConnection);
document.getElementById('btn-api-delete').addEventListener('click', () => {
  clearApiKey(); apiVisible = false; el.apiInput.value = '';
  syncApiUI(); el.apiStatus.textContent = 'Estado: API Key borrada.';
});

document.getElementById('btn-reset-stats').addEventListener('click', () => {
  if (confirm('¿Borrar estadísticas e historial?')) { resetStats(); syncStats(); }
});
document.getElementById('btn-scan').addEventListener('click', () => {
  const q = el.search.value.trim().toUpperCase();
  if (q) {
    if (!ASSETS.some((a) => a.symbol === q)) {
      ASSETS.unshift({ symbol: q, name: q, market: 'Custom', otc: 'Sin info confirmada', tz: 'America/New_York' });
      initSelect();
    }
    symbol = q; el.symSelect.value = q; syncMeta(); syncStats();
    document.querySelector('.tab[data-tab="terminal"]').click();
  } else { scanSec = 60; runRadar(); }
});

window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstall = e; el.btnInstall.hidden = false; });
el.btnInstall.addEventListener('click', async () => {
  if (!deferredInstall) return;
  deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall = null; el.btnInstall.hidden = true;
});

document.getElementById('btn-check-ver').addEventListener('click', async () => {
  let remote = '?';
  try {
    const txt = await (await fetch(`./sw.js?t=${Date.now()}`, { cache: 'no-store' })).text();
    remote = txt.match(/APP_VERSION\s*=\s*['"]([^'"]+)['"]/)?.[1] || '?';
  } catch {}
  let swVer = 'N/A';
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const target = reg?.active || reg?.waiting;
    if (target) {
      swVer = await new Promise((res) => {
        const ch = new MessageChannel();
        const t = setTimeout(() => res('N/A'), 1200);
        ch.port1.onmessage = (ev) => { clearTimeout(t); res(ev.data?.version || 'N/A'); };
        target.postMessage({ type: 'GET_VERSION' }, [ch.port2]);
      });
    }
  } catch {}
  el.pwaStatus.textContent = `Página: v${APP_VERSION} • SW: v${swVer} • Servidor: v${remote}`;
});

document.getElementById('btn-force-update').addEventListener('click', async () => {
  el.pwaStatus.textContent = 'Purgando cachés y actualizando...';
  try {
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      for (const r of regs) {
        const w = r.waiting || r.active || r.installing;
        if (w) w.postMessage({ type: 'PURGE_ALL_CACHES' });
        await r.unregister();
      }
    }
  } catch {}
  const u = new URL(location.href);
  u.searchParams.set('v', `${APP_VERSION}_${Date.now()}`);
  location.replace(u.toString());
});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('message', (ev) => {
    if (ev.data?.type === 'SW_ACTIVATED') el.pwaStatus.textContent = `Service Worker v${ev.data.version} activo.`;
  });
  navigator.serviceWorker.register(`./sw.js?v=${APP_VERSION}`, { updateViaCache: 'none' }).catch(() => {});
}

initSelect();
syncApiUI();
syncStats();
// Primer tick inmediato del temporizador
(function tickNow() {
  const sec = intervalSeconds(tf);
  const now = Math.floor(Date.now() / 1000);
  const elapsed = now % sec;
  const rem = sec - elapsed;
  el.timerMain.textContent = `${String(Math.floor(rem / 60)).padStart(2, '0')}:${String(rem % 60).padStart(2, '0')}`;
  const pct = Math.round((elapsed / sec) * 100);
  el.timerBar.style.width = `${pct}%`;
  el.timerSub.textContent = `${pct}% transcurrido`;
})();
