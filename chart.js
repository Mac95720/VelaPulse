export function renderChart(canvas, candles) {
  if (!canvas || !candles?.length) return;
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  const w = rect.width, h = rect.height;
  ctx.clearRect(0, 0, w, h);

  const view = candles.slice(-45);
  const maxH = Math.max(...view.map((c) => c.high));
  const minL = Math.min(...view.map((c) => c.low));
  const pad = (maxH - minL) * 0.1 || 0.0001;
  const top = maxH + pad, bot = minL - pad, rng = top - bot;
  const yOf = (p) => h - ((p - bot) / rng) * (h - 16) - 8;
  const step = w / view.length, bw = Math.max(2, step * 0.6);

  ctx.strokeStyle = 'rgba(148,163,184,0.12)';
  for (let i = 1; i <= 3; i++) {
    const y = (h / 4) * i;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }

  view.forEach((c, i) => {
    const x = i * step + step / 2;
    const col = c.close >= c.open ? '#22c55e' : '#fb7185';
    ctx.strokeStyle = col; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(x, yOf(c.high)); ctx.lineTo(x, yOf(c.low)); ctx.stroke();
    const yo = yOf(c.open), yc = yOf(c.close);
    ctx.fillStyle = col;
    ctx.fillRect(x - bw / 2, Math.min(yo, yc), bw, Math.max(1.5, Math.abs(yc - yo)));
  });
}
