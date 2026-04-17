import { sha256, sign as signHash, verify, addressFromPublicKey } from './crypto.js';

export const TX_TYPES = Object.freeze({
  COINBASE: 'COINBASE',
  TRANSFER: 'TRANSFER',
  CERTIFY: 'CERTIFY',
});

export class Transaction {
  constructor({
    type,
    from = null,
    fromPublicKey = null,
    to = null,
    amount = 0,
    fee = 0,
    nonce = 0,
    timestamp = Date.now(),
    documentHash = null,
    documentName = null,
    documentSize = null,
    note = null,
    signature = null,
    id = null,
  }) {
    this.type = type;
    this.from = from;
    this.fromPublicKey = fromPublicKey;
    this.to = to;
    this.amount = Number(amount) || 0;
    this.fee = Number(fee) || 0;
    this.nonce = Number(nonce) || 0;
    this.timestamp = Number(timestamp) || Date.now();
    this.documentHash = documentHash;
    this.documentName = documentName;
    this.documentSize = documentSize;
    this.note = note;
    this.signature = signature;
    this.id = id || this.computeId();
  }

  payload() {
    return {
      type: this.type,
      from: this.from,
      to: this.to,
      amount: this.amount,
      fee: this.fee,
      nonce: this.nonce,
      timestamp: this.timestamp,
      documentHash: this.documentHash,
      documentName: this.documentName,
      documentSize: this.documentSize,
      note: this.note,
    };
  }

  computeId() {
    return sha256(JSON.stringify(this.payload()));
  }

  sign(privateKey) {
    if (this.type === TX_TYPES.COINBASE) return;
    if (!this.fromPublicKey) throw new Error('fromPublicKey required to sign');
    const derivedAddress = addressFromPublicKey(this.fromPublicKey);
    if (derivedAddress !== this.from) {
      throw new Error('fromPublicKey does not match from address');
    }
    this.signature = signHash(privateKey, this.id);
  }

  isValid() {
    if (this.id !== this.computeId()) return false;

    if (this.type === TX_TYPES.COINBASE) {
      return this.from === null && this.amount > 0 && this.to;
    }

    if (!this.from || !this.fromPublicKey || !this.signature) return false;
    if (this.amount < 0 || this.fee < 0) return false;
    if (addressFromPublicKey(this.fromPublicKey) !== this.from) return false;

    if (this.type === TX_TYPES.TRANSFER) {
      if (!this.to || this.amount <= 0) return false;
    } else if (this.type === TX_TYPES.CERTIFY) {
      if (!this.documentHash || this.documentHash.length < 16) return false;
    } else {
      return false;
    }

    return verify(this.fromPublicKey, this.id, this.signature);
  }

  toJSON() {
    return {
      id: this.id,
      type: this.type,
      from: this.from,
      fromPublicKey: this.fromPublicKey,
      to: this.to,
      amount: this.amount,
      fee: this.fee,
      nonce: this.nonce,
      timestamp: this.timestamp,
      documentHash: this.documentHash,
      documentName: this.documentName,
      documentSize: this.documentSize,
      note: this.note,
      signature: this.signature,
    };
  }

  static fromJSON(obj) {
    return new Transaction(obj);
  }
}
