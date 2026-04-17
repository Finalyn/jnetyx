const base = '';

async function request(method, path, body) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text }; }
  if (!res.ok) {
    const msg = data?.error || `HTTP ${res.status}`;
    throw new Error(msg);
  }
  return data;
}

export const api = {
  info: () => request('GET', '/api/info'),
  blocks: (limit = 25, offset = 0) => request('GET', `/api/blocks?limit=${limit}&offset=${offset}`),
  block: (ref) => request('GET', `/api/blocks/${ref}`),
  mempool: () => request('GET', '/api/mempool'),
  sendTx: (tx) => request('POST', '/api/transactions', tx),
  tx: (id) => request('GET', `/api/transactions/${id}`),
  address: (addr) => request('GET', `/api/address/${addr}`),
  newWallet: () => request('POST', '/api/wallet/new'),
  importWallet: (keys) => request('POST', '/api/wallet/import', keys),
  certifications: (q = {}) => {
    const qs = new URLSearchParams(q).toString();
    return request('GET', '/api/certifications' + (qs ? `?${qs}` : ''));
  },
  verifyCert: (hash) => request('GET', `/api/certifications/${hash}`),
  mine: (minerAddress) => request('POST', '/api/mine', { minerAddress }),
  mineStatus: () => request('GET', '/api/mine/status'),
  mineStart: (minerAddress) => request('POST', '/api/mine/start', { minerAddress }),
  mineStop: () => request('POST', '/api/mine/stop'),
  peers: () => request('GET', '/api/peers'),
  addPeer: (url) => request('POST', '/api/peers', { url }),
};
