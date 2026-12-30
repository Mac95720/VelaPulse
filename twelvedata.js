const BASE_URL = 'https://api.twelvedata.com';
const KEY_STORAGE = 'velapulse_td_key';

const cache = new Map();
const inflight = new Map();
let memKey = '';

export const ASSETS = [
  { symbol: 'EUR/USD', name: 'EUR/USD', market: 'Forex', otc: 'Mercado regular', tz: 'America/New_York' },
  { symbol: 'GBP/USD', name: 'GBP/USD', market: 'Forex', otc: 'Mercado regular', tz: 'America/New_York' },
  { symbol: 'USD/JPY', name: 'USD/JPY', market: 'Forex', otc: 'Mercado regular', tz: 'America/New_York' },
  { symbol: 'AUD/USD', name: 'AUD/USD', market: 'Forex', otc: 'Mercado regular', tz: 'America/New_York' },
  { symbol: 'USD/CAD', name: 'USD/CAD', market: 'Forex', otc: 'Mercado regular', tz: 'America/New_York' },
  { symbol: 'USD/CHF', name: 'USD/CHF', market: 'Forex', otc: 'Mercado regular', tz: 'America/New_York' },
  { symbol: 'NZD/USD', name: 'NZD/USD', market: 'Forex', otc: 'Mercado regular', tz: 'America/New_York' },
  { symbol: 'EUR/GBP', name: 'EUR/GBP', market: 'Forex', otc: 'Mercado regular', tz: 'America/New_York' },
  { symbol: 'EUR/JPY', name: 'EUR/JPY', market: 'Forex', otc: 'Mercado regular', tz: 'America/New_York' },
  { symbol: 'GBP/JPY', name: 'GBP/JPY', market: 'Forex', otc: 'Mercado regular', tz: 'America/New_York' },
  { symbol: 'USD/CLP', name: 'USD/CLP', market: 'Forex LatAm', otc: 'Sin información confirmada', tz: 'America/Santiago' },
  { symbol: 'XAU/USD', name: 'Oro (XAU/USD)', market: 'Materias primas', otc: 'Mercado regular', tz: 'America/New_York' },
  { symbol: 'XAG/USD', name: 'Plata (XAG/USD)', market: 'Materias primas', otc: 'Mercado regular', tz: 'America/New_York' },
  { symbol: 'WTI/USD', name: 'Petróleo WTI', market: 'Materias primas', otc: 'Sin información confirmada', tz: 'America/New_York' },
  { symbol: 'NG/USD', name: 'Gas Natural', market: 'Materias primas', otc: 'Sin información confirmada', tz: 'America/New_York' },
  { symbol: 'SPY', name: 'S&P 500 (SPY)', market: 'Índice EE.UU.', otc: 'Mercado regular', tz: 'America/New_York' },
  { symbol: 'QQQ', name: 'NASDAQ 100 (QQQ)', market: 'Índice EE.UU.', otc: 'Mercado regular', tz: 'America/New_York' },
  { symbol: 'EWG', name: 'Alemania DAX (EWG)', market: 'Índice Europa', otc: 'Mercado regular', tz: 'Europe/Berlin' },
  { symbol: 'EWJ', name: 'Japón Nikkei (EWJ)', market: 'Índice Asia', otc: 'Mercado regular', tz: 'Asia/Tokyo' },
  { symbol: 'ECH', name: 'Chile IPSA (ECH)', market: 'Índice LatAm', otc: 'Mercado regular', tz: 'America/Santiago' }
];

export function getApiKey() {
  try {
    const v = localStorage.getItem(KEY_STORAGE);
    if (v) { memKey = v; return v; }
  } catch {}
  return memKey || '';
}

export function setApiKey(key) {
  const clean = (key || '').trim();
  memKey = clean;
  try { localStorage.setItem(KEY_STORAGE, clean); } catch {}
}

export function clearApiKey() {
  memKey = '';
  try { localStorage.removeItem(KEY_STORAGE); } catch {}
  cache.clear();
}

export function getScheduleInfo(item) {
  const now = new Date();
  const day = now.getUTCDay();
  const hour = now.getUTCHours();
  if (item.market === 'Forex' || item.symbol === 'XAU/USD' || item.symbol === 'XAG/USD') {
    const closed = (day === 5 && hour >= 22) || day === 6 || (day === 0 && hour < 22);
    return closed
      ? { isOpen: false, status: 'Mercado cerrado', otc: 'Mercado cerrado', nextOpen: 'Domingo 22:00 UTC (aprox.)' }
      : { isOpen: true, status: 'Abierto', otc: item.otc, nextOpen: 'Sesión 24/5' };
  }
  return {
    isOpen: day >= 1 && day <= 5,
    status: day >= 1 && day <= 5 ? 'Consultar sesión' : 'Mercado cerrado',
    otc: item.otc,
    nextOpen: `Lun-Vie (${item.tz})`
  };
}

export async function fetchCandles(symbol, interval, outputsize = 180, ttlMs = 10000) {
  const key = getApiKey();
  if (!key) throw new Error('NO_API_KEY: Guarda tu API Key en la pestaña API & PWA.');

  const k = `${symbol}|${interval}|${outputsize}`;
  const hit = cache.get(k);
  if (hit && Date.now() - hit.ts < ttlMs) return hit.data;
  if (inflight.has(k)) return inflight.get(k);

  const url = `${BASE_URL}/time_series?symbol=${encodeURIComponent(symbol)}&interval=${encodeURIComponent(interval)}&outputsize=${outputsize}&format=JSON&apikey=${encodeURIComponent(key)}`;

  const p = (async () => {
    let res;
    try { res = await fetch(url); } catch { throw new Error('NETWORK_ERROR: Fallo de red al consultar Twelve Data.'); }
    let json;
    try { json = await res.json(); } catch { throw new Error(`HTTP_${res.status}: Respuesta no JSON.`); }

    if (res.status === 401 || json.code === 401) throw new Error('INVALID_KEY: API Key inválida.');
    if (res.status === 429 || json.code === 429) throw new Error('RATE_LIMIT: Cuota excedida en Twelve Data.');
    if (json.status === 'error' || !Array.isArray(json.values)) throw new Error(`API_ERROR: ${json.message || 'Sin datos.'}`);

    const candles = json.values
      .map((v) => ({
        time: v.datetime,
        open: parseFloat(v.open),
        high: parseFloat(v.high),
        low: parseFloat(v.low),
        close: parseFloat(v.close)
      }))
      .filter((c) => !Number.isNaN(c.close))
      .reverse();

    if (candles.length < 30) throw new Error('INSUFFICIENT_DATA: Menos de 30 velas válidas.');
    const data = { symbol, interval, candles, fetchedAt: Date.now() };
    cache.set(k, { ts: Date.now(), data });
    return data;
  })();

  inflight.set(k, p);
  try { return await p; } finally { inflight.delete(k); }
}

export function intervalSeconds(tf) {
  const m = { '1min': 60, '2min': 120, '5min': 300, '15min': 900, '30min': 1800, '1h': 3600, '4h': 14400, '1day': 86400, '1week': 604800 };
  return m[tf] || 60;
}

export function higherTF(tf) {
  const m = { '1min': '5min', '2min': '5min', '5min': '15min', '15min': '1h', '30min': '4h', '1h': '4h', '4h': '1day', '1day': '1week', '1week': null };
  return m[tf] || null;
}

export async function verifyApiKey(testSymbol = 'EUR/USD') {
  const key = getApiKey();
  if (!key) throw new Error('NO_API_KEY: Guarda tu API Key en la pestaña API & PWA.');
  const url = `${BASE_URL}/price?symbol=${encodeURIComponent(testSymbol)}&apikey=${encodeURIComponent(key)}`;
  let res;
  try {
    res = await fetch(url, { cache: 'no-store' });
  } catch (e) {
    throw new Error(`NETWORK_ERROR: No se pudo alcanzar api.twelvedata.com (${e?.message || 'CORS/red'}).`);
  }
  let json = null;
  try { json = await res.json(); } catch {}
  if (!res.ok || (json && json.status === 'error')) {
    const code = json?.code || res.status;
    const msg = json?.message || `HTTP ${res.status}`;
    throw new Error(`API_${code}: ${msg}`);
  }
  return { price: json?.price ?? null, symbol: testSymbol };
}
