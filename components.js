export function renderExplanation(el, pred) {
  if (!pred) {
    el.innerHTML = `<div class="empty">Sin predicción congelada para este par y temporalidad.</div>`;
    return;
  }
  const e = pred.explanation, b = pred.breakdown;
  el.innerHTML = `
    <div class="explain-card"><strong>Estructura:</strong> ${e.structure} • <strong>Evento:</strong> ${e.event} • <strong>Régimen:</strong> ${pred.regime}</div>
    <div class="explain-card"><strong>Multi-TF:</strong> ${e.mtfLabel} • <strong>Patrones:</strong> ${e.patterns.join(', ')}</div>
    <div class="explain-card"><strong>S/R:</strong> ${e.support.toFixed(5)} / ${e.resistance.toFixed(5)} • <strong>Score:</strong> ${pred.score} (T:${b.tech} PA:${b.pa} P:${b.pat} MTF:${b.mtf})</div>
  `;
}

export function renderStatsUI(stats) {
  document.getElementById('kpi-wins').textContent = stats.wins;
  document.getElementById('kpi-losses').textContent = stats.losses;
  document.getElementById('kpi-dojis').textContent = stats.dojis;
  document.getElementById('kpi-wr').textContent = stats.winrate === '--' ? '--%' : `${stats.winrate}%`;
  document.getElementById('kpi-waits').textContent = stats.waits;
  document.getElementById('kpi-streak').textContent = stats.streak;

  const list = document.getElementById('history-list');
  if (!stats.history.length) {
    list.innerHTML = `<div class="empty">Sin predicciones evaluadas aún.</div>`;
    return;
  }
  list.innerHTML = stats.history.slice(0, 50).map((r) => {
    const color = r.result === 'ACIERTO' ? 'var(--win)' : r.result === 'FALLO' ? 'var(--loss)' : r.result === 'DOJI' ? 'var(--warn)' : 'var(--muted)';
    return `<div class="row-item"><span><strong>${r.decision}</strong> • ${r.referenceTime}</span><strong style="color:${color}">${r.result || r.status}</strong></div>`;
  }).join('');
}
