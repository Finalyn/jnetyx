import crypto from 'node:crypto';
import elliptic from 'elliptic';

const EC = new elliptic.ec('secp256k1');

export function sha256(data) {
  return crypto.createHash('sha256').update(data).digest('hex');
}

export function sha256OfObject(obj) {
  return sha256(JSON.stringify(obj));
}

export function sha256OfBuffer(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

export function newKeyPair() {
  const key = EC.genKeyPair();
  return {
    privateKey: key.getPrivate('hex'),
    publicKey: key.getPublic('hex'),
  };
}

export function keyFromPrivate(privateKey) {
  return EC.keyFromPrivate(privateKey, 'hex');
}

export function keyFromPublic(publicKey) {
  return EC.keyFromPublic(publicKey, 'hex');
}

export function addressFromPublicKey(publicKey) {
  const bytes = hexToBytes(publicKey);
  return 'jntx_' + crypto.createHash('sha256').update(bytes).digest('hex').slice(0, 40);
}

function hexToBytes(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.substr(i * 2, 2), 16);
  return bytes;
}

export function sign(privateKey, messageHash) {
  const key = keyFromPrivate(privateKey);
  return key.sign(hexToBytes(messageHash)).toDER('hex');
}

export function verify(publicKey, messageHash, signatureHex) {
  try {
    const key = keyFromPublic(publicKey);
    return key.verify(hexToBytes(messageHash), signatureHex);
  } catch {
    return false;
  }
}
