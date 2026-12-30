const KEY = 'velapulse_records_v2';

function readAll() {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; }
}
function writeAll(rows) {
  try { localStorage.setItem(KEY, JSON.stringify(rows)); } catch {}
}

export function recordPrediction(pred) {
  const rows = readAll();
  if (rows.some((r) => r.symbol === pred.symbol && r.interval === pred.interval && r.referenceTime === pred.referenceTime)) return null;
  const row = {
    id: `${pred.symbol}_${pred.interval}_${Date.now()}`,
    symbol: pred.symbol, interval: pred.interval, decision: pred.decision,
    referencePrice: pred.referencePrice, referenceTime: pred.referenceTime,
    atr: pred.atr,
    status: pred.decision === 'ESPERAR' ? 'WAITED' : 'PENDING',
    result: pred.decision === 'ESPERAR' ? 'ESPERAR' : null
  };
  rows.unshift(row);
  writeAll(rows);
  return row;
}

export function evaluatePair(symbol, interval, closedCandle) {
  const rows = readAll();
  let changed = false;
  for (const r of rows) {
    if (r.symbol === symbol && r.interval === interval && r.status === 'PENDING' && closedCandle.time !== r.referenceTime) {
      const diff = closedCandle.close - r.referencePrice;
      const thr = Math.max(r.atr * 0.05, r.referencePrice * 0.00001);
      if (Math.abs(diff) <= thr) r.result = 'DOJI';
      else if ((r.decision === 'COMPRAR' && diff > 0) || (r.decision === 'VENDER' && diff < 0)) r.result = 'ACIERTO';
      else r.result = 'FALLO';
      r.status = 'EVALUATED';
      changed = true;
    }
  }
  if (changed) writeAll(rows);
  return changed;
}

export function getPairStats(symbol, interval, win = 'all') {
  let rows = readAll().filter((r) => r.symbol === symbol && r.interval === interval);
  if (win !== 'all') rows = rows.slice(0, Number(win));
  const wins = rows.filter((r) => r.result === 'ACIERTO').length;
  const losses = rows.filter((r) => r.result === 'FALLO').length;
  const dojis = rows.filter((r) => r.result === 'DOJI').length;
  const waits = rows.filter((r) => r.result === 'ESPERAR').length;
  const denom = wins + losses;
  const winrate = denom > 0 ? ((wins / denom) * 100).toFixed(1) : '--';
  let streak = 0;
  for (const r of rows) {
    if (r.result === 'ACIERTO') streak += 1;
    else if (r.result === 'FALLO') break;
  }
  return { wins, losses, dojis, waits, winrate, streak, history: rows };
}

export function resetStats() {
  try { localStorage.removeItem(KEY); } catch {}
}
