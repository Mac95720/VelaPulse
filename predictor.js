import { computeIndicators } from './indicators.js';
import { analyzePriceAction } from './priceAction.js';
import { detectPatterns } from './patterns.js';

export function predictNextCandle({ candles, htfCandles = null, mode = 'combinado' }) {
  const base = mode === 'conservador' && candles.length > 31 ? candles.slice(0, -1) : candles;
  const ind = computeIndicators(base);
  const pa = analyzePriceAction(base);
  const pat = detectPatterns(base);

  let tech = 0;
  if (ind.ema9 && ind.ema21) tech += ind.ema9 > ind.ema21 ? 1.0 : -1.0;
  if (ind.ema50) tech += ind.lastClose > ind.ema50 ? 0.7 : -0.7;
  if (ind.rsi14 !== null) {
    if (ind.rsi14 < 30) tech += 1.1;
    else if (ind.rsi14 > 70) tech -= 1.1;
  }
  if (ind.macd) tech += ind.macd.histogram > 0 ? 0.8 : -0.8;

  let mtf = 0, mtfLabel = 'N/A';
  if (htfCandles && htfCandles.length >= 25) {
    const h = computeIndicators(htfCandles);
    if (h.ema9 && h.ema21) { mtf = h.ema9 > h.ema21 ? 1.0 : -1.0; mtfLabel = mtf > 0 ? 'TF superior alcista' : 'TF superior bajista'; }
  }

  let bias = 0;
  if (mode === 'anticipado' && candles.length) {
    const last = candles[candles.length - 1];
    bias = last.close > last.open ? 0.6 : -0.6;
  }

  const total = tech + pa.score + pat.score + mtf + bias;
  const decision = total >= 1.6 ? 'COMPRAR' : total <= -1.6 ? 'VENDER' : 'ESPERAR';
  const ref = candles[candles.length - 1];

  return {
    decision,
    score: Number(total.toFixed(2)),
    strength: Math.min(99, Math.round((Math.abs(total) / 6) * 100)),
    regime: pa.regime,
    referencePrice: ref.close,
    referenceTime: ref.time,
    atr: ind.atr14 || Math.abs(ref.high - ref.low) || 0,
    breakdown: { tech: Number(tech.toFixed(2)), pa: Number(pa.score.toFixed(2)), pat: Number(pat.score.toFixed(2)), mtf },
    explanation: {
      structure: pa.structure,
      event: pa.event,
      mtfLabel,
      patterns: pat.patterns.length ? pat.patterns : ['Sin patrón dominante'],
      support: pa.support,
      resistance: pa.resistance
    }
  };
}
