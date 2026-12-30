export function analyzePriceAction(candles) {
  const recent = candles.slice(-30);
  const highs = recent.map((c) => c.high);
  const lows = recent.map((c) => c.low);
  const resistance = Math.max(...highs.slice(0, -1));
  const support = Math.min(...lows.slice(0, -1));
  const last = recent[recent.length - 1];

  const h1 = Math.max(...highs.slice(0, 15)), h2 = Math.max(...highs.slice(15));
  const l1 = Math.min(...lows.slice(0, 15)), l2 = Math.min(...lows.slice(15));

  let structure = 'Consolidación', bias = 0;
  if (h2 > h1 && l2 > l1) { structure = 'HH/HL (Alcista)'; bias += 1.2; }
  else if (h2 < h1 && l2 < l1) { structure = 'LH/LL (Bajista)'; bias -= 1.2; }

  let event = 'Sin ruptura';
  if (last.close > resistance) { event = 'BOS alcista'; bias += 0.9; }
  else if (last.close < support) { event = 'BOS bajista'; bias -= 0.9; }
  else if (last.high > resistance && last.close < resistance) { event = 'Rechazo en resistencia'; bias -= 0.8; }
  else if (last.low < support && last.close > support) { event = 'Rechazo en soporte'; bias += 0.8; }

  return { support, resistance, structure, event, regime: Math.abs(bias) >= 1.2 ? 'Tendencia' : 'Consolidación', score: bias };
}
