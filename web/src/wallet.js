import elliptic from 'elliptic';

const EC = new elliptic.ec('secp256k1');
const STORAGE_KEY = 'jnetyx.wallet.v1';

async function sha256Hex(input) {
  const enc = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  const buf = await crypto.subtle.digest('SHA-256', enc);
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function sha256OfFile(file) {
  const buf = await file.arrayBuffer();
  return sha256Hex(new Uint8Array(buf));
}

export async function sha256Text(text) { return sha256Hex(text); }

export async function newKeyPair() {
  const key = EC.genKeyPair();
  const privateKey = key.getPrivate('hex');
  const publicKey = key.getPublic('hex');
  const address = await deriveAddress(publicKey);
  return { privateKey, publicKey, address };
}

export async function walletFromPrivate(privateKey) {
  const key = EC.keyFromPrivate(privateKey, 'hex');
  const publicKey = key.getPublic('hex');
  const address = await deriveAddress(publicKey);
  return { privateKey, publicKey, address };
}

function hexToBytes(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.substr(i * 2, 2), 16);
  return bytes;
}

export async function deriveAddress(publicKey) {
  const h = await sha256Hex(hexToBytes(publicKey));
  return 'jntx_' + h.slice(0, 40);
}

function canonicalPayload(tx) {
  return JSON.stringify({
    type: tx.type,
    from: tx.from,
    to: tx.to,
    amount: tx.amount,
    fee: tx.fee,
    nonce: tx.nonce,
    timestamp: tx.timestamp,
    documentHash: tx.documentHash,
    documentName: tx.documentName,
    documentSize: tx.documentSize,
    note: tx.note,
  });
}

export async function signTransaction(tx, privateKey) {
  const id = await sha256Hex(canonicalPayload(tx));
  const key = EC.keyFromPrivate(privateKey, 'hex');
  const signature = key.sign(hexToBytes(id)).toDER('hex');
  return { ...tx, id, signature };
}

export async function buildTransfer({ wallet, to, amount, fee = 0, nonce = 0, note = null }) {
  const tx = {
    type: 'TRANSFER',
    from: wallet.address,
    fromPublicKey: wallet.publicKey,
    to,
    amount: Number(amount),
    fee: Number(fee),
    nonce: Number(nonce),
    timestamp: Date.now(),
    documentHash: null,
    documentName: null,
    documentSize: null,
    note,
  };
  return signTransaction(tx, wallet.privateKey);
}

export async function buildCertification({ wallet, documentHash, documentName, documentSize, fee = 1, nonce = 0, note = null }) {
  const tx = {
    type: 'CERTIFY',
    from: wallet.address,
    fromPublicKey: wallet.publicKey,
    to: null,
    amount: 0,
    fee: Number(fee),
    nonce: Number(nonce),
    timestamp: Date.now(),
    documentHash,
    documentName,
    documentSize,
    note,
  };
  return signTransaction(tx, wallet.privateKey);
}

export function saveWallet(wallet) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(wallet));
}
export function loadWallet() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch { return null; }
}
export function clearWallet() { localStorage.removeItem(STORAGE_KEY); }
