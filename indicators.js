export function emaSeries(values, period) {
  if (values.length < period) return [];
  const k = 2 / (period + 1);
  const out = [];
  let prev = values.slice(0, period).reduce((a, b) => a + b, 0) / period;
  out.push(prev);
  for (let i = period; i < values.length; i++) {
    prev = values[i] * k + prev * (1 - k);
    out.push(prev);
  }
  return out;
}

export function ema(values, period) {
  const s = emaSeries(values, period);
  return s.length ? s[s.length - 1] : null;
}

export function rsi(values, period = 14) {
  if (values.length <= period) return null;
  let g = 0, l = 0;
  for (let i = values.length - period; i < values.length; i++) {
    const d = values[i] - values[i - 1];
    if (d >= 0) g += d; else l -= d;
  }
  if (l === 0) return 100;
  return 100 - 100 / (1 + g / l);
}

export function macd(values) {
  if (values.length < 35) return null;
  const f = emaSeries(values, 12);
  const s = emaSeries(values, 26);
  const off = f.length - s.length;
  const line = s.map((v, i) => f[i + off] - v);
  const sig = emaSeries(line, 9);
  if (!sig.length) return null;
  const m = line[line.length - 1];
  const sg = sig[sig.length - 1];
  return { macd: m, signal: sg, histogram: m - sg };
}

export function atr(candles, period = 14) {
  if (candles.length <= period) return null;
  let sum = 0;
  for (let i = candles.length - period; i < candles.length; i++) {
    const c = candles[i], p = candles[i - 1];
    sum += Math.max(c.high - c.low, Math.abs(c.high - p.close), Math.abs(c.low - p.close));
  }
  return sum / period;
}

export function computeIndicators(candles) {
  const closes = candles.map((c) => c.close);
  return {
    lastClose: closes[closes.length - 1],
    ema9: ema(closes, 9),
    ema21: ema(closes, 21),
    ema50: ema(closes, 50),
    rsi14: rsi(closes, 14),
    macd: macd(closes),
    atr14: atr(candles, 14)
  };
}
