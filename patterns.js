export function detectPatterns(candles) {
  if (candles.length < 2) return { patterns: [], score: 0 };
  const c1 = candles[candles.length - 1], c2 = candles[candles.length - 2];
  const body = (c) => Math.abs(c.close - c.open);
  const range = (c) => Math.max(c.high - c.low, 1e-9);
  const patterns = [];
  let score = 0;

  if (body(c1) / range(c1) <= 0.12) patterns.push('Doji');
  if (c1.close > c1.open && c2.close < c2.open && c1.close >= c2.open && c1.open <= c2.close) {
    patterns.push('Engulfing alcista'); score += 1.3;
  } else if (c1.close < c1.open && c2.close > c2.open && c1.close <= c2.open && c1.open >= c2.close) {
    patterns.push('Engulfing bajista'); score -= 1.3;
  }
  return { patterns, score };
}
